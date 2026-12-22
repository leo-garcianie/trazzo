-- Reglas que cruzan tablas y que una restricción simple no puede expresar.

create schema app_private;

-- Un espacio conserva al menos un propietario.
create function app_private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Bloquear el espacio evita que dos propietarios se quiten a la vez.
  -- Si el espacio ya no existe, se está borrando entero.
  perform 1 from app.workspaces where id = old.workspace_id for update;
  if found and not exists (
    select 1 from app.memberships
    where workspace_id = old.workspace_id and role = 'owner'
  ) then
    raise exception 'A workspace needs at least one owner'
      using errcode = 'check_violation', constraint = 'memberships_one_owner';
  end if;
  return null;
end $$;

create trigger memberships_one_owner
  after update of role or delete on app.memberships
  for each row when (old.role = 'owner')
  execute function app_private.keep_one_owner();

-- El historial y los créditos no se editan. Solo se borran en cascada.
create function app_private.append_only() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'DELETE' and pg_trigger_depth() > 1 then
    return old;
  end if;
  raise exception '% only accepts new rows', tg_table_name
    using errcode = 'restrict_violation';
end $$;

create trigger activity_events_append_only
  before update or delete on app.activity_events
  for each row execute function app_private.append_only();
create trigger credit_entries_append_only
  before update or delete on app.credit_entries
  for each row execute function app_private.append_only();

-- Un documento cuelga de textos y briefs; un asset, de creativos y archivos.
create function app_private.check_piece_kind() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from app.pieces
    where id = new.piece_id and kind::text = any (tg_argv)
  ) then
    raise exception 'This piece does not accept %', tg_table_name
      using errcode = 'check_violation', constraint = tg_name;
  end if;
  return new;
end $$;

create trigger documents_piece_kind
  before insert or update of piece_id on app.documents
  for each row execute function app_private.check_piece_kind('copy', 'brief');
create trigger assets_piece_kind
  before insert or update of piece_id on app.assets
  for each row execute function app_private.check_piece_kind('creative', 'files');

-- El cliente solo comenta en hilos compartidos de su proyecto.
create function app_private.check_client_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1
    from app.comment_threads t
    join app.pieces p on p.id = t.piece_id
    join app.share_links l on l.project_id = p.project_id
    join app.clients c on c.share_link_id = l.id
    where t.id = new.thread_id and t.visibility = 'shared'
      and c.id = new.actor_client_id
  ) then
    raise exception 'Clients only comment on shared threads of their project'
      using errcode = 'check_violation', constraint = 'comments_client_thread';
  end if;
  return new;
end $$;

create trigger comments_client_thread
  before insert or update of thread_id, actor_client_id on app.comments
  for each row when (new.actor_client_id is not null)
  execute function app_private.check_client_comment();

-- Los importes usan la moneda del espacio.
create function app_private.check_currency() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  project uuid;
begin
  if tg_table_name = 'project_budgets' then
    project := new.project_id;
  else
    select project_id into project from app.pieces where id = new.piece_id;
  end if;
  if not exists (
    select 1 from app.projects p
    join app.workspaces w on w.id = p.workspace_id
    where p.id = project and w.currency = new.currency
  ) then
    raise exception 'Amounts must use the workspace currency'
      using errcode = 'check_violation', constraint = tg_name;
  end if;
  return new;
end $$;

create trigger project_budgets_currency
  before insert or update on app.project_budgets
  for each row execute function app_private.check_currency();
create trigger piece_costs_currency
  before insert or update on app.piece_costs
  for each row execute function app_private.check_currency();
