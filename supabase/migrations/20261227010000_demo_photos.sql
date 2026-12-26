-- Quien prueba la demo recibe un perfil con una foto de ejemplo, que es la
-- misma para todos. Al borrar su perfil o cambiar la foto, no se elimina.
create or replace function app_private.drop_old_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.avatar_path not like 'demo/%' then
    insert into app.deleted_files (storage_path) values (old.avatar_path)
      on conflict do nothing;
  end if;
  return null;
end $$;
