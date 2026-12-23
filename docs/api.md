# API

API interna: la usa solo la web de Trazzo. No es pública ni se documenta para terceros.

## Reglas comunes

- Todas las rutas empiezan con `/api/v1` y usan JSON. Los nombres van en inglés.
- La persona se identifica con su sesión de Supabase. El cliente, con el código de su enlace.
- Lo que cuelga de un espacio lleva su id en la ruta solo al crear o listar. En lo demás, el espacio se deduce del recurso.
- Las listas largas se piden por partes con `cursor` y `limit` (máximo 100).
- Para cambiar una pieza o un brief se manda `revision`, la versión que se tenía.
- Crear, cobrar y generar aceptan `Idempotency-Key`. Repetir la petición con la misma clave, durante un día, devuelve el mismo resultado. Si la clave se usa para otra cosa, responde 409 con `request.key_reused`. Invitar no la usa, porque su respuesta lleva el enlace secreto; ahí evita el duplicado que solo haya una invitación pendiente por correo.
- Los importes van en centavos con su moneda. El lector y el cliente no reciben esos campos.

### Errores

```json
{
  "code": "piece.revision_conflict",
  "message": "Piece was changed by someone else",
  "requestId": "…",
  "details": {}
}
```

La web traduce a partir de `code`. `message` es solo para quien desarrolla.

| Estado | Cuándo                                             |
| ------ | -------------------------------------------------- |
| 400    | Los datos no son válidos                           |
| 401    | Falta la sesión o venció                           |
| 402    | No alcanzan los créditos o el plan                 |
| 403    | El rol no permite la acción                        |
| 404    | No existe, o no se tiene acceso                    |
| 409    | Alguien lo cambió antes, o el estado no lo permite |
| 413    | El archivo pasa de 50 MB o el espacio está lleno   |
| 429    | Demasiados intentos                                |

## Límites de uso

Al pasarse, la API responde 429 con `request.rate_limited` y el encabezado `Retry-After`. Cada ruta cuenta aparte.

| Qué                            | Límite                                                       |
| ------------------------------ | ------------------------------------------------------------ |
| Cualquier ruta                 | 300 por minuto por persona, o por dirección si no hay sesión |
| Preguntar a la IA y reescribir | 20 por minuto por persona, cada una                          |
| Generar imágenes               | 10 por minuto por persona                                    |
| Abrir un enlace de cliente     | 60 por minuto por dirección                                  |
| Probar la demo                 | 10 por hora por dirección                                    |

Los intentos de entrar los limita Supabase. La cuenta vive en la memoria de la API, porque hay un solo proceso: si algún día hay varios, hay que compartirla.

## Rutas

P = propietario, E = editor, L = lector, C = cliente con enlace.

### Cuenta y espacios

| Ruta                                        | Hace                                                       | Quién                     | Cubre      |
| ------------------------------------------- | ---------------------------------------------------------- | ------------------------- | ---------- |
| `GET /me`                                   | Perfil y espacios                                          | Sesión                    | CU-3, CU-4 |
| `PATCH /me`                                 | Editar perfil, idioma y zona horaria                       | Sesión                    | CU-3       |
| `GET /me/export`                            | Descargar mis datos, de los espacios donde sigo            | Sesión                    | GE-11      |
| `DELETE /me`                                | Eliminar mi cuenta. Recibe los espacios que acepto borrar  | Sesión                    | GE-11      |
| `POST /workspaces`                          | Crear espacio                                              | Sesión                    | CU-4       |
| `PATCH /workspaces/:id`                     | Cambiar el nombre                                          | P                         | CU-4       |
| `GET /workspaces/:id/members`               | Miembros. Las invitaciones pendientes, solo al propietario | P E L                     | CU-5       |
| `PATCH /workspaces/:id/members/:profileId`  | Cambiar rol                                                | P                         | CU-6       |
| `DELETE /workspaces/:id/members/:profileId` | Quitar persona, o salir si soy yo                          | P. Cualquiera, a sí mismo | CU-6, CU-7 |
| `POST /workspaces/:id/invitations`          | Invitar                                                    | P                         | CU-5       |
| `POST /invitations/:id/resend`              | Crear un enlace nuevo, por otros 7 días                    | P                         | CU-5       |
| `DELETE /invitations/:id`                   | Anular                                                     | P                         | CU-5       |
| `POST /invitations/accept`                  | Aceptar con el token                                       | Sesión                    | CU-5       |

