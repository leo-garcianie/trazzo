-- Un lugar privado para los archivos. Se suben y se ven con enlaces temporales
-- que firma la API; sin ellos nadie llega, porque no hay ningún permiso aquí.
insert into storage.buckets (id, name, public, file_size_limit)
  values ('files', 'files', false, 52428800)  -- 50 MB
  on conflict (id) do nothing;

-- Archivos por borrar de Storage. Borrar una fila, un proyecto o un espacio
-- entero los deja aquí en la misma transacción; una tarea los quita después.
create table app.deleted_files (
  storage_path text primary key,
  created_at   timestamptz not null default now()
);
alter table app.deleted_files enable row level security;
grant select, insert, delete on app.deleted_files to app_service;

create function app_private.queue_file_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Las copias de la demo comparten la ruta con el original.
  if not exists (select 1 from app.files where storage_path = old.storage_path) then
    insert into app.deleted_files (storage_path) values (old.storage_path)
      on conflict do nothing;
  end if;
  return null;
end $$;
create trigger files_deletion after delete on app.files
  for each row execute function app_private.queue_file_deletion();
create index on app.files (storage_path);

-- Un archivo se va con lo último que lo usaba.
create function app_private.drop_unused_file() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.files f where f.id = old.file_id
    and not exists (select 1 from app.asset_versions where file_id = f.id)
    and not exists (select 1 from app.projects where cover_file_id = f.id)
    and not exists (select 1 from app.brand_kits where logo_file_id = f.id);
  return null;
end $$;
create trigger asset_versions_file after delete on app.asset_versions
  for each row execute function app_private.drop_unused_file();

revoke execute on function app_private.queue_file_deletion(),
  app_private.drop_unused_file() from public;
