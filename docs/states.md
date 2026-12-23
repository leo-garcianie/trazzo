# Estados

## Pieza

```mermaid
stateDiagram-v2
  state "Borrador" as draft
  state "En revisión" as review
  state "Aprobado" as approved
  state "Entregado" as delivered

  [*] --> draft
  draft --> review: mandar a revisión
  review --> approved: aprobar
  review --> draft: pedir cambios o retirar
  approved --> delivered: marcar como entregado
  approved --> draft: editar o subir otra versión
  delivered --> draft: reabrir
```

| Cambio              | Quién                        | Condición                                                              |
| ------------------- | ---------------------------- | ---------------------------------------------------------------------- |
| Mandar a revisión   | Propietario, editor          | Tiene contenido: texto o al menos un archivo listo                     |
| Aprobar             | Propietario, editor, cliente | Si el proyecto requiere al cliente, solo su aprobación cierra la pieza |
| Pedir cambios       | Propietario, editor, cliente | Con un comentario                                                      |
| Retirar de revisión | Propietario, editor          | Ninguna                                                                |
| Entregar            | Propietario, editor          | Siempre a mano                                                         |
| Editar una aprobada | Propietario, editor          | La app avisa que se pierde la aprobación                               |
| Reabrir             | Propietario, editor          | Ninguna                                                                |

Arrastrar una tarjeta a Aprobado equivale a aprobarla: queda firmada por quien la movió, y aprueba todas sus variaciones pendientes. Si el proyecto requiere la aprobación del cliente, la columna no la acepta y explica por qué.

## Variación o archivo

```mermaid
stateDiagram-v2
  state "Pendiente" as pending
  state "Aprobada" as approved
  state "Con cambios pedidos" as changes

  [*] --> pending
  pending --> approved: aprobar
  pending --> changes: pedir cambios
  approved --> pending: subir otra versión
  changes --> pending: subir otra versión
```

La pieza espera a que todas tengan respuesta:

- Si todas están aprobadas, pasa a Aprobado.
- Si alguna pide cambios, vuelve a Borrador. Las aprobadas se conservan y no se revisan otra vez.

Así, pedir un cambio no le quita de la vista al cliente las demás variaciones a media revisión.

## Proyecto

```mermaid
stateDiagram-v2
  state "Activo" as active
  state "Archivado" as archived
  state "Eliminado" as deleted

  [*] --> active
  active --> archived: archivar
  archived --> active: recuperar
  active --> deleted: eliminar
  archived --> deleted: eliminar
  deleted --> active: deshacer, hasta 30 días
  deleted --> [*]: pasan 30 días
```

Un proyecto archivado se puede leer, pero no cambiar, y no cuenta para el límite del plan. En los eliminados, el enlace del cliente deja de abrir.

## Generación con IA

```mermaid
stateDiagram-v2
  state "En espera" as queued
  state "Generando" as running
  state "Lista" as done
  state "Lista en parte" as partial
  state "Falló" as failed

  [*] --> queued: se cobran los créditos
  queued --> running
  running --> done
  running --> partial: se devuelve lo que falló
  running --> failed: se devuelve todo
  done --> [*]
  partial --> [*]
  failed --> [*]
```

## Plan

```mermaid
stateDiagram-v2
  state "Gratis" as free
  state "Equipo" as team
  state "Equipo, con baja programada" as ending
  state "Equipo, con pago pendiente" as due

  [*] --> free
  free --> team: Stripe confirma el pago
  team --> ending: cambiar a Gratis
  ending --> team: arrepentirse
  ending --> free: termina el mes pagado
  team --> due: falla un cobro
  due --> team: se logra cobrar
  due --> free: Stripe agota los intentos
```

Mientras el pago está pendiente, el espacio sigue funcionando.
