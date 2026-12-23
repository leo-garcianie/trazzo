# Requerimientos funcionales

Cada requerimiento tiene una clave para citarlo y una prueba que dice cuándo está terminado.

## Quién usa Trazzo

```mermaid
flowchart LR
  P([Propietario])
  E([Editor])
  L([Lector])
  C([Cliente con enlace])
  V([Visitante de la demo])

  subgraph Trazzo
    ver[Ver proyectos y comentar]
    crear[Crear proyectos, piezas y briefs]
    subir[Subir archivos y versiones]
    rev[Aprobar o pedir cambios]
    ia[Usar Trazzo IA]
    link[Compartir con el cliente]
    adm[Miembros, plan y eliminar proyectos]
    demo[Probar la demo]
  end

  P -->|además| adm
  P -.->|puede todo lo del| E
  E --> crear & subir & ia & link & rev
  E -.->|puede todo lo del| L
  L --> ver
  C --> rev & ver
  V --> demo
```

El rol se asigna por espacio. El enlace del cliente abre un solo proyecto. Quien prueba la demo es propietario de su propia copia.

## Permisos

| Acción                                    | Propietario           | Editor                | Lector                | Cliente con enlace |
| ----------------------------------------- | --------------------- | --------------------- | --------------------- | ------------------ |
| Ver proyectos                             | Todos los del espacio | Todos los del espacio | Todos los del espacio | Solo el compartido |
| Crear y editar proyectos, piezas y briefs | Sí                    | Sí                    | No                    | No                 |
| Subir archivos                            | Sí                    | Sí                    | No                    | No                 |
| Comentar                                  | Sí                    | Sí                    | Sí                    | Sí                 |
| Aprobar o pedir cambios                   | Sí                    | Sí                    | No                    | Sí                 |
| Ver presupuesto y costos                  | Sí                    | Sí                    | No                    | No                 |
| Usar Trazzo IA                            | Sí                    | Sí                    | No                    | No                 |
| Crear o anular el enlace del cliente      | Sí                    | Sí                    | No                    | No                 |
| Archivar proyectos                        | Sí                    | Sí                    | No                    | No                 |
| Eliminar proyectos                        | Sí                    | No                    | No                    | No                 |
| Invitar, cambiar roles y quitar personas  | Sí                    | No                    | No                    | No                 |
| Ver y cambiar el plan                     | Sí                    | No                    | No                    | No                 |

- El cliente ve solo las piezas en revisión, aprobadas o entregadas. Los borradores y los comentarios internos nunca le aparecen.
- Un espacio siempre conserva al menos un propietario.
- Basta una aprobación, del equipo o del cliente, para que una pieza pase a Aprobado. Si el proyecto activa «Requiere aprobación del cliente», solo la del cliente la cierra.
- Un creativo con varias variaciones espera a que todas tengan respuesta. Si todas se aprueban, pasa a Aprobado; si alguna pide cambios, vuelve a Borrador y las aprobadas se conservan.
- Trazzo IA nunca aprueba, entrega ni borra por su cuenta.

## Cuenta y espacios

| Clave | La persona puede                                   | Está terminado cuando                                                      |
| ----- | -------------------------------------------------- | -------------------------------------------------------------------------- |
| CU-1  | Crear cuenta con Google o con correo y contraseña  | Con correo, debe confirmarlo antes de entrar                               |
| CU-2  | Entrar, cerrar sesión y recuperar su contraseña    | El enlace de recuperación sirve una sola vez                               |
| CU-3  | Editar nombre, puesto, foto, idioma y zona horaria | El cambio se ve en toda la app sin volver a entrar                         |
| CU-4  | Tener varios espacios y cambiar entre ellos        | Al cambiar, no queda a la vista nada del espacio anterior                  |
| CU-5  | Invitar a un correo con un rol, copiando el enlace | Solo sirve para ese correo, vence a los 7 días y se puede renovar o anular |
| CU-6  | Cambiar el rol de alguien o quitarlo del espacio   | Pierde el acceso de inmediato y su trabajo se conserva                     |
| CU-7  | Salir de un espacio                                | Su trabajo se conserva. El único propietario primero entrega el espacio    |

## Proyectos

