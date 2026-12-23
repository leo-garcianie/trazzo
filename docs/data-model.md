# Modelo de datos

El detalle de columnas, restricciones e índices está en las [migraciones](../supabase/migrations). Los diagramas por área se generaron a partir de ellas.

## Vista general

```mermaid
erDiagram
  profiles ||--o{ memberships : "belongs to"
  workspaces ||--o{ memberships : "has"
  workspaces ||--o{ projects : "contains"
  workspaces ||--o{ brand_kits : "stores"
  workspaces ||--o| subscriptions : "subscribes"
  workspaces ||--o{ credit_entries : "spends"
  projects ||--o{ pieces : "splits into"
  projects ||--o{ share_links : "shared by"
  projects ||--o{ ai_conversations : "discussed in"
  pieces ||--o| documents : "copy or brief"
  pieces ||--o{ assets : "creative or files"
  documents ||--o{ document_versions : "stores"
  assets ||--o{ asset_versions : "stores"
  files ||--o{ asset_versions : "is"
  pieces ||--o{ reviews : "receives"
  pieces ||--o{ comment_threads : "receives"
  comment_threads ||--o{ comments : "groups"
  share_links ||--o{ clients : "identifies"
  workspaces ||--o{ activity_events : "logs"
  activity_events ||--o{ notifications : "notifies"
```

## Cómo leer los diagramas

`PK` es la llave primaria, `FK` una referencia a otra tabla y `UK` un valor único. `nullable` marca lo que puede quedar vacío. Las líneas de «creado por», «subido por» y similares se omiten para que se lean mejor; todas apuntan a `profiles`. Una tabla sin columnas pertenece a otra área.

## Cuenta y espacios

```mermaid
erDiagram
  workspaces ||--o{ memberships : workspace_id
  profiles ||--o{ memberships : profile_id
  workspaces ||--o{ former_members : workspace_id
  profiles ||--o{ former_members : profile_id
  workspaces ||--o{ invitations : workspace_id
  workspaces ||--o| subscriptions : workspace_id
  profiles {
    uuid id PK
    text full_name
    text job_title "nullable"
    text avatar_path "nullable"
    app_locale locale
    text timezone
    timestamptz created_at
    timestamptz deleted_at "nullable"
  }
  workspaces {
    uuid id PK
    text name
    char currency
    timestamptz demo_expires_at "nullable"
    uuid created_by FK
    timestamptz created_at
  }
  memberships {
    uuid workspace_id PK, FK
    uuid profile_id PK, FK
    member_role role
    timestamptz created_at
  }
  invitations {
    uuid id PK
    uuid workspace_id FK
    text email
    member_role role
    text token_hash UK
    uuid invited_by FK
    timestamptz expires_at
    timestamptz accepted_at "nullable"
    timestamptz revoked_at "nullable"
    timestamptz created_at
  }
  subscriptions {
    uuid workspace_id PK, FK
    plan_tier plan
    subscription_status status
    text stripe_customer_id UK "nullable"
    text stripe_subscription_id UK "nullable"
    date current_period_start
    date current_period_end
    boolean cancel_at_period_end
    int seats
    timestamptz updated_at
  }
  former_members {
    uuid workspace_id PK, FK
    uuid profile_id PK, FK
    timestamptz left_at
  }
  stripe_events {
    text id PK
    text type
    timestamptz processed_at
  }
  stripe_cancellations {
    text stripe_subscription_id PK
    timestamptz created_at
  }
```

- `profiles.id` es el mismo id de la cuenta en Supabase Auth. Al eliminar una cuenta, la ficha queda anónima y el trabajo del equipo se conserva.
- `idempotency_keys` guarda un día lo que se respondió a cada `Idempotency-Key`, por persona. No sale en el diagrama, igual que las tablas de la cola, que viven en el esquema `pgboss`.
- `former_members` recuerda quién salió, para seguir mostrando su nombre junto a su trabajo. No da acceso.
- La invitación guarda solo una huella del token. Reenviarla crea un token nuevo y vuelve a contar los 7 días.
- `demo_expires_at` solo tiene valor en las copias de la demo. Sus imágenes viven en `demo/` dentro de Storage, son las mismas para todas y nunca se borran.
- `subscriptions` existe para todos los espacios, también los de Gratis. `seats` es por cuántas personas se cobra.
- `stripe_cancellations` anota las suscripciones que hay que terminar en Stripe, aunque su espacio ya no exista.

