-- Un solo permiso para quitar a alguien o salir: PostgreSQL revisa menos.
drop policy member_delete on app.memberships;
drop policy member_leave on app.memberships;
create policy member_delete on app.memberships for delete to app_member
  using (profile_id = (select app_private.profile_id())
    or workspace_id in (select app_private.my_workspaces('owner')));

-- Eliminar la cuenta también deja en el historial que la persona salió.
-- Lo demás es igual que en account_exit.
create or replace function app.delete_account(confirmed uuid[]) returns setof uuid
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
  insert into app.activity_events (workspace_id, type, actor_kind, actor_profile_id)
    select workspace_id, 'member.left', 'person', me
    from app.memberships where profile_id = me;
  delete from app.memberships where profile_id = me;
  update app.profiles
    set full_name = 'Deleted account', job_title = null, avatar_path = null,
      locale = default, timezone = default, deleted_at = now()
    where id = me;

  -- Cierra también sus sesiones y la conexión con Google.
  delete from auth.users where id = me;
end $$;
