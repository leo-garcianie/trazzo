-- Permisos por fila.
--
-- La API entra con trazzo_api, que por sí solo no puede leer nada. En cada
-- transacción toma uno de estos roles y dice en nombre de quién actúa:
--   app_member   una persona:  set local app.profile_id = '…'
--   app_client   un cliente:   set local app.share_link_id = '…' y app.client_id = '…'
--   app_service  tareas y avisos de Stripe: sin permisos por fila
--
-- Los update se dan por columna: lo que no aparece no se puede cambiar.

create role app_member nologin;
create role app_client nologin;
create role app_service nologin bypassrls;
-- Sin contraseña no puede entrar. Se le pone aparte, nunca en git.
create role trazzo_api login noinherit;
grant app_member, app_client, app_service to trazzo_api with inherit false, set true;
grant app_member, app_client, app_service to postgres with inherit false, set true;

grant usage on schema app to app_member, app_client, app_service;
grant usage on schema app_private to app_member, app_client, app_service;
grant select, insert, update, delete on all tables in schema app to app_service;
grant usage on all sequences in schema app to app_member, app_client, app_service;

do $$
declare
  t record;
begin
  for t in select tablename from pg_catalog.pg_tables where schemaname = 'app' loop
    execute format('alter table app.%I enable row level security', t.tablename);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Quién pregunta y qué alcanza
-- ---------------------------------------------------------------------------
create function app_private.profile_id() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('app.profile_id', true), '')::uuid
$$;

create function app_private.client_id() returns uuid
language sql stable set search_path = '' as $$
  select nullif(current_setting('app.client_id', true), '')::uuid
$$;

-- El enlace, solo si sigue vivo y su proyecto también.
create function app_private.live_link_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select l.id from app.share_links l
  join app.projects p on p.id = l.project_id
  where l.id = nullif(current_setting('app.share_link_id', true), '')::uuid
    and l.revoked_at is null
    and (l.expires_at is null or l.expires_at > now())
    and p.deleted_at is null
$$;

create function app_private.client_project_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select project_id from app.share_links where id = app_private.live_link_id()
$$;

-- El cliente no ve borradores.
create function app_private.client_pieces() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from app.pieces
  where project_id = app_private.client_project_id()
    and status <> 'draft' and deleted_at is null
$$;

create function app_private.client_files() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select v.file_id from app.asset_versions v
  join app.assets a on a.id = v.asset_id
  where a.piece_id in (select app_private.client_pieces())
  union
  select cover_file_id from app.projects
  where id = app_private.client_project_id() and cover_file_id is not null
$$;

-- min_role es el rol mínimo: viewer incluye a todos, editor también al propietario.
create function app_private.my_workspaces(min_role app.member_role) returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- El enum va de owner a viewer, así que "mayor permiso" es "menor o igual".
  select workspace_id from app.memberships
  where profile_id = app_private.profile_id() and role <= min_role
$$;

create function app_private.my_projects(min_role app.member_role) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from app.projects
  where workspace_id in (select app_private.my_workspaces(min_role))
$$;

create function app_private.my_pieces(min_role app.member_role) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from app.pieces
  where project_id in (select app_private.my_projects(min_role))
$$;

create function app_private.my_colleagues() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select profile_id from app.memberships
  where workspace_id in (select app_private.my_workspaces('viewer'))
$$;

