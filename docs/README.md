# Documentación de Trazzo

Trazzo ayuda a freelancers y equipos de hasta unas 10 personas a llevar proyectos creativos. El recorrido es corto: creo un proyecto, la IA me ayuda, el cliente comenta y aprueba, y lo entrego.

Es un proyecto de portafolio. Funciona de verdad, pero los pagos usan el modo de prueba de Stripe.

## Documentos

| Documento                                                       | Qué responde                                                |
| --------------------------------------------------------------- | ----------------------------------------------------------- |
| [Requerimientos funcionales](functional-requirements.md)        | Qué puede hacer cada persona y cuándo está terminado        |
| [Requerimientos no funcionales](non-functional-requirements.md) | Qué tan rápido, seguro y accesible debe ser                 |
| [Arquitectura](architecture.md)                                 | Qué partes tiene el sistema y por qué                       |
| [Modelo de datos](data-model.md)                                | Diagramas entidad-relación, reglas y permisos por tabla     |
| [Migraciones SQL](../supabase/migrations)                       | Tablas, reglas y permisos por fila, tal como se aplican     |
| [Diagramas de secuencia](sequence-diagrams.md)                  | Qué pasa, paso a paso, en los 13 flujos principales         |
| [Estados](states.md)                                            | Por qué etapas pasa una pieza, un proyecto o una generación |
| [API](api.md)                                                   | Rutas, permisos y errores                                   |
| [Plan de construcción](build-plan.md)                           | En qué orden se hace y cómo se cubre cada requerimiento     |
| [Guía de desarrollo](engineering-guidelines.md)                 | Cómo se escribe, se prueba y se revisa el código            |

Los diagramas están en Mermaid. GitHub los dibuja al abrir cada archivo; en VS Code hace falta una extensión de Mermaid.

## Qué incluye

Cuenta, espacios y roles; proyectos con tablero, lista y cronograma; briefs; creativos con versiones y aprobación; enlace del cliente sin cuenta; inicio, actividad y avisos; Trazzo IA y kit de marca; planes Gratis y Equipo; demo pública.

**Queda fuera:** campañas y publicación en redes, emails a contactos, resultados, flujos automáticos, API pública, Google Drive, compra de créditos y facturas propias.

## Idioma del proyecto

- **En inglés:** tablas, columnas, tipos, rutas, módulos, variables, códigos de error y nombres de archivo.
- **En español:** la explicación de estos documentos.
- **En los dos:** los textos que ve la persona en la app.

## Glosario

| En la app           | En el código   | Qué es                                                            |
| ------------------- | -------------- | ----------------------------------------------------------------- |
| Espacio             | `workspace`    | El lugar de un equipo o freelancer. Tiene plan, moneda y miembros |
| Proyecto            | `project`      | Un trabajo para un cliente o una meta                             |
| Pieza               | `piece`        | Cualquier entregable: texto, brief, creativo o archivos           |
| Variación o archivo | `asset`        | Cada parte de una pieza que se aprueba por separado               |
| Brief o texto       | `document`     | El contenido escrito de una pieza                                 |
| Enlace del cliente  | `share_link`   | Da acceso a un solo proyecto, sin cuenta                          |
| Cliente             | `client`       | Quien entró por el enlace y escribió su nombre                    |
| Aviso               | `notification` | Algo que alguien debe saber                                       |

## Decisiones confirmadas

Confirmadas el 21 dic 2026. No estaban en los requerimientos originales.

| Tema                                        | Decisión                                                                                 |
| ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Eliminar la cuenta siendo único propietario | Primero se cede el espacio a otra persona o se confirma que se borra con todo            |
| IA para textos                              | Claude Sonnet 5.6 para el chat y los planes, Claude Haiku 5.5 para reescribir fragmentos |
| IA para imágenes                            | GPT Image 2.6 Flare en calidad media. Reserva: Nano Banana 3                             |
| Alojamiento                                 | Web en AWS Amplify, API y tareas en Railway, datos en Supabase                           |

Los motivos y lo que falta probar están en [Arquitectura](architecture.md#8-proveedores-intercambiables).