- Los correos están apagados: invitar y reenviar devuelven `token`, y el propietario copia el enlace. Solo se conoce en ese momento; para tener otro hay que reenviar, y el anterior deja de servir.
- Una invitación pendiente ocupa lugar en el plan, aunque haya vencido, hasta que se anula.
- Aceptar dos veces la misma invitación no da error si la persona sigue en el espacio.
- La invitación se compara con el correo de la sesión, así que Supabase debe exigir que se confirme.

| Código                                                    | Estado | Cuándo                                                                  |
| --------------------------------------------------------- | ------ | ----------------------------------------------------------------------- |
| `plan.people_limit`                                       | 402    | El plan no tiene lugar para más personas                                |
| `workspace.last_owner`                                    | 409    | El espacio se quedaría sin propietario                                  |
| `account.only_owner`                                      | 409    | Falta entregar un espacio o aceptar que se borre. `details` dice cuáles |
| `invitation.already_pending`                              | 409    | Ese correo ya tiene una invitación pendiente                            |
| `invitation.wrong_email`, `.expired`, `.revoked`, `.used` | 409    | No se puede aceptar. `details` dice el espacio y a quién pedir otra     |

### Proyectos y piezas

| Ruta                            | Hace                                                  | Quién | Cubre            |
| ------------------------------- | ----------------------------------------------------- | ----- | ---------------- |
| `GET /workspaces/:id/home`      | Proyectos, revisiones pendientes y archivos recientes | P E L | AC-1             |
| `GET /workspaces/:id/projects`  | Lista, con filtro de archivados y eliminados          | P E L | PR-5             |
| `POST /workspaces/:id/projects` | Crear                                                 | P E   | PR-1 a PR-4      |
| `GET /projects/:id`             | Encabezado del proyecto                               | P E L | PR-4             |
| `PATCH /projects/:id`           | Editar                                                | P E   | PR-2, PR-4       |
| `POST /projects/:id/archive`    | Archivar                                              | P E   | PR-5             |
| `POST /projects/:id/restore`    | Recuperar. De eliminado, solo el propietario          | P E   | PR-5             |
| `DELETE /projects/:id`          | Eliminar, con 30 días para deshacer                   | P     | PR-5             |
| `GET /projects/:id/pieces`      | Piezas para tablero, lista y cronograma               | P E L | TA-3, VI-1, VI-2 |
| `POST /projects/:id/pieces`     | Crear una o varias                                    | P E   | TA-1, IA-5       |
| `GET /pieces/:id`               | Detalle                                               | P E L | TA-4             |
| `PATCH /pieces/:id`             | Editar datos y fechas, también desde el brief         | P E   | TA-1, VI-2, BR-2 |
| `POST /pieces/:id/move`         | Cambiar estado o posición                             | P E   | TA-2             |
| `DELETE /pieces/:id`            | Eliminar, con 30 días para deshacer                   | P E   | TA-1             |
| `POST /pieces/:id/restore`      | Recuperar una pieza eliminada                         | P E   | TA-1             |

- Las piezas de un proyecto llegan completas, sin páginas: el tablero las filtra y ordena sin volver a pedirlas.
- `move` recibe `status`, `revision` y `afterId`, la pieza que queda justo arriba. Los cambios de estado permitidos están en [Estados](states.md).
- Cambiar título, fechas, responsable o costo no quita la aprobación. Cambiar el contenido, sí.
- La portada es una ilustración (`key` y `background`) o una foto propia (`fileId`).

| Código                           | Estado | Cuándo                                                  |
| -------------------------------- | ------ | ------------------------------------------------------- |
| `plan.projects_limit`            | 402    | El plan no tiene lugar para más proyectos activos       |
| `project.archived`               | 409    | Está archivado: hay que recuperarlo para cambiarlo      |
| `member.not_found`               | 409    | El responsable no es del espacio                        |
| `piece.revision_conflict`        | 409    | Alguien la cambió antes. `details.piece` trae la actual |
| `piece.invalid_move`             | 409    | Ese cambio de estado no existe                          |
| `piece.empty`                    | 409    | No tiene contenido que revisar                          |
| `piece.client_approval_required` | 409    | Solo el cliente puede aprobarla                         |

