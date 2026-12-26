-- La foto de perfil vive en Storage, fuera de los archivos de un espacio: es de
-- la persona. Al cambiarla, quitarla o eliminar la cuenta, la anterior se borra.
create function app_private.drop_old_photo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.deleted_files (storage_path) values (old.avatar_path)
    on conflict do nothing;
  return null;
end $$;
revoke execute on function app_private.drop_old_photo() from public;

create trigger profiles_photo_changed after update of avatar_path on app.profiles
  for each row
  when (old.avatar_path is not null and old.avatar_path is distinct from new.avatar_path)
  execute function app_private.drop_old_photo();
create trigger profiles_photo_deleted after delete on app.profiles
  for each row when (old.avatar_path is not null)
  execute function app_private.drop_old_photo();