| Clave | La persona puede                                                                    | Está terminado cuando                                          |
| ----- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| PR-1  | Crear un proyecto con nombre y plantilla: Identidad, Lanzamiento, Redes o En blanco | La plantilla crea sus piezas iniciales en Borrador             |
| PR-2  | Elegir una de las 24 portadas y uno de los 4 fondos, o subir una foto               | La portada también es el icono en la barra lateral             |
| PR-3  | Crear sin elegir portada                                                            | Trazzo asigna una según la plantilla                           |
| PR-4  | Definir fecha de entrega, presupuesto y responsable                                 | El encabezado muestra días restantes y presupuesto asignado    |
| PR-5  | Archivar, recuperar y eliminar                                                      | Eliminar pide confirmación y se puede deshacer durante 30 días |

## Tablero, lista y cronograma

| Clave | La persona puede                                             | Está terminado cuando                              |
| ----- | ------------------------------------------------------------ | -------------------------------------------------- |
| TA-1  | Crear una pieza con tipo, título, responsable, fecha y costo | Aparece en Borrador sin recargar la página         |
| TA-2  | Mover una pieza entre estados arrastrando o desde un menú    | También funciona con teclado y en celular          |
| TA-3  | Buscar y filtrar por tipo y responsable                      | El filtro se conserva al volver al tablero         |
| TA-4  | Ver los cambios de otras personas al momento                 | Un movimiento ajeno aparece en menos de 3 segundos |
| VI-1  | Ver las piezas como lista y ordenarlas                       | Muestra las mismas piezas y filtros que el tablero |
| VI-2  | Ver las piezas en un cronograma y mover fechas               | El cambio se refleja en el tablero y en el brief   |

Los estados y sus cambios permitidos están en [Estados](states.md).

## Briefs

| Clave | La persona puede                                                          | Está terminado cuando                                        |
| ----- | ------------------------------------------------------------------------- | ------------------------------------------------------------ |
| BR-1  | Escribir un brief con títulos, listas, tareas, enlaces, tablas e imágenes | Se guarda solo e indica cuándo fue el último guardado        |
| BR-2  | Llenar datos fijos: responsable, estado, proyecto, fecha y presupuesto    | Coinciden siempre con los de la pieza en el tablero          |
| BR-3  | Comentar sobre un fragmento, responder y resolver                         | El comentario sigue en su lugar si cambia el texto alrededor |
| BR-4  | Ver versiones anteriores y recuperar una                                  | Recuperar crea una versión nueva, no borra las demás         |
| BR-5  | Saber que otra persona está editando                                      | La segunda persona ve un aviso y no puede pisar los cambios  |

## Creativos y archivos

| Clave | La persona puede                                          | Está terminado cuando                                                   |
| ----- | --------------------------------------------------------- | ----------------------------------------------------------------------- |
| CR-1  | Subir una o varias imágenes, videos o documentos          | Se ve el avance, y un archivo fallido se reintenta sin perder los demás |
| CR-2  | Agrupar variaciones en un mismo creativo                  | Cada variación se aprueba por separado                                  |
| CR-3  | Subir una versión nueva de un archivo                     | La anterior queda disponible y la aprobación se reinicia                |
| CR-4  | Comentar sobre un punto de la imagen                      | El punto queda en el mismo lugar en cualquier tamaño de pantalla        |
| CR-5  | Aprobar o pedir cambios                                   | Pedir cambios exige un comentario                                       |
| CR-6  | Ver todos los creativos del espacio y filtrar por formato | Solo aparecen los de proyectos a los que tiene acceso                   |

## Enlace del cliente

| Clave | La persona puede                                              | Está terminado cuando                                   |
| ----- | ------------------------------------------------------------- | ------------------------------------------------------- |
| CL-1  | Crear un enlace por proyecto y copiarlo                       | El enlace no se puede adivinar ni aparece en buscadores |
| CL-2  | Ponerle fecha de vencimiento o anularlo                       | Un enlace anulado deja de abrir de inmediato            |
| CL-3  | Como cliente, dar nombre y correo antes de comentar o aprobar | Cada acción queda firmada con ese nombre y la fecha     |
| CL-4  | Como cliente, ver, comentar, aprobar o pedir cambios          | Funciona bien en celular, sin instalar nada             |
| CL-5  | Como cliente, elegir español o inglés                         | El equipo fija el idioma inicial del enlace             |

