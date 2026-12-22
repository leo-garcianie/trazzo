-- Trazzo: tablas, restricciones e índices.
--
-- Convenciones:
--   * Todo vive en el esquema app, que Supabase no expone: solo se llega por la API.
--   * Nombres en inglés, igual que el código. Textos de la app en español e inglés.
--   * Fechas con hora en timestamptz (UTC). Días sueltos en date.
--   * Importes en la unidad menor de la moneda (centavos), como entero.
--   * Las referencias que cruzan ramas del borrado en cascada se comprueban al
--     final de la transacción (deferrable), para poder borrar un proyecto entero.
--   * Colores y otros datos de forma libre, en jsonb.

create schema app;
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
set search_path = app, extensions;


-- ---------------------------------------------------------------------------
-- Tipos
-- ---------------------------------------------------------------------------
create type app_locale        as enum ('es', 'en');
create type member_role       as enum ('owner', 'editor', 'viewer');
create type project_template  as enum ('identity', 'launch', 'social', 'blank');
create type piece_kind        as enum ('copy', 'brief', 'creative', 'files');
create type piece_status      as enum ('draft', 'in_review', 'approved', 'delivered');
create type asset_status      as enum ('pending', 'approved', 'changes_requested');
create type review_decision   as enum ('approved', 'changes_requested');
create type file_status       as enum ('uploading', 'ready', 'failed');
create type thread_anchor     as enum ('general', 'point', 'text');
create type thread_visibility as enum ('internal', 'shared');
create type actor_kind        as enum ('person', 'client', 'ai', 'system');
create type notification_kind as enum ('mention', 'assignment', 'review', 'reply');
create type ai_message_role   as enum ('user', 'assistant');
create type ai_message_status as enum ('streaming', 'complete', 'stopped', 'failed');
create type ai_request_kind   as enum ('chat', 'text', 'image');
create type ai_request_status as enum ('queued', 'running', 'done', 'partial', 'failed');
create type credit_entry_kind as enum ('grant', 'usage', 'refund');
create type plan_tier         as enum ('free', 'team');
create type subscription_status as enum ('active', 'past_due', 'canceled');

-- ---------------------------------------------------------------------------
-- Cuenta y espacios
-- ---------------------------------------------------------------------------

-- Mismo id que auth.users de Supabase. No lleva llave foránea a propósito:
-- al eliminar una cuenta se borra el acceso y aquí queda una ficha anónima,
-- para que el trabajo del equipo conserve su autor.
create table profiles (
  id          uuid primary key,
  full_name   text not null check (length(full_name) between 1 and 120),
  job_title   text,
  avatar_path text,
  locale      app_locale not null default 'es',
  timezone    text not null default 'America/Mexico_City',
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create table workspaces (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(name) between 1 and 80),
  currency        char(3) not null default 'MXN' check (currency ~ '^[A-Z]{3}$'),
  demo_expires_at timestamptz,  -- solo en copias de la demo
  created_by      uuid not null references profiles (id),
  created_at      timestamptz not null default now()
);
create index on workspaces (demo_expires_at) where demo_expires_at is not null;

create table memberships (
  workspace_id uuid not null references workspaces (id) on delete cascade,
  profile_id   uuid not null references profiles (id),
  role         member_role not null,
  created_at   timestamptz not null default now(),
  primary key (workspace_id, profile_id)
);
create index on memberships (profile_id);

create table invitations (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  email        text not null check (email = lower(email)),
  role         member_role not null,
  token_hash   text not null unique,  -- nunca se guarda el token
  invited_by   uuid not null references profiles (id),
  expires_at   timestamptz not null default now() + interval '7 days',
  accepted_at  timestamptz,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now()
);
-- Una sola invitación pendiente por correo y espacio.
create unique index invitations_pending_key on invitations (workspace_id, email)
  where accepted_at is null and revoked_at is null;

-- ---------------------------------------------------------------------------
-- Archivos y kit de marca
-- ---------------------------------------------------------------------------
create table files (
  id            uuid primary key default gen_random_uuid(),
  workspace_id  uuid not null references workspaces (id) on delete cascade,
  project_id    uuid,  -- vacío en logos del kit de marca
  storage_path  text not null,  -- las copias de la demo comparten la ruta original
  name          text not null,
  mime_type     text not null,
  size_bytes    bigint not null check (size_bytes between 1 and 52428800),  -- 50 MB
  width         int,
  height        int,
  status        file_status not null default 'uploading',
  ai_request_id uuid,  -- lleno si la hizo Trazzo IA
  uploaded_by   uuid not null references profiles (id),
  created_at    timestamptz not null default now()
);
create index on files (workspace_id, created_at desc);
create index on files (project_id);
create index files_name_search on files using gin (name gin_trgm_ops);