### Briefs

| Ruta                                  | Hace                         | Quién | Cubre      |
| ------------------------------------- | ---------------------------- | ----- | ---------- |
| `GET /workspaces/:id/briefs`          | Todos los briefs del espacio | P E L | BR-1       |
| `GET /pieces/:id/document`            | Contenido y quién edita      | P E L | BR-1, BR-5 |
| `PUT /pieces/:id/document`            | Guardar y renovar el turno   | P E   | BR-1       |
| `POST /pieces/:id/document/lock`      | Tomar el turno               | P E   | BR-5       |
| `DELETE /pieces/:id/document/lock`    | Soltar el turno              | P E   | BR-5       |
| `GET /pieces/:id/document/versions`   | Historial                    | P E L | BR-4       |
| `GET /document-versions/:id`          | Leer una versión anterior    | P E L | BR-4       |
| `POST /document-versions/:id/restore` | Recuperar                    | P E   | BR-4       |

- El contenido usa el formato del editor (Tiptap), solo con los bloques que Trazzo sabe mostrar. Cabe hasta 1 MB.
- Guardar toma el turno si está libre y lo renueva por 60 segundos.
- Volver a tomar el turno propio solo lo renueva. Quien escribe lo pide cada 30 segundos mientras no guarda.
- El historial guarda una versión al soltar el turno, al tomarlo si alguien lo dejó a medias, al mandar a revisión y al aprobar. Si el texto no cambió, no agrega otra.

| Código                       | Estado | Cuándo                                                      |
| ---------------------------- | ------ | ----------------------------------------------------------- |
| `document.locked`            | 409    | Otra persona está escribiendo. `details.editing` dice quién |
| `document.revision_conflict` | 409    | Alguien lo cambió antes                                     |
| `piece.delivered`            | 409    | Ya se entregó: hay que reabrir la pieza                     |

### Archivos, creativos y revisión

| Ruta                         | Hace                                                   | Quién    | Cubre      |
| ---------------------------- | ------------------------------------------------------ | -------- | ---------- |
| `POST /workspaces/:id/files` | Pedir enlace para subir                                | P E      | CR-1       |
| `POST /files/:id/complete`   | Confirmar la subida                                    | P E      | CR-1       |
| `GET /files/:id/url`         | Enlace temporal para ver o descargar                   | P E L    | GE-7       |
| `GET /workspaces/:id/assets` | Todos los creativos, por formato                       | P E L    | CR-6       |
| `GET /pieces/:id/assets`     | Variaciones o archivos de una pieza, con sus versiones | P E L    | CR-2, CR-3 |
| `POST /pieces/:id/assets`    | Agregar variación o archivo                            | P E      | CR-2       |
| `POST /assets/:id/versions`  | Agregar versión                                        | P E      | CR-3       |
| `DELETE /assets/:id`         | Quitar variación o archivo                             | P E      | CR-2       |
| `GET /pieces/:id/reviews`    | Decisiones firmadas                                    | P E L    | CR-5       |
| `POST /pieces/:id/reviews`   | Aprobar o pedir cambios                                | P E      | CR-5       |
| `GET /pieces/:id/threads`    | Comentarios                                            | P E L    | BR-3, CR-4 |
| `POST /pieces/:id/threads`   | Comentar                                               | P E L    | BR-3, CR-4 |
| `POST /threads/:id/comments` | Responder                                              | P E L    | BR-3       |
| `PATCH /threads/:id`         | Resolver o reabrir                                     | P E      | BR-3       |
| `PATCH /comments/:id`        | Editar el propio                                       | Su autor | BR-3       |
| `DELETE /comments/:id`       | Eliminar el propio                                     | Su autor | BR-3       |

- Subir tiene tres pasos: pedir el enlace, mandar el archivo a Storage con `PUT` y confirmar. Al confirmar se comprueban el tamaño y los primeros bytes; si no coinciden, se rechaza.
- Una versión nueva reinicia solo la aprobación de esa variación.
- Sin la clave `SUPABASE_SECRET_KEY`, estas rutas responden 503 con `files.unavailable`. Lo demás funciona.

