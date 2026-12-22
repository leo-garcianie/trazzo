-- Reglas de proyectos y piezas que también se cumplen en la base de datos.

-- El editor necesita saber el plan para respetar sus límites, pero no puede
-- ver la suscripción.
create function app.workspace_plan(workspace uuid) returns app.plan_tier
language sql stable security definer set search_path = '' as $$
  select plan from app.subscriptions
  where workspace_id = workspace
    and workspace in (select app_private.my_workspaces('viewer'))
$$;
revoke execute on function app.workspace_plan(uuid) from public;
grant execute on function app.workspace_plan(uuid) to app_member;

-- Eliminar un proyecto y deshacerlo es solo del propietario.
create function app_private.check_project_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if app_private.profile_id() is not null
    and new.workspace_id not in (select app_private.my_workspaces('owner')) then
    raise exception 'Only owners delete or recover projects'
      using errcode = 'insufficient_privilege';
  end if;
  return new;
end $$;
create trigger projects_deletion
  before update of deleted_at on app.projects
  for each row when (old.deleted_at is distinct from new.deleted_at)
  execute function app_private.check_project_deletion();

-- Un responsable nuevo tiene que ser del espacio. El que ya estaba se
-- conserva aunque haya salido.
create function app_private.check_responsible() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  person uuid;
  workspace uuid;
begin
  if tg_table_name = 'projects' then
    person := new.lead_id;
    workspace := new.workspace_id;
  else
    person := new.assignee_id;
    workspace := app_private.workspace_of_project(new.project_id);
  end if;
  if not app_private.person_in(person, workspace) then
    raise exception 'The person in charge must be a member'
      using errcode = 'check_violation', constraint = tg_name;
  end if;
  return new;
end $$;
create trigger projects_lead
  before update of lead_id on app.projects
  for each row when (old.lead_id is distinct from new.lead_id)
  execute function app_private.check_responsible();
create trigger pieces_assignee
  before update of assignee_id on app.pieces
  for each row when (old.assignee_id is distinct from new.assignee_id)
  execute function app_private.check_responsible();

revoke execute on function app_private.check_project_deletion(),
  app_private.check_responsible() from public;