## Proyectos, piezas y archivos

```mermaid
erDiagram
  workspaces ||--o{ files : workspace_id
  profiles |o--o{ projects : lead_id
  workspaces ||--o{ brand_kits : workspace_id
  files |o--o{ brand_kits : logo_file_id
  workspaces ||--o{ projects : workspace_id
  files |o--o{ projects : cover_file_id
  brand_kits |o--o{ projects : brand_kit_id
  projects |o--o{ files : project_id
  projects ||--o| project_budgets : project_id
  projects ||--o{ pieces : project_id
  profiles |o--o{ pieces : assignee_id
  pieces ||--o| piece_costs : piece_id
  ai_requests |o--o{ files : ai_request_id
  projects {
    uuid id PK
    uuid workspace_id FK
    text name
    project_template template
    text cover_key "nullable"
    text background_key "nullable"
    uuid cover_file_id FK "nullable"
    uuid lead_id FK "nullable"
    date due_on "nullable"
    app_locale content_locale
    uuid brand_kit_id FK "nullable"
    boolean requires_client_approval
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
    timestamptz archived_at "nullable"
    timestamptz deleted_at "nullable"
  }
  project_budgets {
    uuid project_id PK, FK
    bigint amount_minor
    char currency
  }
  pieces {
    uuid id PK
    uuid project_id FK
    piece_kind kind
    text title
    text summary
    piece_status status
    float8 position
    uuid assignee_id FK "nullable"
    date starts_on "nullable"
    date due_on "nullable"
    boolean made_with_ai
    integer revision
    uuid created_by FK
    timestamptz created_at
    timestamptz updated_at
    timestamptz delivered_at "nullable"
    timestamptz deleted_at "nullable"
  }
  piece_costs {
    uuid piece_id PK, FK
    bigint amount_minor
    char currency
  }
  brand_kits {
    uuid id PK
    uuid workspace_id FK
    text name
    uuid logo_file_id FK "nullable"
    jsonb colors
    text voice
    timestamptz created_at
    timestamptz updated_at
  }
  files {
    uuid id PK
    uuid workspace_id FK
    uuid project_id FK "nullable"
    text storage_path
    text name
    text mime_type
    bigint size_bytes
    integer width "nullable"
    integer height "nullable"
    file_status status
    uuid ai_request_id FK "nullable"
    uuid uploaded_by FK
    timestamptz created_at
  }
```

- Presupuestos y costos están en tablas aparte. El lector y el cliente no pueden verlos, y los permisos de PostgreSQL se aplican por fila.
- `pieces.revision` sube con cada cambio. Quien guarda manda la versión que tenía; si ya no coincide, se rechaza.
- `pieces.position` permite mover una tarjeta entre otras dos sin renumerar la columna.

## Contenido

```mermaid
erDiagram
  pieces ||--o| documents : piece_id
  profiles |o--o{ documents : editing_by
  documents ||--o{ document_versions : piece_id
  document_versions |o--o{ document_versions : restored_from
  pieces ||--o{ assets : piece_id
  assets ||--o{ asset_versions : asset_id
  files ||--o{ asset_versions : file_id
  documents {
    uuid piece_id PK, FK
    jsonb content
    text search_text
    integer revision
    uuid updated_by FK
    timestamptz updated_at
    uuid editing_by FK "nullable"
    timestamptz editing_until "nullable"
  }
  document_versions {
    uuid id PK
    uuid piece_id FK
    integer number
    jsonb content
    uuid restored_from FK "nullable"
    uuid created_by FK
    timestamptz created_at
  }
  assets {
    uuid id PK
    uuid piece_id FK
    text name
    text format "nullable"
    integer position
    asset_status status
    timestamptz created_at
  }
  asset_versions {
    uuid id PK
    uuid asset_id FK
    integer number
    uuid file_id FK
    uuid created_by FK
    timestamptz created_at
  }
```

