-- Avisa a personas de algo que acaba de pasar. Quien lo hizo no recibe aviso,
-- y tampoco quien ya no es del espacio. Si a alguien le toca por dos razones,
-- cuenta la primera.
create function app.notify(event bigint, reason app.notification_kind, people uuid[])
returns void
language sql security definer set search_path = '' as $$
  insert into app.notifications (profile_id, event_id, kind)
  select m.profile_id, e.id, reason
  from app.activity_events e
  join app.memberships m on m.workspace_id = e.workspace_id
  where e.id = event
    and m.profile_id = any (people)
    and m.profile_id is distinct from e.actor_profile_id
    -- Una persona solo avisa de lo que hizo ella.
    and (app_private.profile_id() is null
      or e.actor_profile_id = app_private.profile_id())
  on conflict (profile_id, event_id) do nothing
$$;
revoke execute on function app.notify(bigint, app.notification_kind, uuid[]) from public;
grant execute on function app.notify(bigint, app.notification_kind, uuid[])
  to app_member, app_service;