-- Las llaves foráneas no miran permisos: estas funciones impiden apuntar a
-- cosas de otro espacio. Un valor vacío siempre es válido.
create function app_private.file_in(file uuid, workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select file is null or exists (
    select 1 from app.files where id = file and workspace_id = workspace)
$$;

create function app_private.kit_in(kit uuid, workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select kit is null or exists (
    select 1 from app.brand_kits where id = kit and workspace_id = workspace)
$$;

create function app_private.person_in(person uuid, workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select person is null or exists (
    select 1 from app.memberships
    where profile_id = person and workspace_id = workspace)
$$;

create function app_private.project_in(project uuid, workspace uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select project is null or exists (
    select 1 from app.projects where id = project and workspace_id = workspace)
$$;

create function app_private.piece_in(piece uuid, project uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select piece is null or exists (
    select 1 from app.pieces where id = piece and project_id = project)
$$;

create function app_private.workspace_of_project(project uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select workspace_id from app.projects where id = project
$$;

create function app_private.workspace_of_piece(piece uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select app_private.workspace_of_project(project_id) from app.pieces where id = piece
$$;

create function app_private.piece_of_asset(asset uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select piece_id from app.assets where id = asset
$$;

create function app_private.piece_of_thread(thread uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select piece_id from app.comment_threads where id = thread
$$;

-- La versión comentada o revisada pertenece a esa pieza.
create function app_private.versions_in(piece uuid, asset_version uuid, document_version uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (asset_version is null or exists (
      select 1 from app.asset_versions v join app.assets a on a.id = v.asset_id
      where v.id = asset_version and a.piece_id = piece))
    and (document_version is null or exists (
      select 1 from app.document_versions
      where id = document_version and piece_id = piece))
$$;

create function app_private.comment_in(comment uuid, piece uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select comment is null or exists (
    select 1 from app.comments c join app.comment_threads t on t.id = c.thread_id
    where c.id = comment and t.piece_id = piece)
$$;

-- ---------------------------------------------------------------------------
-- Cuenta y espacios
-- ---------------------------------------------------------------------------
grant select, insert on app.profiles to app_member;
grant update (full_name, job_title, avatar_path, locale, timezone, deleted_at)
  on app.profiles to app_member;
create policy member_select on app.profiles for select to app_member
  using (id = (select app_private.profile_id())
    or id in (select app_private.my_colleagues()));
create policy member_insert on app.profiles for insert to app_member
  with check (id = (select app_private.profile_id()));
create policy member_update on app.profiles for update to app_member
  using (id = (select app_private.profile_id()))
  with check (id = (select app_private.profile_id()));

-- Un espacio se crea con create_workspace, que deja propietario y plan.
grant select, delete on app.workspaces to app_member;
grant update (name) on app.workspaces to app_member;
create policy member_select on app.workspaces for select to app_member
  using (id in (select app_private.my_workspaces('viewer')));
create policy member_update on app.workspaces for update to app_member
  using (id in (select app_private.my_workspaces('owner')))
  with check (id in (select app_private.my_workspaces('owner')));
create policy member_delete on app.workspaces for delete to app_member
  using (id in (select app_private.my_workspaces('owner')));

-- Nadie agrega a otra persona: se entra aceptando una invitación.
grant select, delete on app.memberships to app_member;
grant update (role) on app.memberships to app_member;
create policy member_select on app.memberships for select to app_member
  using (workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_update on app.memberships for update to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')))
  with check (workspace_id in (select app_private.my_workspaces('owner')));
create policy member_delete on app.memberships for delete to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')));

grant select, insert on app.invitations to app_member;
grant update (token_hash, expires_at, revoked_at) on app.invitations to app_member;
create policy member_select on app.invitations for select to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')));
create policy member_insert on app.invitations for insert to app_member
  with check (workspace_id in (select app_private.my_workspaces('owner'))
    and invited_by = (select app_private.profile_id())
    and accepted_at is null);
create policy member_update on app.invitations for update to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')))
  with check (workspace_id in (select app_private.my_workspaces('owner')));

create function app.create_workspace(name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app_private.profile_id();
  new_id uuid;
begin
  if me is null then
    raise exception 'A person is required' using errcode = 'insufficient_privilege';
  end if;
  insert into app.workspaces (name, created_by) values (create_workspace.name, me)
    returning id into new_id;
  insert into app.memberships (workspace_id, profile_id, role) values (new_id, me, 'owner');
  insert into app.subscriptions (workspace_id) values (new_id);
  return new_id;
end $$;

-- Recibe la huella del token y el correo ya confirmado de la sesión.
-- Devuelve el espacio, o nada si la invitación no sirve para esa persona.
create function app.accept_invitation(token_hash text, email text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app_private.profile_id();
  invitation app.invitations;
begin
  if me is null then
    raise exception 'A person is required' using errcode = 'insufficient_privilege';
  end if;
  update app.invitations i set accepted_at = now()
    where i.token_hash = accept_invitation.token_hash
      and i.email = lower(accept_invitation.email)
      and i.accepted_at is null and i.revoked_at is null and i.expires_at > now()
    returning * into invitation;
  if not found then
    return null;
  end if;
  insert into app.memberships (workspace_id, profile_id, role)
    values (invitation.workspace_id, me, invitation.role)
    on conflict (workspace_id, profile_id) do nothing;
  return invitation.workspace_id;
end $$;

-- ---------------------------------------------------------------------------
-- Plan y créditos: los escribe el servicio
-- ---------------------------------------------------------------------------
grant select on app.subscriptions, app.credit_entries to app_member;
create policy member_select on app.subscriptions for select to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')));
create policy member_select on app.credit_entries for select to app_member
  using (workspace_id in (select app_private.my_workspaces('owner')));

-- ---------------------------------------------------------------------------
-- Archivos y kit de marca
-- ---------------------------------------------------------------------------
grant select, insert, delete on app.files to app_member;
grant update (name, width, height, status) on app.files to app_member;
create policy member_select on app.files for select to app_member
  using (workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_insert on app.files for insert to app_member
  with check (workspace_id in (select app_private.my_workspaces('editor'))
    and uploaded_by = (select app_private.profile_id())
    and app_private.project_in(project_id, workspace_id));
create policy member_update on app.files for update to app_member
  using (workspace_id in (select app_private.my_workspaces('editor')))
  with check (workspace_id in (select app_private.my_workspaces('editor')));
create policy member_delete on app.files for delete to app_member
  using (workspace_id in (select app_private.my_workspaces('editor')));

grant select, insert, delete on app.brand_kits to app_member;
grant update (name, logo_file_id, colors, voice, updated_at) on app.brand_kits to app_member;
create policy member_select on app.brand_kits for select to app_member
  using (workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_insert on app.brand_kits for insert to app_member
  with check (workspace_id in (select app_private.my_workspaces('editor'))
    and app_private.file_in(logo_file_id, workspace_id));
create policy member_update on app.brand_kits for update to app_member
  using (workspace_id in (select app_private.my_workspaces('editor')))
  with check (workspace_id in (select app_private.my_workspaces('editor'))
    and app_private.file_in(logo_file_id, workspace_id));
create policy member_delete on app.brand_kits for delete to app_member
  using (workspace_id in (select app_private.my_workspaces('editor')));

-- ---------------------------------------------------------------------------
-- Proyectos y piezas. Se eliminan con deleted_at; el servicio borra después.
-- ---------------------------------------------------------------------------
grant select, insert on app.projects to app_member;
grant update (name, cover_key, background_key, cover_file_id, lead_id, due_on,
    content_locale, brand_kit_id, requires_client_approval, updated_at,
    archived_at, deleted_at) on app.projects to app_member;
create policy member_select on app.projects for select to app_member
  using (workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_insert on app.projects for insert to app_member
  with check (workspace_id in (select app_private.my_workspaces('editor'))
    and created_by = (select app_private.profile_id())
    and app_private.file_in(cover_file_id, workspace_id)
    and app_private.kit_in(brand_kit_id, workspace_id)
    and app_private.person_in(lead_id, workspace_id));
create policy member_update on app.projects for update to app_member
  using (workspace_id in (select app_private.my_workspaces('editor')))
  with check (workspace_id in (select app_private.my_workspaces('editor'))
    and app_private.file_in(cover_file_id, workspace_id)
    and app_private.kit_in(brand_kit_id, workspace_id));

grant select, insert, delete on app.project_budgets to app_member;
grant update (amount_minor, currency) on app.project_budgets to app_member;
create policy member_select on app.project_budgets for select to app_member
  using (project_id in (select app_private.my_projects('editor')));
create policy member_insert on app.project_budgets for insert to app_member
  with check (project_id in (select app_private.my_projects('editor')));
create policy member_update on app.project_budgets for update to app_member
  using (project_id in (select app_private.my_projects('editor')))
  with check (project_id in (select app_private.my_projects('editor')));
create policy member_delete on app.project_budgets for delete to app_member
  using (project_id in (select app_private.my_projects('editor')));

grant select, insert on app.pieces to app_member;
grant update (title, summary, status, position, assignee_id, starts_on, due_on,
    revision, updated_at, delivered_at, deleted_at) on app.pieces to app_member;
create policy member_select on app.pieces for select to app_member
  using (project_id in (select app_private.my_projects('viewer')));
create policy member_insert on app.pieces for insert to app_member
  with check (project_id in (select app_private.my_projects('editor'))
    and created_by = (select app_private.profile_id())
    and app_private.person_in(assignee_id, app_private.workspace_of_project(project_id)));
create policy member_update on app.pieces for update to app_member
  using (project_id in (select app_private.my_projects('editor')))
  with check (project_id in (select app_private.my_projects('editor')));

grant select, insert, delete on app.piece_costs to app_member;
grant update (amount_minor, currency) on app.piece_costs to app_member;
create policy member_select on app.piece_costs for select to app_member
  using (piece_id in (select app_private.my_pieces('editor')));
create policy member_insert on app.piece_costs for insert to app_member
  with check (piece_id in (select app_private.my_pieces('editor')));
create policy member_update on app.piece_costs for update to app_member
  using (piece_id in (select app_private.my_pieces('editor')))
  with check (piece_id in (select app_private.my_pieces('editor')));
create policy member_delete on app.piece_costs for delete to app_member
  using (piece_id in (select app_private.my_pieces('editor')));

-- ---------------------------------------------------------------------------
-- Contenido. Las versiones no se editan ni se borran sueltas.
-- ---------------------------------------------------------------------------
grant select, insert on app.documents to app_member;
grant update (content, search_text, revision, updated_by, updated_at,
    editing_by, editing_until) on app.documents to app_member;
create policy member_select on app.documents for select to app_member
  using (piece_id in (select app_private.my_pieces('viewer')));
create policy member_insert on app.documents for insert to app_member
  with check (piece_id in (select app_private.my_pieces('editor')));
create policy member_update on app.documents for update to app_member
  using (piece_id in (select app_private.my_pieces('editor')))
  with check (piece_id in (select app_private.my_pieces('editor')));

grant select, insert on app.document_versions to app_member;
create policy member_select on app.document_versions for select to app_member
  using (piece_id in (select app_private.my_pieces('viewer')));
create policy member_insert on app.document_versions for insert to app_member
  with check (piece_id in (select app_private.my_pieces('editor'))
    and created_by = (select app_private.profile_id())
    and app_private.versions_in(piece_id, null, restored_from));

grant select, insert, delete on app.assets to app_member;
grant update (name, format, position, status) on app.assets to app_member;
create policy member_select on app.assets for select to app_member
  using (piece_id in (select app_private.my_pieces('viewer')));
create policy member_insert on app.assets for insert to app_member
  with check (piece_id in (select app_private.my_pieces('editor')));
create policy member_update on app.assets for update to app_member
  using (piece_id in (select app_private.my_pieces('editor')))
  with check (piece_id in (select app_private.my_pieces('editor')));
create policy member_delete on app.assets for delete to app_member
  using (piece_id in (select app_private.my_pieces('editor')));

grant select, insert on app.asset_versions to app_member;
create policy member_select on app.asset_versions for select to app_member
  using (app_private.piece_of_asset(asset_id) in (select app_private.my_pieces('viewer')));
create policy member_insert on app.asset_versions for insert to app_member
  with check (app_private.piece_of_asset(asset_id) in (select app_private.my_pieces('editor'))
    and created_by = (select app_private.profile_id())
    and app_private.file_in(file_id,
      app_private.workspace_of_piece(app_private.piece_of_asset(asset_id))));

-- ---------------------------------------------------------------------------
-- Cliente con enlace
-- ---------------------------------------------------------------------------
grant select, insert on app.share_links to app_member;
grant update (locale, expires_at, revoked_at) on app.share_links to app_member;
create policy member_select on app.share_links for select to app_member
  using (project_id in (select app_private.my_projects('editor')));
create policy member_insert on app.share_links for insert to app_member
  with check (project_id in (select app_private.my_projects('editor'))
    and created_by = (select app_private.profile_id()));
create policy member_update on app.share_links for update to app_member
  using (project_id in (select app_private.my_projects('editor')))
  with check (project_id in (select app_private.my_projects('editor')));

create function app_private.my_share_links() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from app.share_links
  where project_id in (select app_private.my_projects('viewer'))
$$;

grant select on app.clients to app_member;
create policy member_select on app.clients for select to app_member
  using (share_link_id in (select app_private.my_share_links()));

-- ---------------------------------------------------------------------------
-- Comentarios y revisión
-- ---------------------------------------------------------------------------
grant select, insert on app.comment_threads to app_member;
grant update (resolved_at, resolved_by) on app.comment_threads to app_member;
create policy member_select on app.comment_threads for select to app_member
  using (piece_id in (select app_private.my_pieces('viewer')));
create policy member_insert on app.comment_threads for insert to app_member
  with check (piece_id in (select app_private.my_pieces('viewer'))
    and app_private.versions_in(piece_id, asset_version_id, null));
create policy member_update on app.comment_threads for update to app_member
  using (piece_id in (select app_private.my_pieces('viewer')))
  with check (piece_id in (select app_private.my_pieces('viewer'))
    and (resolved_by is null or resolved_by = (select app_private.profile_id())));

grant select, insert on app.comments to app_member;
grant update (body, edited_at, deleted_at) on app.comments to app_member;
create policy member_select on app.comments for select to app_member
  using (app_private.piece_of_thread(thread_id) in (select app_private.my_pieces('viewer')));
create policy member_insert on app.comments for insert to app_member
  with check (app_private.piece_of_thread(thread_id) in (select app_private.my_pieces('viewer'))
    and actor_profile_id = (select app_private.profile_id()));
create policy member_update on app.comments for update to app_member
  using (actor_profile_id = (select app_private.profile_id())
    and app_private.piece_of_thread(thread_id) in (select app_private.my_pieces('viewer')))
  with check (actor_profile_id = (select app_private.profile_id()));

-- Solo se menciona en un comentario propio y a alguien del espacio.
create function app_private.can_mention(comment uuid, person uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from app.comments c
    where c.id = comment and c.actor_profile_id = app_private.profile_id()
      and app_private.person_in(person, app_private.workspace_of_piece(
        app_private.piece_of_thread(c.thread_id))))
$$;

create function app_private.piece_of_comment(comment uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select app_private.piece_of_thread(thread_id) from app.comments where id = comment
$$;

grant select, insert, delete on app.comment_mentions to app_member;
create policy member_select on app.comment_mentions for select to app_member
  using (app_private.piece_of_comment(comment_id) in (select app_private.my_pieces('viewer')));
create policy member_insert on app.comment_mentions for insert to app_member
  with check (app_private.can_mention(comment_id, profile_id));
create policy member_delete on app.comment_mentions for delete to app_member
  using (app_private.can_mention(comment_id, profile_id));

grant select, insert on app.reviews to app_member;
grant update (superseded_at) on app.reviews to app_member;
create policy member_select on app.reviews for select to app_member
  using (piece_id in (select app_private.my_pieces('viewer')));
create policy member_insert on app.reviews for insert to app_member
  with check (piece_id in (select app_private.my_pieces('editor'))
    and actor_profile_id = (select app_private.profile_id())
    and app_private.versions_in(piece_id, asset_version_id, document_version_id)
    and app_private.comment_in(comment_id, piece_id));
create policy member_update on app.reviews for update to app_member
  using (piece_id in (select app_private.my_pieces('editor')))
  with check (piece_id in (select app_private.my_pieces('editor')));

-- ---------------------------------------------------------------------------
-- Actividad y avisos. Los avisos los crea el servicio.
-- ---------------------------------------------------------------------------
grant select, insert on app.activity_events to app_member;
create policy member_select on app.activity_events for select to app_member
  using (workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_insert on app.activity_events for insert to app_member
  with check (workspace_id in (select app_private.my_workspaces('viewer'))
    and actor_profile_id = (select app_private.profile_id())
    and app_private.project_in(project_id, workspace_id)
    and app_private.piece_in(piece_id, project_id));

grant select on app.notifications to app_member;
grant update (read_at) on app.notifications to app_member;
create policy member_select on app.notifications for select to app_member
  using (profile_id = (select app_private.profile_id()));
create policy member_update on app.notifications for update to app_member
  using (profile_id = (select app_private.profile_id()))
  with check (profile_id = (select app_private.profile_id()));

-- ---------------------------------------------------------------------------
-- Trazzo IA. Cada conversación es privada. Las respuestas, los costos y los
-- estados los escribe el servicio.
-- ---------------------------------------------------------------------------
grant select, insert, delete on app.ai_conversations to app_member;
grant update (title, updated_at) on app.ai_conversations to app_member;
create policy member_select on app.ai_conversations for select to app_member
  using (profile_id = (select app_private.profile_id())
    and project_id in (select app_private.my_projects('viewer')));
create policy member_insert on app.ai_conversations for insert to app_member
  with check (profile_id = (select app_private.profile_id())
    and project_id in (select app_private.my_projects('editor')));
create policy member_update on app.ai_conversations for update to app_member
  using (profile_id = (select app_private.profile_id())
    and project_id in (select app_private.my_projects('editor')))
  with check (profile_id = (select app_private.profile_id()));
create policy member_delete on app.ai_conversations for delete to app_member
  using (profile_id = (select app_private.profile_id()));

grant select on app.ai_requests to app_member;
grant insert (id, workspace_id, project_id, profile_id, kind, input)
  on app.ai_requests to app_member;
create policy member_select on app.ai_requests for select to app_member
  using (profile_id = (select app_private.profile_id())
    and workspace_id in (select app_private.my_workspaces('viewer')));
create policy member_insert on app.ai_requests for insert to app_member
  with check (profile_id = (select app_private.profile_id())
    and workspace_id in (select app_private.my_workspaces('editor'))
    and app_private.project_in(project_id, workspace_id));

-- Esta subconsulta respeta los permisos de ai_conversations.
grant select, insert on app.ai_messages to app_member;
create policy member_select on app.ai_messages for select to app_member
  using (conversation_id in (select id from app.ai_conversations));
create policy member_insert on app.ai_messages for insert to app_member
  with check (role = 'user' and conversation_id in (
    select id from app.ai_conversations
    where project_id in (select app_private.my_projects('editor'))));

-- ---------------------------------------------------------------------------
-- Lo que alcanza el cliente con enlace. Nada más.
-- ---------------------------------------------------------------------------
grant select on app.share_links, app.projects, app.pieces, app.documents,
  app.document_versions, app.assets, app.asset_versions, app.files to app_client;
create policy client_select on app.share_links for select to app_client
  using (id = (select app_private.live_link_id()));
create policy client_select on app.projects for select to app_client
  using (id = (select app_private.client_project_id()));
create policy client_select on app.pieces for select to app_client
  using (id in (select app_private.client_pieces()));
create policy client_select on app.documents for select to app_client
  using (piece_id in (select app_private.client_pieces()));
create policy client_select on app.document_versions for select to app_client
  using (piece_id in (select app_private.client_pieces()));
create policy client_select on app.assets for select to app_client
  using (piece_id in (select app_private.client_pieces()));
create policy client_select on app.asset_versions for select to app_client
  using (app_private.piece_of_asset(asset_id) in (select app_private.client_pieces()));
create policy client_select on app.files for select to app_client
  using (id in (select app_private.client_files()));

-- Quien firma: la persona que escribió su nombre en este mismo enlace.
create function app_private.signing_client_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from app.clients
  where id = app_private.client_id() and share_link_id = app_private.live_link_id()
$$;

grant select, insert on app.clients to app_client;
create policy client_select on app.clients for select to app_client
  using (id = (select app_private.client_id())
    and share_link_id = (select app_private.live_link_id()));
create policy client_insert on app.clients for insert to app_client
  with check (id = (select app_private.client_id())
    and share_link_id = (select app_private.live_link_id()));

create function app_private.client_threads() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select id from app.comment_threads
  where visibility = 'shared' and piece_id in (select app_private.client_pieces())
$$;

grant select, insert on app.comment_threads, app.comments, app.reviews to app_client;
create policy client_select on app.comment_threads for select to app_client
  using (visibility = 'shared' and piece_id in (select app_private.client_pieces()));
create policy client_insert on app.comment_threads for insert to app_client
  with check (visibility = 'shared'
    and piece_id in (select app_private.client_pieces())
    and (select app_private.signing_client_id()) is not null
    and resolved_at is null and resolved_by is null
    and app_private.versions_in(piece_id, asset_version_id, null));
create policy client_select on app.comments for select to app_client
  using (thread_id in (select app_private.client_threads()));
create policy client_insert on app.comments for insert to app_client
  with check (thread_id in (select app_private.client_threads())
    and actor_client_id = (select app_private.signing_client_id()));
create policy client_select on app.reviews for select to app_client
  using (piece_id in (select app_private.client_pieces()));
create policy client_insert on app.reviews for insert to app_client
  with check (piece_id in (select app_private.client_pieces())
    and actor_client_id = (select app_private.signing_client_id())
    and app_private.versions_in(piece_id, asset_version_id, document_version_id)
    and app_private.comment_in(comment_id, piece_id));

-- ---------------------------------------------------------------------------
-- Ninguna función queda abierta a los demás roles.
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema app, app_private from public;
grant execute on all functions in schema app_private to app_member, app_client, app_service;
grant execute on function app.create_workspace(text), app.accept_invitation(text, text)
  to app_member;