- Una pieza de tipo texto o brief tiene un `document`. Una de creativos o archivos tiene uno o más `assets`.
- El brief no repite responsable, estado, fecha ni costo: los lee de la pieza (BR-2).
- El brief se guarda solo mientras se escribe. Se crea una versión al soltar el turno de edición, al mandar a revisión y al recuperar una anterior.

## Cliente, comentarios y revisión

```mermaid
erDiagram
  projects ||--o{ share_links : project_id
  share_links ||--o{ clients : share_link_id
  pieces ||--o{ comment_threads : piece_id
  asset_versions |o--o{ comment_threads : asset_version_id
  comment_threads ||--o{ comments : thread_id
  profiles |o--o{ comments : actor_profile_id
  clients |o--o{ comments : actor_client_id
  comments ||--o{ comment_mentions : comment_id
  profiles ||--o{ comment_mentions : profile_id
  pieces ||--o{ reviews : piece_id
  asset_versions |o--o{ reviews : asset_version_id
  document_versions |o--o{ reviews : document_version_id
  comments |o--o{ reviews : comment_id
  profiles |o--o{ reviews : actor_profile_id
  clients |o--o{ reviews : actor_client_id
  share_links {
    uuid id PK
    uuid project_id FK
    app_locale locale
    timestamptz expires_at "nullable"
    timestamptz revoked_at "nullable"
    uuid created_by FK
    timestamptz created_at
  }
  clients {
    uuid id PK
    uuid share_link_id FK
    text name
    text email
    timestamptz created_at
  }
  comment_threads {
    uuid id PK
    uuid piece_id FK
    uuid asset_version_id FK "nullable"
    thread_anchor anchor
    numeric point_x "nullable"
    numeric point_y "nullable"
    text quoted_text "nullable"
    thread_visibility visibility
    timestamptz resolved_at "nullable"
    uuid resolved_by FK "nullable"
    timestamptz created_at
  }
  comments {
    uuid id PK
    uuid thread_id FK
    text body
    actor_kind actor_kind
    uuid actor_profile_id FK "nullable"
    uuid actor_client_id FK "nullable"
    timestamptz created_at
    timestamptz edited_at "nullable"
    timestamptz deleted_at "nullable"
  }
  comment_mentions {
    uuid comment_id PK, FK
    uuid profile_id PK, FK
  }
  reviews {
    uuid id PK
    uuid piece_id FK
    uuid asset_version_id FK "nullable"
    uuid document_version_id FK "nullable"
    review_decision decision
    uuid comment_id FK "nullable"
    actor_kind actor_kind
    uuid actor_profile_id FK "nullable"
    uuid actor_client_id FK "nullable"
    timestamptz created_at
    timestamptz superseded_at "nullable"
  }
```

- Un comentario sobre la imagen guarda su posición como proporción del ancho y del alto, así cae en el mismo lugar en cualquier pantalla (CR-4).
- Un comentario sobre texto guarda dónde empieza y dónde termina el fragmento, contando letras del texto plano. La API lo mueve en cada guardado (BR-3). Así pueden comentar el lector y el cliente, aunque otra persona esté editando. Si el fragmento se borra, el comentario queda con el texto citado.
- Los hilos nacen internos. Los del cliente siempre son compartidos.
- Una decisión apunta a la versión exacta que se revisó. Al subir otra, queda en el historial pero ya no cuenta (CR-3).

## Actividad y avisos

```mermaid
erDiagram
  workspaces ||--o{ activity_events : workspace_id
  projects |o--o{ activity_events : project_id
  pieces |o--o{ activity_events : piece_id
  profiles |o--o{ activity_events : actor_profile_id
  clients |o--o{ activity_events : actor_client_id
  profiles ||--o{ notifications : profile_id
  activity_events ||--o{ notifications : event_id
  activity_events {
    bigint id PK
    uuid workspace_id FK
    uuid project_id FK "nullable"
    uuid piece_id FK "nullable"
    text type
    actor_kind actor_kind
    uuid actor_profile_id FK "nullable"
    uuid actor_client_id FK "nullable"
    jsonb data
    timestamptz created_at
  }
  notifications {
    uuid id PK
    uuid profile_id FK
    bigint event_id FK
    notification_kind kind
    timestamptz read_at "nullable"
    timestamptz created_at
  }
```

