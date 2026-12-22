-- Salir de un espacio, eliminar la cuenta y los nombres que quedan a la vista.

-- ---------------------------------------------------------------------------
-- Quien ya salió: su trabajo se queda, así que su nombre también.
-- ---------------------------------------------------------------------------
create table app.former_members (
  workspace_id uuid not null references app.workspaces (id) on delete cascade,
  profile_id   uuid not null references app.profiles (id),
  left_at      timestamptz not null default now(),
  primary key (workspace_id, profile_id)
);
create index on app.former_members (profile_id);
alter table app.former_members enable row level security;
grant select on app.former_members to app_service;

create function app_private.remember_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Si el espacio ya no existe, se está borrando entero.
  insert into app.former_members (workspace_id, profile_id)
    select id, old.profile_id from app.workspaces where id = old.workspace_id
    on conflict (workspace_id, profile_id) do update set left_at = now();
  return null;
end $$;

create trigger memberships_remember
  after delete on app.memberships
  for each row execute function app_private.remember_member();

create or replace function app_private.my_colleagues() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select profile_id from app.memberships
  where workspace_id in (select app_private.my_workspaces('viewer'))
  union
  select profile_id from app.former_members
  where workspace_id in (select app_private.my_workspaces('viewer'))
$$;

-- El cliente ve el nombre de quien comentó o revisó algo que él puede ver.
create function app_private.client_team() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select actor_profile_id from app.comments
  where actor_profile_id is not null
    and thread_id in (select app_private.client_threads())
  union
  select actor_profile_id from app.reviews
  where actor_profile_id is not null
    and piece_id in (select app_private.client_pieces())
$$;

grant select (id, full_name, avatar_path, deleted_at) on app.profiles to app_client;
create policy client_select on app.profiles for select to app_client
  using (id in (select app_private.client_team()));

-- ---------------------------------------------------------------------------
-- Cualquiera puede salir de un espacio. El último propietario, no.
-- ---------------------------------------------------------------------------
create policy member_leave on app.memberships for delete to app_member
  using (profile_id = (select app_private.profile_id()));

-- ---------------------------------------------------------------------------
-- Eliminar mi cuenta. Recibe los espacios que la persona aceptó borrar.
-- Si falta confirmar alguno del que es la única propietaria, no hace nada y
-- devuelve cuáles faltan.
-- ---------------------------------------------------------------------------
create function app.delete_account(confirmed uuid[]) returns setof uuid
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := app_private.profile_id();
  only_mine uuid[];
begin
  if me is null then
    raise exception 'A person is required' using errcode = 'insufficient_privilege';
  end if;

  -- Nadie entra, sale ni cambia de rol en mis espacios mientras se decide.
  perform 1 from app.memberships
    where workspace_id in (
      select workspace_id from app.memberships where profile_id = me and role = 'owner')
    order by workspace_id, profile_id for update;
  perform 1 from app.workspaces
    where id in (
      select workspace_id from app.memberships where profile_id = me and role = 'owner')
    order by id for update;

  only_mine := array(
    select m.workspace_id from app.memberships m
    where m.profile_id = me and m.role = 'owner' and not exists (
      select 1 from app.memberships o
      where o.workspace_id = m.workspace_id and o.role = 'owner' and o.profile_id <> me));
  if not only_mine <@ confirmed then
    return query select unnest(only_mine) except select unnest(confirmed);
    return;
  end if;

  delete from app.workspaces where id = any (only_mine);

  -- En los espacios de otros queda el trabajo, sin datos de la persona.
  delete from app.ai_conversations where profile_id = me;
  update app.ai_requests set input = '{}' where profile_id = me;
  delete from app.notifications where profile_id = me;
  delete from app.invitations
    where email = (select lower(u.email) from auth.users u where u.id = me);
  delete from app.memberships where profile_id = me;
  update app.profiles
    set full_name = 'Deleted account', job_title = null, avatar_path = null,
      locale = default, timezone = default, deleted_at = now()
    where id = me;

  -- Cierra también sus sesiones y la conexión con Google.
  delete from auth.users where id = me;
end $$;

revoke execute on function app.delete_account(uuid[]), app_private.remember_member(),
  app_private.client_team() from public;
grant execute on function app.delete_account(uuid[]) to app_member;
grant execute on function app_private.client_team() to app_client;
