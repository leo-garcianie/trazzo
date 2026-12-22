-- Demo pública: cada visita tiene su propia copia, que dura 24 horas.

-- La demo trae todo lo de Equipo, pero pocos créditos: la IA cuesta de verdad.
create or replace function app_private.first_credits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.credit_entries (workspace_id, period_start, kind, amount)
    select new.workspace_id, new.current_period_start, 'grant',
      case when w.demo_expires_at is null
        then app_private.plan_credits(new.plan) else 60 end
    from app.workspaces w where w.id = new.workspace_id;
  return null;
end $$;

-- Las imágenes de ejemplo son las mismas para todas las copias.
create or replace function app_private.queue_file_deletion() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.storage_path not like 'demo/%'
    and not exists (select 1 from app.files where storage_path = old.storage_path) then
    insert into app.deleted_files (storage_path) values (old.storage_path)
      on conflict do nothing;
  end if;
  return null;
end $$;

-- Borra las copias vencidas con sus visitantes, y las sesiones anónimas que
-- nunca abrieron una.
create function app.clean_demos() returns void
language plpgsql security definer set search_path = '' as $$
declare
  visitors uuid[] := array(
    select created_by from app.workspaces where demo_expires_at < now());
begin
  delete from app.workspaces where demo_expires_at < now();
  -- Quien volvió a entrar tiene otra copia todavía viva.
  visitors := array(select unnest(visitors)
    except select created_by from app.workspaces);
  delete from app.idempotency_keys where profile_id = any (visitors);
  delete from app.former_members where profile_id = any (visitors);
  delete from app.profiles where id = any (visitors);
  delete from auth.users u
    where u.is_anonymous and u.created_at < now() - interval '1 day'
      and not exists (select 1 from app.workspaces where created_by = u.id);
end $$;
revoke execute on function app.clean_demos() from public;
grant execute on function app.clean_demos() to app_service;