- Toda acción crea una fila en `activity_events`, en la misma transacción que el cambio. Lo leen todos los miembros y no se puede editar, así que nunca guarda correos, importes ni contenido. Las invitaciones no se anotan: solo las ve el propietario. De ahí salen la actividad y los avisos.
- El autor puede ser una persona, un cliente, la IA o el sistema. En las acciones de la IA se guarda también quién la pidió.

## Trazzo IA y créditos

```mermaid
erDiagram
  workspaces ||--o{ ai_requests : workspace_id
  projects ||--o{ ai_conversations : project_id
  profiles ||--o{ ai_conversations : profile_id
  projects |o--o{ ai_requests : project_id
  profiles ||--o{ ai_requests : profile_id
  ai_conversations ||--o{ ai_messages : conversation_id
  ai_requests |o--o{ ai_messages : ai_request_id
  workspaces ||--o{ credit_entries : workspace_id
  ai_requests |o--o{ credit_entries : ai_request_id
  ai_conversations {
    uuid id PK
    uuid project_id FK
    uuid profile_id FK
    text title
    timestamptz created_at
    timestamptz updated_at
  }
  ai_messages {
    uuid id PK
    uuid conversation_id FK
    uuid ai_request_id FK "nullable"
    ai_message_role role
    text content
    ai_message_status status
    jsonb sources
    jsonb proposal "nullable"
    timestamptz created_at
  }
  ai_requests {
    uuid id PK
    uuid workspace_id FK
    uuid project_id FK "nullable"
    uuid profile_id FK
    ai_request_kind kind
    ai_request_status status
    jsonb input
    numeric cost_usd
    text error "nullable"
    timestamptz created_at
    timestamptz started_at "nullable"
    timestamptz finished_at "nullable"
  }
  credit_entries {
    bigint id PK
    uuid workspace_id FK
    date period_start
    credit_entry_kind kind
    integer amount
    uuid ai_request_id FK "nullable"
    timestamptz created_at
  }
  ai_daily_spend {
    date day PK
    numeric spent_usd
  }
```

- Saldo = suma de `credit_entries.amount` del periodo vigente. No existe una columna de saldo que se pueda desajustar.
- Cuántos créditos da cada plan lo dice solo `app_private.plan_credits`. Un espacio nuevo recibe los suyos al crearse, y cada mes empieza con `app.start_credit_period`. Los que sobran no pasan al mes siguiente.
- `ai_requests.cost_usd` es lo más que puede costar mientras está en curso, y lo que cobró el proveedor al terminar. `ai_daily_spend` lleva la suma del día y hace cumplir el tope.

## Reglas que cruzan tablas

Una restricción simple no alcanza para estas. Se cumplen en la API, dentro de una transacción, y las marcadas con ● también con un disparador en la base de datos.

| Regla                                                                                                      |     |
| ---------------------------------------------------------------------------------------------------------- | --- |
| Un espacio conserva al menos un propietario                                                                | ●   |
| `activity_events` y `credit_entries` no se editan. Solo se borran junto con su espacio o proyecto          | ●   |
| Un `document` solo cuelga de piezas de texto o brief; un `asset`, de creativos o archivos                  | ●   |
| Un comentario del cliente solo va en un hilo compartido de su proyecto                                     | ●   |
| El importe usa la moneda del espacio                                                                       | ●   |
| Eliminar un proyecto y deshacerlo es solo del propietario                                                  | ●   |
| Un responsable nuevo es del espacio                                                                        | ●   |
| Los cambios de estado siguen el diagrama de [Estados](states.md)                                           |     |
| El uso de créditos no supera el saldo. Se bloquea la fila de `subscriptions` del espacio mientras se cobra |     |
| El almacenamiento no supera 200 MB por espacio                                                             |     |
| Límites del plan: personas, proyectos activos y créditos                                                   |     |

## Permisos por fila

Todas las tablas tienen los permisos por fila encendidos y nada se permite por defecto. «Miembro» es cualquier persona del espacio al que pertenece la fila.