| Código                   | Estado | Cuándo                                      |
| ------------------------ | ------ | ------------------------------------------- |
| `file.too_large`         | 413    | Pasa de 50 MB                               |
| `workspace.storage_full` | 413    | No cabe en los 200 MB del espacio           |
| `file.not_uploaded`      | 409    | Se confirmó antes de subirlo                |
| `file.rejected`          | 400    | El tamaño o el tipo real no es el anunciado |
| `file.not_ready`         | 409    | Se quiso usar antes de confirmarlo          |
| `piece.no_files`         | 409    | La pieza es de texto                        |
| `piece.not_in_review`    | 409    | No está en revisión                         |
| `review.outdated`        | 409    | Hay una versión más nueva que la que se vio |
| `thread.text_changed`    | 409    | El fragmento comentado ya no dice eso       |
| `comment.deleted`        | 409    | El comentario ya se eliminó                 |

Quién recibe aviso, siempre sin contar a quien hizo la acción:

| Aviso        | Le llega a                                                                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| `mention`    | Las personas mencionadas                                                                                         |
| `reply`      | Quienes ya escribieron en esa conversación y el responsable de la pieza                                          |
| `assignment` | La persona a quien se le asigna una pieza                                                                        |
| `review`     | Al mandar a revisión, el responsable del proyecto. Con cada decisión, el responsable de la pieza y quien la creó |

### Cliente

| Ruta                                | Hace                                                                 | Quién | Cubre            |
| ----------------------------------- | -------------------------------------------------------------------- | ----- | ---------------- |
| `GET /projects/:id/share-link`      | Enlace vigente                                                       | P E   | CL-1             |
| `PUT /projects/:id/share-link`      | Crear, o cambiar vencimiento e idioma                                | P E   | CL-1, CL-2, CL-5 |
| `DELETE /projects/:id/share-link`   | Anular                                                               | P E   | CL-2             |
| `GET /shared/project`               | Proyecto con piezas visibles, y con qué nombre firma                 | C     | CL-1, CL-4       |
| `GET /shared/pieces/:id`            | Una pieza visible, con su texto o archivos, comentarios y decisiones | C     | CL-4             |
| `GET /shared/files/:id/url`         | Enlace temporal de un archivo visible                                | C     | GE-7             |
| `POST /shared/identity`             | Dar nombre y correo                                                  | C     | CL-3             |
| `POST /shared/pieces/:id/threads`   | Comentar                                                             | C     | CL-4             |
| `POST /shared/threads/:id/comments` | Responder                                                            | C     | CL-4             |
| `POST /shared/pieces/:id/reviews`   | Aprobar o pedir cambios                                              | C     | CL-4             |

- Cada petición lleva el código del enlace: `Authorization: Share {token}`. Es el mismo de la dirección `/r/{token}`.
- El nombre del cliente se recuerda 90 días en una cookie firmada, una por enlace. Así puede tener abiertos dos proyectos sin mezclarlos.
- Comentar, responder y decidir devuelven la pieza actualizada. Al pedir cambios la pieza vuelve a Borrador, y la respuesta llega vacía.

| Código                    | Estado | Cuándo                                                 |
| ------------------------- | ------ | ------------------------------------------------------ |
| `share.unavailable`       | 404    | El enlace está mal, venció o se anuló. No se dice cuál |
| `share.identity_required` | 403    | Falta dar nombre y correo                              |

### Actividad, avisos y búsqueda

| Ruta                            | Hace                   | Quién  | Cubre |
| ------------------------------- | ---------------------- | ------ | ----- |
| `GET /workspaces/:id/activity`  | Actividad, con filtros | P E L  | AC-2  |
| `GET /me/notifications`         | Mis avisos             | Sesión | AC-3  |
| `POST /me/notifications/read`   | Marcar leídos          | Sesión | AC-3  |
| `GET /workspaces/:id/search?q=` | Buscar                 | P E L  | AC-5  |

