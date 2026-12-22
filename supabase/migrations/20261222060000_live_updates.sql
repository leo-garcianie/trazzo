-- Avisos en vivo. Salen de la base, así ningún cambio se queda sin aviso.
-- Dicen qué cambió, nunca el contenido: la pantalla lo pide a la API.

create function app_private.announce() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  channel text;
  message jsonb;
begin
  case tg_table_name
    when 'pieces' then
      channel := 'project:' || new.project_id;
      message := jsonb_build_object('id', new.id, 'revision', new.revision);
    when 'documents' then
      select 'project:' || project_id into channel from app.pieces where id = new.piece_id;
      message := jsonb_build_object('id', new.piece_id, 'revision', new.revision);
    when 'comment_threads' then
      select 'project:' || project_id into channel from app.pieces where id = new.piece_id;
      message := jsonb_build_object('id', new.id, 'pieceId', new.piece_id);
    when 'comments' then
      select 'project:' || p.project_id, jsonb_build_object('id', t.id, 'pieceId', p.id)
        into channel, message
        from app.comment_threads t join app.pieces p on p.id = t.piece_id
        where t.id = new.thread_id;
    else
      channel := 'profile:' || new.profile_id;
      message := jsonb_build_object('id', new.id);
  end case;
  perform realtime.send(message, tg_argv[0], channel, true);
  return null;
end $$;

create trigger pieces_live after insert or update on app.pieces
  for each row execute function app_private.announce('piece.changed');
create trigger documents_live after update on app.documents
  for each row when (old.revision <> new.revision
    or old.editing_by is distinct from new.editing_by)
  execute function app_private.announce('document.changed');
create trigger comment_threads_live after insert or update on app.comment_threads
  for each row execute function app_private.announce('thread.changed');
create trigger comments_live after insert or update on app.comments
  for each row execute function app_private.announce('thread.changed');
create trigger notifications_live after insert on app.notifications
  for each row execute function app_private.announce('notification.created');
create trigger ai_requests_live after update of status on app.ai_requests
  for each row execute function app_private.announce('ai_request.changed');

-- Quién puede escuchar un canal. Es lo único que el navegador consulta aquí.
create function app_private.can_listen(channel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case split_part(channel, ':', 1)
    when 'profile' then split_part(channel, ':', 2) = (select auth.uid())::text
    when 'project' then exists (
      select 1 from app.projects p
      join app.memberships m on m.workspace_id = p.workspace_id
      where p.id::text = split_part(channel, ':', 2)
        and p.deleted_at is null and m.profile_id = (select auth.uid()))
    else false
  end
$$;

revoke execute on function app_private.announce(), app_private.can_listen(text) from public;
grant usage on schema app_private to authenticated;
grant execute on function app_private.can_listen(text) to authenticated;

create policy trazzo_listen on realtime.messages for select to authenticated
  using (extension = 'broadcast'
    and (select app_private.can_listen((select realtime.topic()))));
