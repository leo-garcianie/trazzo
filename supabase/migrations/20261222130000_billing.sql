-- Cambiar de plan con Stripe.

-- Por cuántas personas se cobra hoy. Una tarea lo ajusta cuando entra o sale
-- alguien.
alter table app.subscriptions add column seats int not null default 1 check (seats > 0);

-- Suscripciones de Stripe que hay que terminar: las de espacios borrados y
-- las que se pagaron dos veces.
create table app.stripe_cancellations (
  stripe_subscription_id text primary key,
  created_at             timestamptz not null default now()
);
alter table app.stripe_cancellations enable row level security;
grant select, insert, delete on app.stripe_cancellations to app_service;

create function app_private.cancel_in_stripe() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into app.stripe_cancellations (stripe_subscription_id)
    values (old.stripe_subscription_id) on conflict do nothing;
  return null;
end $$;
create trigger subscriptions_cancel_in_stripe after delete on app.subscriptions
  for each row when (old.stripe_subscription_id is not null)
  execute function app_private.cancel_in_stripe();

-- Si ya había créditos de ese mismo día, solo se agrega lo que falta.
create or replace function app.start_credit_period(workspace uuid, starts date, ends date)
returns void language plpgsql set search_path = '' as $$
declare
  current_plan app.plan_tier;
  missing int;
begin
  update app.subscriptions
    set current_period_start = starts, current_period_end = ends, updated_at = now()
    where workspace_id = workspace
    returning plan into strict current_plan;
  select app_private.plan_credits(current_plan) - coalesce(sum(amount), 0) into missing
    from app.credit_entries
    where workspace_id = workspace and period_start = starts and kind = 'grant';
  if missing > 0 then
    insert into app.credit_entries (workspace_id, period_start, kind, amount)
      values (workspace, starts, 'grant', missing);
  end if;
end $$;

-- En Gratis solo cabe una persona. Quien era editor cuando el espacio estaba
-- en Equipo conserva su rol, pero solo puede leer hasta que vuelva.
create function app.effective_role(role app.member_role, workspace uuid)
returns app.member_role
language sql stable security definer set search_path = '' as $$
  select case when effective_role.role = 'editor' and exists (
      select 1 from app.subscriptions
      where workspace_id = effective_role.workspace and plan = 'free')
    then 'viewer' else effective_role.role end
$$;
revoke execute on function app.effective_role(app.member_role, uuid),
  app_private.cancel_in_stripe() from public;
grant execute on function app.effective_role(app.member_role, uuid) to app_member;

create or replace function app_private.my_workspaces(min_role app.member_role)
returns setof uuid
language sql stable security definer set search_path = '' as $$
  -- El enum va de owner a viewer, así que "mayor permiso" es "menor o igual".
  select workspace_id from app.memberships
  where profile_id = app_private.profile_id() and role <= min_role
    and app.effective_role(role, workspace_id) <= min_role
$$;