El nombre del cliente es el que él mismo escribe. Quien reenvíe el enlace da acceso a otra persona, y la app lo advierte al copiarlo.

## Inicio, actividad y avisos

| Clave | La persona puede                                                                         | Está terminado cuando                                  |
| ----- | ---------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| AC-1  | Ver en Inicio sus proyectos, lo que espera su revisión y los archivos recientes          | Un espacio nuevo muestra cómo crear el primer proyecto |
| AC-2  | Ver la actividad del espacio por día y filtrarla                                         | Incluye las acciones del cliente                       |
| AC-3  | Recibir avisos en la app por menciones, asignaciones, revisiones y respuestas            | Nadie recibe avisos de sus propias acciones            |
| AC-4† | Recibir por correo solo invitaciones y enlaces de cuenta (confirmar correo y contraseña) | El correo llega en el idioma de cada persona           |
| AC-5  | Buscar proyectos, piezas, briefs y archivos                                              | Los resultados respetan los permisos                   |

† Apagado mientras Trazzo no tenga dominio. Hasta entonces, la invitación se comparte copiando su enlace, se entra con Google y el registro con correo queda oculto.

## Trazzo IA y kit de marca

| Clave | La persona puede                                                    | Está terminado cuando                                               |
| ----- | ------------------------------------------------------------------- | ------------------------------------------------------------------- |
| IA-1  | Conversar con Trazzo IA sobre un proyecto                           | Usa solo lo que esa persona puede ver y muestra qué leyó            |
| IA-2  | Detener una respuesta y retomarla                                   | Lo ya escrito se conserva                                           |
| IA-3  | Reescribir un fragmento de un brief en varios tonos                 | Nada cambia hasta que la persona elige Insertar o Reemplazar        |
| IA-4  | Generar imágenes con instrucciones, formato y número de variaciones | El costo se ve antes de generar, y lo fallido no se cobra           |
| IA-5  | Convertir un plan del chat en piezas del tablero                    | Se crean en Borrador, marcadas como hechas con IA                   |
| IA-6  | Elegir el idioma en que escribe                                     | Por defecto usa el del proyecto                                     |
| MA-1  | Guardar un logo, colores y tono de voz en un kit                    | Un espacio puede tener varios, uno por cliente                      |
| MA-2  | Usar el kit al generar con IA                                       | Los creativos usan los colores del kit y los textos, su tono de voz |

La IA es real, con un tope diario de gasto para toda la app. Al llegar al tope, muestra ejemplos ya hechos y lo dice.

## Plan y uso

| Clave | La persona puede                                     | Está terminado cuando                                              |
| ----- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| PA-1  | Cambiar entre Gratis y Equipo                        | Al pasar a Gratis, Equipo sigue activo hasta el fin del mes pagado |
| PA-2  | Ver cuántos créditos de IA quedan y en qué se usaron | La suma del detalle coincide siempre con el saldo                  |

|                       | Gratis | Equipo                  |
| --------------------- | ------ | ----------------------- |
| Precio                | $0     | $99 por persona, al mes |
| Personas              | 1      | Hasta 10                |
| Proyectos activos     | 3      | Sin límite              |
| Créditos de IA al mes | 100    | 2,500                   |
| Enlace para clientes  | Sí     | Sí                      |

En Equipo se cobra por cada miembro, también los lectores.

Al volver a Gratis no se borra nada. Si el espacio pasa de 1 persona, los demás miembros quedan solo con lectura. Si pasa de 3 proyectos activos, no se pueden crear ni recuperar proyectos hasta volver al límite.

Los créditos no se compran aparte. La tarjeta y los recibos se ven en Stripe, en modo de prueba, y la pantalla indica qué tarjeta de prueba usar.

## Demo pública

| Clave | La persona puede                             | Está terminado cuando                                          |
| ----- | -------------------------------------------- | -------------------------------------------------------------- |
| DE-1  | Entrar con «Probar la demo», sin registrarse | Llega a un espacio con proyectos llenos en menos de 5 segundos |
| DE-2  | Cambiar lo que quiera en la demo             | Cada visita tiene su propia copia, que se borra a las 24 horas |
| DE-3  | Abrir la vista del cliente desde la demo     | Se ve el proceso de los dos lados: equipo y cliente            |
| DE-4  | Usar la IA en la demo                        | Tiene un límite por visita, además del tope diario             |
