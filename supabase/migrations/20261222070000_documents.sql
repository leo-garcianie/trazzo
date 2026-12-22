-- Guarda el texto actual en el historial, si cambió desde la última versión.
-- La firma quien escribió, aunque la guarde otra persona: quien toma el turno
-- después, o el cliente que aprueba.
create function app.snapshot_document(piece uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  doc app.documents;
  last app.document_versions;
  version uuid;
begin
  if app_private.profile_id() is not null
    and piece not in (select app_private.my_pieces('editor')) then
    raise exception 'Only editors save versions' using errcode = 'insufficient_privilege';
  end if;
  select * into doc from app.documents where piece_id = piece for update;
  select * into last from app.document_versions
    where piece_id = piece order by number desc limit 1;
  if last.id is null and doc.search_text = '' then
    return null;
  end if;
  if last.content = doc.content then
    return last.id;
  end if;
  insert into app.document_versions (piece_id, number, content, created_by)
    values (piece, coalesce(last.number, 0) + 1, doc.content, doc.updated_by)
    returning id into version;
  return version;
end $$;
revoke execute on function app.snapshot_document(uuid) from public;
grant execute on function app.snapshot_document(uuid) to app_member, app_service;

-- Dónde está el fragmento comentado, contando letras del texto plano. La API
-- lo mueve en cada guardado. Los dos vacíos: ese texto ya no existe.
alter table app.comment_threads
  add column text_start int,
  add column text_end int,
  add constraint threads_text_range check (
    num_nonnulls(text_start, text_end) in (0, 2)
    and (text_start is null or (anchor = 'text' and 0 <= text_start and text_start < text_end))
  );
comment on column app.comment_threads.quoted_text is 'El fragmento como era al comentarlo';
grant update (text_start, text_end) on app.comment_threads to app_member;