create table brand_kits (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  name         text not null,
  logo_file_id uuid references files (id) on delete set null,
  colors       jsonb not null default '[]' check (jsonb_typeof(colors) = 'array'),  -- [{name, hex}], el primero es el principal
  voice        text not null default '',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (workspace_id, name)
);

-- ---------------------------------------------------------------------------
-- Proyectos y piezas
-- ---------------------------------------------------------------------------
create table projects (
  id                       uuid primary key default gen_random_uuid(),
  workspace_id             uuid not null references workspaces (id) on delete cascade,
  name                     text not null check (length(name) between 1 and 120),
  template                 project_template not null default 'blank',
  cover_key                text,  -- una de las 24 ilustraciones
  background_key           text,  -- uno de los 4 fondos
  cover_file_id            uuid references files (id) deferrable initially deferred,  -- o una foto propia
  lead_id                  uuid references profiles (id),
  due_on                   date,
  content_locale           app_locale not null default 'es',  -- idioma en que escribe la IA
  brand_kit_id             uuid references brand_kits (id) on delete set null,
  requires_client_approval boolean not null default false,
  created_by               uuid not null references profiles (id),
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now(),
  archived_at              timestamptz,
  deleted_at               timestamptz,  -- se borra de verdad a los 30 días
  constraint projects_one_cover check (
    (cover_file_id is not null and cover_key is null and background_key is null)
    or (cover_file_id is null and cover_key is not null and background_key is not null)
  )
);
create index on projects (workspace_id) where deleted_at is null;
create index on projects (deleted_at) where deleted_at is not null;
create index projects_name_search on projects using gin (name gin_trgm_ops);

alter table files add constraint files_project_id_fkey
  foreign key (project_id) references projects (id) on delete cascade;

-- Los importes viven aparte porque el lector y el cliente no pueden verlos, y
-- los permisos de Postgres se aplican por fila, no por columna.
create table project_budgets (
  project_id   uuid primary key references projects (id) on delete cascade,
  amount_minor bigint not null check (amount_minor >= 0),
  currency     char(3) not null
);