- La actividad se filtra con `projectId`, con `profileId` o con `actor=client`, para ver todo lo que hicieron los clientes. La pantalla la agrupa por día en la zona horaria de la persona.
- Los avisos traen también cuántos faltan por leer. `read` recibe `ids`, o nada para marcarlos todos.
- La búsqueda pide al menos 2 letras. No distingue mayúsculas, pero sí acentos. Trae hasta 10 resultados de cada tipo.

### Trazzo IA y kit de marca

| Ruta                               | Hace                                                                 | Quién    | Cubre            |
| ---------------------------------- | -------------------------------------------------------------------- | -------- | ---------------- |
| `GET /projects/:id/conversations`  | Mis conversaciones                                                   | P E      | IA-1             |
| `POST /projects/:id/conversations` | Nueva conversación                                                   | P E      | IA-1             |
| `GET /conversations/:id/messages`  | Mensajes                                                             | Su autor | IA-1             |
| `POST /conversations/:id/messages` | Preguntar o retomar. Responde poco a poco                            | Su autor | IA-1, IA-2, IA-6 |
| `POST /messages/:id/stop`          | Detener                                                              | Su autor | IA-2             |
| `POST /pieces/:id/rewrite`         | Proponer otro texto para un fragmento                                | P E      | IA-3             |
| `POST /projects/:id/images`        | Generar 1, 2, 4 u 8 imágenes. Responde 202 y siguen en segundo plano | P E      | IA-4, MA-2       |
| `GET /ai-requests/:id`             | Estado de unas imágenes y las que están listas                       | Su autor | IA-4             |
| `GET /workspaces/:id/brand-kits`   | Kits de marca                                                        | P E L    | MA-1             |
| `POST /workspaces/:id/brand-kits`  | Crear kit                                                            | P E      | MA-1             |
| `PATCH /brand-kits/:id`            | Editar kit                                                           | P E      | MA-1             |
| `DELETE /brand-kits/:id`           | Eliminar kit. Sus proyectos se quedan sin kit                        | P E      | MA-1             |

- Una pregunta es `{ text, locale? }` y retomar es `{ resume: true }`. Se retoma la última respuesta si se detuvo, se cortó o falló.
- La respuesta llega como `text/event-stream`. Cada línea `data:` es un JSON: `start` con la pregunta y la respuesta vacía, varios `text`, y `end` con la respuesta completa y los créditos usados. Si algo falla antes de empezar, es un error normal; si falla después, `end` trae `error`.
- Si la persona cierra la página, la respuesta se termina y se guarda.
- `sources` dice qué textos leyó. `proposal` trae piezas propuestas: se agregan con `POST /projects/:id/pieces` y `aiMessageId`, y quedan marcadas como hechas con IA.
- Una respuesta aparta 10 créditos y cobra de 1 a 10, según lo que costó. Reescribir cuesta 1. Lo que falla no se cobra.
- Cada imagen cuesta 12 créditos. La web calcula el costo antes de pedirlas con `IMAGE_CREDITS` y el saldo, sin otra ruta. Las que fallan se devuelven, y el estado queda en `partial` o `failed`.
- Las imágenes son archivos del proyecto: se agregan a una pieza con `POST /pieces/:id/assets`.
- El kit es el del proyecto, salvo que se mande `brandKitId`; con `null` no usa ninguno.

| Código                 | Estado          | Cuándo                                                                               |
| ---------------------- | --------------- | ------------------------------------------------------------------------------------ |
| `credits.not_enough`   | 402             | No alcanzan. `details` trae cuántos faltan y cuándo se renuevan                      |
| `ai.daily_limit`       | 429             | Se llegó al tope diario de toda la app. La web muestra un ejemplo ya hecho y lo dice |
| `ai.unavailable`       | 503             | Falta la clave del proveedor. La web también muestra el ejemplo                      |
| `ai.busy`              | 409             | Todavía responde la pregunta anterior                                                |
| `ai.nothing_to_resume` | 409             | La última respuesta está completa                                                    |
| `ai.failed`            | 502, o en `end` | El proveedor falló                                                                   |
| `ai.refused`           | En `end`        | El proveedor no quiso responder eso                                                  |

- El kit de un proyecto se elige con `brandKitId` al crearlo o editarlo.
- El logo es una imagen subida sin `projectId`. Al cambiarlo por otro, el anterior se borra.
- Dos kits del mismo espacio no pueden llamarse igual: responde 409 con `brand_kit.name_taken`.

