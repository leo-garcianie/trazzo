-- Permisos de la cola y peticiones repetidas.

-- La cola la usa la conexión de la API y de las tareas. Puede agregar, tomar y
-- terminar tareas, pero no cambiar las tablas.
grant usage on schema pgboss to trazzo_api;
grant select on all tables in schema pgboss to trazzo_api;
grant insert, update, delete on pgboss.queue, pgboss.schedule, pgboss.subscription,
  pgboss.job, pgboss.job_common, pgboss.job_dependency, pgboss.warning,
  pgboss.queue_stats, pgboss.instance to trazzo_api;
grant update (cron_on, flow_on, reindex_on, monitor_backoff_on) on pgboss.version to trazzo_api;
grant usage on all sequences in schema pgboss to trazzo_api;

-- Lo que se respondió a una petición con Idempotency-Key. Si la misma persona
-- la repite, recibe esto en vez de crear otra cosa. Se borra después de un día.
create table app.idempotency_keys (
  profile_id uuid not null references app.profiles (id),
  key        text not null check (length(key) between 1 and 100),
  request    text not null,  -- huella de lo que se pidió
  response   jsonb,
  created_at timestamptz not null default now(),
  primary key (profile_id, key)
);
create index on app.idempotency_keys (created_at);
alter table app.idempotency_keys enable row level security;
grant select, insert, delete on app.idempotency_keys to app_member;
grant update (response) on app.idempotency_keys to app_member;
grant select, delete on app.idempotency_keys to app_service;
create policy member_all on app.idempotency_keys for all to app_member
  using (profile_id = (select app_private.profile_id()))
  with check (profile_id = (select app_private.profile_id()));
