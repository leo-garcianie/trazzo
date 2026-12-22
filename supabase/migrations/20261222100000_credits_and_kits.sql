-- Créditos de Trazzo IA y limpieza de los logos que ya nadie usa.

-- Única fuente de cuántos créditos da cada plan al mes.
create function app_private.plan_credits(plan app.plan_tier) returns int
language sql immutable set search_path = '' as $$
  select case plan when 'team' then 2500 else 100 end
$$;

-- Empieza un periodo: guarda sus fechas y carga los créditos del plan.
create function app.start_credit_period(workspace uuid, starts date, ends date)
returns void language plpgsql set search_path = '' as $$
declare
  current_plan app.plan_tier;
begin
  update app.subscriptions
    set current_period_start = starts, current_period_end = ends, updated_at = now()
    where workspace_id = workspace
    returning plan into strict current_plan;
  insert into app.credit_entries (workspace_id, period_start, kind, amount)
    values (workspace, starts, 'grant', app_private.plan_credits(current_plan));
end $$;

-- Un espacio nuevo empieza con sus créditos.
create function app_private.first_credits() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.credit_entries (workspace_id, period_start, kind, amount)
    values (new.workspace_id, new.current_period_start, 'grant',
      app_private.plan_credits(new.plan));
  return null;
end $$;
create trigger subscriptions_first_credits after insert on app.subscriptions
  for each row execute function app_private.first_credits();

-- Mes nuevo para los espacios Gratis cuyo periodo terminó. Repetirla no carga
-- dos veces. Los de Equipo esperan a que Stripe confirme el pago.
create function app.renew_free_credits() returns int
language plpgsql set search_path = '' as $$
declare
  due record;
  starts date;
  renewed int := 0;
begin
  for due in
    select workspace_id, current_period_end from app.subscriptions
    where plan = 'free' and current_period_end <= current_date
    for update skip locked
  loop
    starts := due.current_period_end;
    -- Si la tarea estuvo detenida, los meses perdidos no se acumulan.
    while starts + interval '1 month' <= current_date loop
      starts := starts + interval '1 month';
    end loop;
    perform app.start_credit_period(due.workspace_id, starts,
      (starts + interval '1 month')::date);
    renewed := renewed + 1;
  end loop;
  return renewed;
end $$;

-- Un logo o una portada se van cuando se cambian por otros.
create function app_private.drop_replaced_file() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from app.files f where f.id = (to_jsonb(old) ->> tg_argv[0])::uuid
    and not exists (select 1 from app.asset_versions where file_id = f.id)
    and not exists (select 1 from app.projects where cover_file_id = f.id)
    and not exists (select 1 from app.brand_kits where logo_file_id = f.id);
  return null;
end $$;
create trigger brand_kits_logo_changed after update of logo_file_id on app.brand_kits
  for each row when (old.logo_file_id is distinct from new.logo_file_id)
  execute function app_private.drop_replaced_file('logo_file_id');
create trigger brand_kits_logo_deleted after delete on app.brand_kits
  for each row execute function app_private.drop_replaced_file('logo_file_id');
create trigger projects_cover_changed after update of cover_file_id on app.projects
  for each row when (old.cover_file_id is distinct from new.cover_file_id)
  execute function app_private.drop_replaced_file('cover_file_id');

revoke execute on function app_private.plan_credits(app.plan_tier),
  app.start_credit_period(uuid, date, date), app_private.first_credits(),
  app.renew_free_credits(), app_private.drop_replaced_file() from public;
grant execute on function app_private.plan_credits(app.plan_tier),
  app.start_credit_period(uuid, date, date), app.renew_free_credits() to app_service;

-- El propietario ve en qué se usó cada crédito del periodo, pero no lo que se
-- le pidió a la IA: eso es de cada persona.
create function app.credit_details(workspace uuid)
returns table (id bigint, kind app.credit_entry_kind, amount int, request_id uuid,
  request_kind app.ai_request_kind, profile_id uuid, full_name text,
  project_id uuid, project_name text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select c.id, c.kind, c.amount, r.id, r.kind, r.profile_id, p.full_name,
    j.id, j.name, c.created_at
  from app.credit_entries c
  join app.subscriptions s on s.workspace_id = c.workspace_id
    and s.current_period_start = c.period_start
  left join app.ai_requests r on r.id = c.ai_request_id
  left join app.profiles p on p.id = r.profile_id
  left join app.projects j on j.id = r.project_id
  where c.workspace_id = workspace
    and workspace in (select app_private.my_workspaces('owner'))
$$;
revoke execute on function app.credit_details(uuid) from public;
grant execute on function app.credit_details(uuid) to app_member;