### Plan y demo

| Ruta                                  | Hace                                  | Quién             | Cubre       |
| ------------------------------------- | ------------------------------------- | ----------------- | ----------- |
| `GET /workspaces/:id/usage`           | Saldo de créditos y límites del plan  | P E               | PA-2        |
| `GET /workspaces/:id/usage/entries`   | En qué se usaron los créditos del mes | P                 | PA-2        |
| `GET /workspaces/:id/plan`            | Plan y próximo cobro                  | P                 | PA-1        |
| `POST /workspaces/:id/plan/checkout`  | Pasar a Equipo                        | P                 | PA-1        |
| `POST /workspaces/:id/plan/downgrade` | Pasar a Gratis al final del mes       | P                 | PA-1        |
| `POST /workspaces/:id/plan/resume`    | Quedarse en Equipo                    | P                 | PA-1        |
| `POST /workspaces/:id/plan/portal`    | Abrir tarjeta y recibos en Stripe     | P                 | PA-1        |
| `POST /demo`                          | Crear copia de la demo                | Sesión anónima    | DE-1 a DE-4 |
| `POST /webhooks/stripe`               | Recibir avisos de Stripe              | Firma de Stripe   | PA-1        |
| `POST /webhooks/auth-email`           | Enviar correos de cuenta              | Firma de Supabase | AC-4        |

- `checkout` y `portal` responden `{ url }`: la web manda a la persona a esa página de Stripe. Al pagar, vuelve a `/w/:id/settings/plan?checkout=done`, y la web pregunta el plan hasta que cambie.
- El plan solo cambia con lo que dice Stripe. Con cada aviso, la API le pregunta cómo está la suscripción, así que no importa si llegan repetidos o en desorden.
- `renewsOn` es el próximo cobro o, si `ending` es verdadero, el último día en Equipo.
- Se cobra por miembro, sin contar invitaciones pendientes. Cuando alguien entra o sale, el cobro se ajusta en unos 10 minutos y la diferencia se suma al siguiente pago.
- Al volver a Gratis se anulan las invitaciones pendientes. Los editores conservan su rol, pero solo leen hasta que el espacio vuelva a Equipo. Los propietarios siguen pudiendo cambiar todo.
- `POST /demo` recibe `{ locale }` y pide una sesión anónima de Supabase. Responde el espacio, el proyecto con más cosas, el enlace de su cliente y cuándo vence. Repetirlo abre la misma copia.
- La demo está en Equipo, con 60 créditos y 20 MB. No deja crear más espacios.
- `demoExpiresAt`, en cada espacio de `GET /me`, dice si es una demo y hasta cuándo dura.

| Código                  | Estado | Cuándo                                            |
| ----------------------- | ------ | ------------------------------------------------- |
| `demo.only_visitors`    | 403    | Ya tiene una cuenta                               |
| `demo.limited`          | 403    | La demo no permite eso                            |
| `plan.read_only`        | 402    | Un editor quiso cambiar algo en un espacio Gratis |
| `plan.already_team`     | 409    | Quiso pagar y ya está en Equipo                   |
| `plan.already_free`     | 409    | Quiso bajar o quedarse, y ya está en Gratis       |
| `plan.no_receipts`      | 409    | Nunca ha pagado                                   |
| `billing.unavailable`   | 503    | Faltan las claves de Stripe                       |
| `webhook.bad_signature` | 400    | El aviso no lo firmó Stripe                       |

## Avisos en vivo

| Canal          | Quién escucha        | Mensajes                                              |
| -------------- | -------------------- | ----------------------------------------------------- |
| `project:{id}` | Miembros del espacio | `piece.changed`, `document.changed`, `thread.changed` |
| `profile:{id}` | Esa persona          | `notification.created`, `ai_request.changed`          |

Los manda la base de datos con cada cambio, así ninguno se queda sin aviso. Cada mensaje lleva solo el id y la versión. Al quitar a alguien del espacio ya no puede volver a conectarse al canal; lo que tenga abierto sigue recibiendo ids hasta que se reconecte, pero la API ya no le responde. El cliente con enlace no usa tiempo real: su pantalla se actualiza al volver a ella.