create table pieces (
  id           uuid primary key default gen_random_uuid(),
  project_id   uuid not null references projects (id) on delete cascade,
  kind         piece_kind not null,
  title        text not null check (length(title) between 1 and 200),
  summary      text not null default '',
  status       piece_status not null default 'draft',
  position     double precision not null,  -- orden dentro de su columna
  assignee_id  uuid references profiles (id),
  starts_on    date,
  due_on       date,
  made_with_ai boolean not null default false,
  revision     int not null default 1,  -- sube con cada cambio; evita pisar cambios ajenos
  created_by   uuid not null references profiles (id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  delivered_at timestamptz,
  deleted_at   timestamptz,
  check (starts_on is null or due_on is null or starts_on <= due_on),
  check ((status = 'delivered') = (delivered_at is not null))
);
create index on pieces (project_id, status, position) where deleted_at is null;
create index on pieces (assignee_id) where deleted_at is null;
create index pieces_title_search on pieces using gin (title gin_trgm_ops);

create table piece_costs (
  piece_id     uuid primary key references pieces (id) on delete cascade,
  amount_minor bigint not null check (amount_minor >= 0),
  currency     char(3) not null
);

-- ---------------------------------------------------------------------------
-- Contenido: textos y archivos de las piezas
-- ---------------------------------------------------------------------------

-- Para piezas de tipo copy y brief. Responsable, fecha, estado y costo no se
-- repiten aquí: se leen de la pieza, así siempre coinciden.
create table documents (
  piece_id      uuid primary key references pieces (id) on delete cascade,
  content       jsonb not null default '{}',
  search_text   text not null default '',  -- texto plano para el buscador
  revision      int not null default 1,
  updated_by    uuid not null references profiles (id),
  updated_at    timestamptz not null default now(),
  editing_by    uuid references profiles (id),  -- quién tiene el turno de edición
  editing_until timestamptz,
  check ((editing_by is null) = (editing_until is null))
);
create index documents_text_search on documents using gin (search_text gin_trgm_ops);

create table document_versions (
  id            uuid primary key default gen_random_uuid(),
  piece_id      uuid not null references documents (piece_id) on delete cascade,
  number        int not null check (number > 0),
  content       jsonb not null,
  restored_from uuid references document_versions (id) on delete set null,
  created_by    uuid not null references profiles (id),
  created_at    timestamptz not null default now(),
  unique (piece_id, number)
);

-- Para piezas de tipo creative (cada variación) y files (cada archivo).
create table assets (
  id         uuid primary key default gen_random_uuid(),
  piece_id   uuid not null references pieces (id) on delete cascade,
  name       text not null,
  format     text,  -- feed, story, banner...
  position   int not null default 0,
  status     asset_status not null default 'pending',
  created_at timestamptz not null default now()
);
create index on assets (piece_id, position);
create index on assets (format);

create table asset_versions (
  id         uuid primary key default gen_random_uuid(),
  asset_id   uuid not null references assets (id) on delete cascade,
  number     int not null check (number > 0),  -- la vigente es la mayor
  file_id    uuid not null references files (id) deferrable initially deferred,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now(),
  unique (asset_id, number)
);
create index on asset_versions (file_id);

-- ---------------------------------------------------------------------------
-- Cliente con enlace
-- ---------------------------------------------------------------------------

-- El enlace lleva este id más una firma. Aquí no se guarda ningún secreto.
create table share_links (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  locale     app_locale not null default 'es',
  expires_at timestamptz,
  revoked_at timestamptz,
  created_by uuid not null references profiles (id),
  created_at timestamptz not null default now()
);
create unique index share_links_one_live on share_links (project_id) where revoked_at is null;

create table clients (
  id            uuid primary key default gen_random_uuid(),
  share_link_id uuid not null references share_links (id) on delete cascade,
  name          text not null check (length(name) between 1 and 120),
  email         text not null,
  created_at    timestamptz not null default now()
);
create index on clients (share_link_id);

-- ---------------------------------------------------------------------------
-- Revisión y comentarios
-- ---------------------------------------------------------------------------
create table comment_threads (
  id               uuid primary key default gen_random_uuid(),
  piece_id         uuid not null references pieces (id) on delete cascade,
  asset_version_id uuid references asset_versions (id) on delete cascade,
  anchor           thread_anchor not null default 'general',
  point_x          numeric(6,5) check (point_x between 0 and 1),  -- proporción del ancho
  point_y          numeric(6,5) check (point_y between 0 and 1),  -- proporción del alto
  quoted_text      text,  -- la marca con el id del hilo vive dentro del documento
  visibility       thread_visibility not null default 'internal',
  resolved_at      timestamptz,
  resolved_by      uuid references profiles (id),
  created_at       timestamptz not null default now(),
  constraint threads_anchor_data check (
    (anchor = 'general' and point_x is null and point_y is null and quoted_text is null)
    or (anchor = 'point' and asset_version_id is not null and point_x is not null
        and point_y is not null and quoted_text is null)
    or (anchor = 'text' and quoted_text is not null and point_x is null and point_y is null)
  )
);
create index on comment_threads (piece_id);

create table comments (
  id               uuid primary key default gen_random_uuid(),
  thread_id        uuid not null references comment_threads (id) on delete cascade,
  body             text not null check (length(body) between 1 and 5000),
  actor_kind       actor_kind not null,
  actor_profile_id uuid references profiles (id),
  actor_client_id  uuid references clients (id) deferrable initially deferred,
  created_at       timestamptz not null default now(),
  edited_at        timestamptz,
  deleted_at       timestamptz,
  constraint comments_actor check (
    (actor_kind = 'person' and actor_profile_id is not null and actor_client_id is null)
    or (actor_kind = 'client' and actor_client_id is not null and actor_profile_id is null)
  )
);
create index on comments (thread_id, created_at);

create table comment_mentions (
  comment_id uuid not null references comments (id) on delete cascade,
  profile_id uuid not null references profiles (id),
  primary key (comment_id, profile_id)
);

-- Cada decisión queda firmada. Solo personas y clientes: la IA no aprueba.
create table reviews (
  id                  uuid primary key default gen_random_uuid(),
  piece_id            uuid not null references pieces (id) on delete cascade,
  asset_version_id    uuid references asset_versions (id) on delete cascade,
  document_version_id uuid references document_versions (id) on delete cascade,
  decision            review_decision not null,
  comment_id          uuid references comments (id) deferrable initially deferred,
  actor_kind          actor_kind not null,
  actor_profile_id    uuid references profiles (id),
  actor_client_id     uuid references clients (id) deferrable initially deferred,
  created_at          timestamptz not null default now(),
  superseded_at       timestamptz,  -- lleno cuando una versión nueva reinicia la aprobación
  constraint reviews_actor check (
    (actor_kind = 'person' and actor_profile_id is not null and actor_client_id is null)
    or (actor_kind = 'client' and actor_client_id is not null and actor_profile_id is null)
  ),
  constraint reviews_one_subject check (num_nonnulls(asset_version_id, document_version_id) = 1),
  constraint reviews_changes_need_comment check (decision = 'approved' or comment_id is not null)
);
create index on reviews (piece_id, created_at desc);
create index on reviews (asset_version_id);

-- ---------------------------------------------------------------------------
-- Actividad y avisos
-- ---------------------------------------------------------------------------

-- Historial único. Solo se agregan filas, nunca se editan.
create table activity_events (
  id               bigint generated always as identity primary key,
  workspace_id     uuid not null references workspaces (id) on delete cascade,
  project_id       uuid references projects (id) on delete cascade,
  piece_id         uuid references pieces (id) on delete cascade,
  type             text not null,  -- piece.moved, review.approved...
  actor_kind       actor_kind not null,
  actor_profile_id uuid references profiles (id),  -- en acciones de la IA, quien la pidió
  actor_client_id  uuid references clients (id) deferrable initially deferred,
  data             jsonb not null default '{}',
  created_at       timestamptz not null default now(),
  constraint events_actor check (
    (actor_kind in ('person', 'ai') and actor_profile_id is not null and actor_client_id is null)
    or (actor_kind = 'client' and actor_client_id is not null and actor_profile_id is null)
    or (actor_kind = 'system' and actor_profile_id is null and actor_client_id is null)
  )
);
create index on activity_events (workspace_id, created_at desc);
create index on activity_events (project_id, created_at desc);

create table notifications (
  id         uuid primary key default gen_random_uuid(),
  profile_id uuid not null references profiles (id) on delete cascade,
  event_id   bigint not null references activity_events (id) on delete cascade,
  kind       notification_kind not null,
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  unique (profile_id, event_id)
);
create index on notifications (profile_id, created_at desc) where read_at is null;

-- ---------------------------------------------------------------------------
-- Trazzo IA
-- ---------------------------------------------------------------------------
create table ai_conversations (
  id         uuid primary key default gen_random_uuid(),
  project_id uuid not null references projects (id) on delete cascade,
  profile_id uuid not null references profiles (id),  -- cada conversación es privada
  title      text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on ai_conversations (profile_id, updated_at desc);

create table ai_requests (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references workspaces (id) on delete cascade,
  project_id   uuid references projects (id) on delete set null,
  profile_id   uuid not null references profiles (id),
  kind         ai_request_kind not null,
  status       ai_request_status not null default 'queued',
  input        jsonb not null default '{}',
  cost_usd     numeric(10,5) not null default 0,  -- costo real del proveedor
  error        text,
  created_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index on ai_requests (workspace_id, created_at desc);

alter table files add constraint files_ai_request_id_fkey
  foreign key (ai_request_id) references ai_requests (id) on delete set null;

create table ai_messages (
  id              uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations (id) on delete cascade,
  ai_request_id   uuid references ai_requests (id) on delete set null,
  role            ai_message_role not null,
  content         text not null default '',
  status          ai_message_status not null default 'complete',
  sources         jsonb not null default '[]',  -- qué leyó para responder
  created_at      timestamptz not null default now()
);
create index on ai_messages (conversation_id, created_at);

-- Libro de créditos. Solo se agregan filas; el saldo es la suma del periodo.
create table credit_entries (
  id            bigint generated always as identity primary key,
  workspace_id  uuid not null references workspaces (id) on delete cascade,
  period_start  date not null,
  kind          credit_entry_kind not null,
  amount        int not null,
  ai_request_id uuid references ai_requests (id) deferrable initially deferred,
  created_at    timestamptz not null default now(),
  constraint credits_sign check (
    (kind = 'usage' and amount < 0 and ai_request_id is not null)
    or (kind = 'refund' and amount > 0 and ai_request_id is not null)
    or (kind = 'grant' and amount > 0 and ai_request_id is null)
  )
);
create index on credit_entries (workspace_id, period_start);

-- Tope diario de gasto de toda la app.
create table ai_daily_spend (
  day       date primary key,
  spent_usd numeric(10,5) not null default 0 check (spent_usd >= 0)
);

-- ---------------------------------------------------------------------------
-- Plan
-- ---------------------------------------------------------------------------
create table subscriptions (
  workspace_id           uuid primary key references workspaces (id) on delete cascade,
  plan                   plan_tier not null default 'free',
  status                 subscription_status not null default 'active',
  stripe_customer_id     text unique,
  stripe_subscription_id text unique,
  current_period_start   date not null default current_date,
  current_period_end     date not null default (current_date + interval '1 month'),
  cancel_at_period_end   boolean not null default false,
  updated_at             timestamptz not null default now()
);

-- Stripe puede mandar el mismo aviso dos veces; el id evita procesarlo de nuevo.
create table stripe_events (
  id           text primary key,
  type         text not null,
  processed_at timestamptz not null default now()
);

reset search_path;
