-- El cliente ve también las imágenes puestas dentro de un texto que puede
-- leer. Solo las del mismo proyecto: el texto no abre otros archivos.
create or replace function app_private.client_files() returns setof uuid
language sql stable security definer set search_path = '' as $$
  select v.file_id from app.asset_versions v
  join app.assets a on a.id = v.asset_id
  where a.piece_id in (select app_private.client_pieces())
  union
  select f.id from app.documents d
  cross join lateral jsonb_path_query(
    d.content, 'strict $.**.attrs.fileId') as image(file_id)
  join app.files f on f.id::text = image.file_id #>> '{}'
  where d.piece_id in (select app_private.client_pieces())
    and f.project_id = app_private.client_project_id()
  union
  select cover_file_id from app.projects
  where id = app_private.client_project_id() and cover_file_id is not null
$$;
