# Arquitectura

## El sistema y lo que lo rodea

```mermaid
flowchart TB
  equipo([Equipo])
  cliente([Cliente con enlace])
  trazzo[Trazzo]
  google[Google: entrar con cuenta]
  ia[Proveedor de IA: textos e imágenes]
  stripe[Stripe en modo de prueba]
  correo[Proveedor de correo]

  equipo --> trazzo
  cliente --> trazzo
  trazzo --> google
  trazzo --> ia
  trazzo <--> stripe
  trazzo --> correo
```

## Partes

```mermaid
flowchart TB
  nav([Navegador])

  subgraph app [Trazzo]
    web["Web · Next<br/>pantallas y textos"]
    api["API · Nest<br/>reglas y permisos"]
    worker["Tareas · Nest<br/>IA, correos y limpieza"]
  end

  subgraph supa [Supabase]
    auth["Auth<br/>cuentas y sesiones"]
    db[("PostgreSQL<br/>datos y cola de tareas")]
    storage["Storage<br/>archivos privados"]
    rt["Realtime<br/>avisos de cambio"]
  end

  ext["IA · Stripe · Correo"]

  nav -->|páginas| web
  nav -->|"/api, mismo dominio"| web
  web -->|reenvía /api| api
  nav -->|entrar| auth
  nav -->|subir y ver con enlace temporal| storage
  nav <-->|escuchar cambios| rt
  api -->|como la persona, con sus permisos| db
  api -->|firma enlaces| storage
  db -->|avisa cambios| rt
  worker -->|toma tareas| db
  worker --> storage
  worker --> ext
  api <-->|chat y pagos| ext
```

| Parte    | Hace                                                                                     | No hace                                                    |
| -------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Web      | Muestra pantallas, traduce, guarda la sesión en cookies                                  | No lee la base de datos ni decide permisos                 |
| API      | Es la única que lee y cambia datos. Comprueba permisos y registra la actividad           | No guarda archivos ni espera tareas largas                 |
| Tareas   | Genera imágenes, envía correos, limpia lo vencido. Mismo código que la API, otro proceso | No atiende al navegador                                    |
| Supabase | Cuentas, base de datos, archivos y avisos en vivo                                        | No contiene reglas de negocio, salvo los permisos por fila |

## Módulos de la API

```mermaid
flowchart LR
  subgraph base [Base común]
    acceso[Permisos]
    actividad[Actividad y avisos]
    cola[Cola de tareas]
  end
  espacios[Espacios] --> base
  proyectos[Proyectos y piezas] --> base
  documentos[Briefs y textos] --> proyectos
  creativos[Archivos y creativos] --> proyectos
  revision[Revisión y comentarios] --> proyectos
  enlaces[Enlace del cliente] --> revision
  iamod[Trazzo IA] --> proyectos
  iamod --> plan[Plan y créditos]
  plan --> espacios
  demo[Demo] --> espacios
```

| Módulo                 | En el código          | Tablas                                                                   |
| ---------------------- | --------------------- | ------------------------------------------------------------------------ |
| Permisos               | `access`              |                                                                          |
| Actividad y avisos     | `activity`            | `activity_events`, `notifications`                                       |
| Cola de tareas         | `jobs`, `idempotency` | Las propias de la cola, `idempotency_keys`                               |
| Espacios               | `workspaces`          | `profiles`, `workspaces`, `memberships`, `former_members`, `invitations` |
| Proyectos y piezas     | `projects`            | `projects`, `project_budgets`, `pieces`, `piece_costs`                   |
| Briefs y textos        | `documents`           | `documents`, `document_versions`                                         |
| Archivos y creativos   | `files`, `assets`     | `files`, `deleted_files`, `assets`, `asset_versions`                     |
| Revisión y comentarios | `reviews`             | `reviews`, `comment_threads`, `comments`, `comment_mentions`             |
| Inicio y búsqueda      | `overview`            | Ninguna: solo lee                                                        |
| Enlace del cliente     | `sharing`             | `share_links`, `clients`                                                 |
| Trazzo IA              | `ai`                  | `ai_conversations`, `ai_messages`, `ai_requests`, `ai_daily_spend`       |
| Kit de marca           | `brand-kits`          | `brand_kits`                                                             |
| Plan y créditos        | `billing`             | `subscriptions`, `credit_entries`, `stripe_events`                       |
| Demo                   | `demo`                |                                                                          |

Cada módulo es dueño de sus tablas. Para cambiar algo de otro módulo, le pide que lo haga; no escribe en sus tablas.

## Rutas de las pantallas

Son las mismas en español y en inglés: el idioma sale del perfil o del enlace, no de la dirección.