| Tablas                                                                                                    | Leer                                                | Escribir                                                                                                                     |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                                                                                                | Uno mismo y quienes comparten espacio               | Uno mismo                                                                                                                    |
| `workspaces`                                                                                              | Miembro                                             | Propietario                                                                                                                  |
| `memberships`                                                                                             | Miembro                                             | El propietario cambia roles y quita personas. Cualquiera puede salir. Nadie agrega a otro: se entra aceptando una invitación |
| `invitations`                                                                                             | Propietario                                         | Propietario                                                                                                                  |
| `subscriptions`, `credit_entries`                                                                         | Propietario; el editor consulta el saldo por la API | Solo el servicio                                                                                                             |
| `projects`, `pieces`, `documents`, `document_versions`, `assets`, `asset_versions`, `files`, `brand_kits` | Miembro                                             | Propietario y editor                                                                                                         |
| `project_budgets`, `piece_costs`                                                                          | Propietario y editor                                | Propietario y editor                                                                                                         |
| `share_links`                                                                                             | Propietario y editor                                | Propietario y editor                                                                                                         |
| `clients`                                                                                                 | Miembro. El cliente, solo su ficha                  | El cliente, al identificarse                                                                                                 |
| `comment_threads`, `comments`, `comment_mentions`                                                         | Miembro                                             | Miembro; cada quien edita solo lo suyo                                                                                       |
| `reviews`                                                                                                 | Miembro                                             | Propietario y editor                                                                                                         |
| `activity_events`                                                                                         | Miembro                                             | Se agrega con cada acción                                                                                                    |
| `notifications`                                                                                           | Su destinatario                                     | Las crea el servicio. Su destinatario las marca leídas                                                                       |
| `ai_conversations`, `ai_messages`, `ai_requests`                                                          | Quien la inició                                     | Quien la inició, si es propietario o editor. Respuestas, estados y costos, solo el servicio                                  |
| `ai_daily_spend`, `stripe_events`, `stripe_cancellations`                                                 | Nadie                                               | Solo el servicio                                                                                                             |

**El cliente con enlace** usa un rol de base de datos propio. Lee su proyecto, las piezas que no están en borrador, sus archivos, textos y versiones, y los hilos compartidos. Escribe comentarios y decisiones a su nombre. No alcanza ninguna otra tabla.

### Cómo se aplican

Las tablas viven en el esquema `app`, que Supabase no expone: el navegador no puede llegar a ellas ni con una sesión válida. La API entra con `trazzo_api`, que solo no puede leer nada, y en cada transacción toma un rol:

| Rol           | Quién                     | Datos que lleva                       |
| ------------- | ------------------------- | ------------------------------------- |
| `app_member`  | Una persona con cuenta    | `app.profile_id`                      |
| `app_client`  | Un cliente con enlace     | `app.share_link_id` y `app.client_id` |
| `app_service` | Tareas y avisos de Stripe | Ninguno. No tiene permisos por fila   |

- Los cambios se permiten por columna. Por ejemplo, nadie puede mover un proyecto a otro espacio.
- Crear un espacio y aceptar una invitación se hacen con `create_workspace` y `accept_invitation`, porque la persona todavía no es miembro.
- Eliminar la cuenta se hace con `delete_account`, porque toca datos de la persona en espacios de otros y su acceso en Supabase Auth.
- `profiles` se ve entre quienes comparten o compartieron espacio. El cliente solo ve el nombre y la foto de quien comentó o revisó algo que él puede ver.

## Qué pasa al borrar

| Se elimina              | Resultado                                                                                                                                                                                              |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Una pieza o un proyecto | Se oculta y se puede recuperar 30 días. Después se borran sus archivos y luego sus filas                                                                                                               |
| Un comentario           | Se oculta el texto y se conserva el lugar en la conversación                                                                                                                                           |
| Un miembro del espacio  | Se borra su membresía; su trabajo y su nombre permanecen                                                                                                                                               |
| Una cuenta              | Se borran el acceso, sus chats con la IA, sus avisos y las invitaciones a su correo. Nombre, puesto y foto pasan a ser anónimos. Los espacios donde era la única propietaria se borran, si lo confirmó |
| Una copia de la demo    | Se borra todo a las 24 horas, menos los archivos de ejemplo, que se comparten                                                                                                                          |