| Ruta                                                  | Pantalla                             |
| ----------------------------------------------------- | ------------------------------------ |
| `/login`                                              | Entrar                               |
| `/signup`                                             | Crear cuenta                         |
| `/forgot-password`                                    | Recuperar contraseña                 |
| `/reset-password`                                     | Crear contraseña nueva               |
| `/invitations/accept`                                 | Aceptar una invitación               |
| `/demo`                                               | Probar la demo                       |
| `/w/:workspaceId`                                     | Inicio                               |
| `/w/:workspaceId/more`                                | Más: cuenta y secciones, en celular  |
| `/w/:workspaceId/activity`                            | Actividad                            |
| `/w/:workspaceId/creatives`                           | Creativos                            |
| `/w/:workspaceId/briefs`                              | Briefs                               |
| `/w/:workspaceId/search`                              | Resultados de búsqueda               |
| `/w/:workspaceId/projects`                            | Proyectos archivados y eliminados    |
| `/w/:workspaceId/projects/new`                        | Nuevo proyecto                       |
| `/w/:workspaceId/projects/:projectId?view=board`      | Tablero. También `list` y `timeline` |
| `/w/:workspaceId/projects/:projectId/pieces/:pieceId` | Brief o detalle de un creativo       |
| `/w/:workspaceId/projects/:projectId/chat`            | Trazzo IA                            |
| `/w/:workspaceId/settings/profile`                    | Perfil e idioma                      |
| `/w/:workspaceId/settings/workspace`                  | Espacio                              |
| `/w/:workspaceId/settings/members`                    | Miembros                             |
| `/w/:workspaceId/settings/plan`                       | Plan y uso                           |
| `/w/:workspaceId/settings/brand-kits`                 | Kit de marca                         |
| `/r/:shareToken`                                      | Vista del cliente                    |
| `/r/:shareToken/pieces/:pieceId`                      | Revisión del cliente                 |

## Decisiones

### 1. Todo pasa por la API

El navegador podría leer Supabase directamente, pero habría dos lugares con reglas. Con uno solo, el equipo, el cliente y la IA cumplen las mismas. El costo es un paso más por petición.

Hay dos excepciones: los archivos suben y bajan directo de Storage con enlaces temporales, y el navegador escucha Realtime.

### 2. Los permisos se comprueban dos veces

La API revisa el rol antes de actuar. Además, abre cada transacción con la identidad de quien pide, y PostgreSQL aplica permisos por fila. Si una consulta de la API olvida un filtro, la base de datos no devuelve filas ajenas.

La conexión usa un rol que no puede saltarse esos permisos. Solo las tareas en segundo plano y los avisos de Stripe usan un rol de servicio.

### 3. Tiempo real avisa, no transporta datos

El mensaje dice «cambió la pieza X, versión 8». La pantalla la vuelve a pedir a la API. Así el presupuesto no llega a un lector por esa vía, y perder un mensaje no deja datos equivocados. Al reconectar, la pantalla pide todo de nuevo.

Los avisos salen de la base de datos con cada cambio. No hace falta otra clave ni otra petición desde la API.

La sesión vive en cookies que el código de la página no puede leer. Para escuchar, la página pide a `/live` un permiso temporal: el token de acceso, que dura una hora como máximo. Se queda en memoria y no sirve para renovar la sesión; quien lo robara la perdería al vencer.

### 4. La cola vive en PostgreSQL

Se usa `pg-boss`, que guarda las tareas en la misma base de datos. La tarea se crea en la misma transacción que el cambio que la provoca: o pasan las dos cosas o ninguna. Evita sumar Redis, y sobra para este volumen.

Sus tablas viven en el esquema `pgboss` y se crean con las migraciones, porque la conexión de la API no puede cambiar tablas. Al subir `pg-boss` de versión hay que agregar la migración que él mismo genera; si falta, el proceso de tareas no arranca. Una tarea que falla se reintenta 5 veces, cada vez con más espera.

### 5. El enlace del cliente está firmado

La dirección lleva el id del enlace y una firma hecha con una clave del servidor. No se guarda ningún secreto en la base de datos, y el equipo puede copiarlo cuantas veces quiera. En cada petición se revisa que no esté anulado ni vencido. Si la clave se cambia, todos los enlaces dejan de servir y hay que volver a copiarlos.

Para el cliente se consulta primero con su propio rol de base de datos, que decide qué existe para él. Los nombres del equipo y los cambios de estado quedan fuera de su alcance: esa parte la hace el servicio, solo sobre la pieza que ya se le permitió ver.

### 6. Un turno para editar briefs

Una persona edita y las demás leen, con un aviso de quién lo tiene. Editar entre varias a la vez exige mucho más trabajo y no hace falta para equipos pequeños. El turno vence solo a los 60 segundos sin actividad.

### 7. Los créditos son un libro de cuentas

Cada carga, uso o devolución es una fila nueva. El saldo es la suma del periodo, así que siempre coincide con el detalle. Se cobra antes de generar y se devuelve lo que falle.

### 8. Proveedores intercambiables

La IA, los pagos y el correo se usan a través de una interfaz propia. Sirve para cambiar de proveedor y para probar sin gastar.

| Uso                               | Modelo                               | Precio publicado al 21 dic 2026                                                                                                        |
| --------------------------------- | ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| Chat y planes                     | `claude-sonnet-5-6`                  | $2 por millón de tokens de entrada y $10 de salida                                                                                     |
| Reescribir fragmentos de un texto | `claude-haiku-5-5`                   | $0.10 y $0.50, con instrucciones de hasta 100,000 tokens                                                                               |
| Imágenes                          | `gpt-image-2.6-flare`, calidad media | $5 por millón de tokens de texto y $30 de imagen. OpenAI no publica el precio por imagen; otras fuentes calculan entre $0.025 y $0.053 |

Flare es el más barato de los que escriben bien dentro de la imagen. Antes de programar la generación se compara con Nano Banana 3 usando las mismas instrucciones en español, con acentos. OpenAI puede pedir que se verifique la organización; si eso estorba, se usa Nano Banana 3.

### 9. Alojamiento

| Parte                     | Dónde                                                     | Costo base                                                 |
| ------------------------- | --------------------------------------------------------- | ---------------------------------------------------------- |
| Web                       | AWS Amplify, plan Basic                                   | $0. Si se pasa del límite, se pausa hasta el mes siguiente |
| API y tareas              | Railway, plan Hobby, en un solo servicio con dos procesos | $5 al mes, con $5 de uso incluido                          |
| Datos, cuentas y archivos | Supabase                                                  | Falta revisar los límites del plan gratis                  |

La etapa 2 empieza por el backend. Al llegar a sus pantallas se prueba que el chat llegue poco a poco al pasar `/api` por Amplify. Si no, el navegador llama a la API en su propio subdominio. Se usa Next 16.2 o posterior, que es lo que recomienda Amplify.

## Seguridad

| Riesgo                               | Protección                                                                                                                              |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------- |
| Ver datos de otro espacio            | Permisos en la API y por fila en la base de datos                                                                                       |
| Que el cliente vea algo interno      | Un acceso propio, que solo devuelve piezas visibles y comentarios compartidos                                                           |
| Adivinar un enlace de cliente        | Firma larga, límite de intentos y páginas fuera de buscadores                                                                           |
| Enlace reenviado                     | Advertencia al copiar, vencimiento y anulación inmediata                                                                                |
| Robo de sesión                       | Cookies que el código de la página no puede leer, solo por conexión segura. La web pone la sesión al pasar cada petición a la API       |
| Archivos con contenido peligroso     | Lista de tipos permitidos, revisión del tipo real, y se sirven desde otro dominio. Un SVG nunca se inserta como código                  |
| Instrucciones escondidas en un brief | La IA trata el contenido como datos. Solo propone: crear piezas o reemplazar texto necesita un clic de la persona                       |
| Avisos falsos de Stripe              | Se comprueba la firma, se descartan los repetidos y se pregunta a Stripe el estado actual. Solo se aceptan claves de prueba             |
| Gasto de IA descontrolado            | Créditos por espacio y tope diario para toda la app, reservado antes de llamar al proveedor (`AI_DAILY_BUDGET_USD`, $2 si no se indica) |

## Tareas programadas

| Tarea                                                                                                                          | Cuándo                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Borrar las respuestas guardadas de peticiones con `Idempotency-Key` de hace más de un día. **Ya funciona**                     | Cada día                                                                         |
| Borrar proyectos y piezas eliminados hace 30 días. **Ya funciona**                                                             | Cada día                                                                         |
| Ajustar en Stripe el número de personas y terminar las suscripciones de espacios borrados o pagadas dos veces. **Ya funciona** | Cada 10 minutos                                                                  |
| Borrar copias de la demo vencidas y sus visitantes. **Ya funciona**                                                            | Cada hora                                                                        |
| Borrar de Storage lo que ya nadie usa y las subidas que nunca terminaron. **Ya funciona**                                      | Cada hora                                                                        |
| Cargar los créditos del mes a cada espacio Gratis. **Ya funciona**                                                             | Cada día, a los que empiezan periodo                                             |
| Devolver créditos de respuestas y generaciones atoradas. **Ya funciona**                                                       | Cada 10 minutos. Las imágenes se retoman a los 15 minutos y se cierran a la hora |

Las imágenes no pasan por esta cola: la API deja la petición en `ai_requests`, en la misma transacción en que cobra, y el proceso de tareas la toma de ahí cada 2 segundos. Así nunca se cobra algo que nadie va a generar.

Los créditos de Equipo se cargan cuando Stripe confirma el pago del mes.
