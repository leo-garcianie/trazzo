# Plan de construcción

Son 10 etapas y un solo lanzamiento al final. Cada etapa termina con algo que se puede probar por dentro.

```mermaid
flowchart LR
  e1[1. Diseño] --> e2[2. Base]
  e2 --> e3[3. Proyectos y tablero]
  e3 --> e4[4. Archivos y creativos]
  e3 --> e5[5. Briefs]
  e4 --> e6[6. Enlace del cliente]
  e5 --> e6
  e6 --> e7[7. Actividad y avisos]
  e7 --> e8[8. Trazzo IA y kit]
  e8 --> e9[9. Plan y uso]
  e9 --> e10[10. Lanzamiento]
```

| Etapa                   | Incluye                                                            | Requerimientos                                                  | Se prueba así                                            |
| ----------------------- | ------------------------------------------------------------------ | --------------------------------------------------------------- | -------------------------------------------------------- |
| 1. Diseño completo      | Estados que faltan, modelo de datos, permisos y esta documentación |                                                                 | Boceto y documentos aprobados                            |
| 2. Base                 | Cuenta, espacios, invitaciones, roles, idiomas, historial y cola   | CU-1 a CU-7, AC-4, GE-1, GE-2, GE-6, GE-10, GE-14, GE-16, GE-17 | Dos personas con roles distintos entran al mismo espacio |
| 3. Proyectos y tablero  | Plantillas, portadas, piezas, estados, lista y cronograma          | PR-1 a PR-5, TA-1 a TA-4, VI-1, VI-2, GE-9, GE-12, GE-13        | Una pieza movida en un navegador se mueve en otro        |
| 4. Archivos y creativos | Subir, versiones, comentarios y aprobación                         | CR-1 a CR-6, GE-7, GE-8                                         | Subir una versión nueva reinicia la aprobación           |
| 5. Briefs               | Editor, comentarios y versiones                                    | BR-1 a BR-5                                                     | Dos personas abren el mismo brief                        |
| 6. Enlace del cliente   | Ver, comentar y aprobar sin cuenta                                 | CL-1 a CL-5                                                     | Alguien de confianza aprueba desde su celular            |
| 7. Actividad y avisos   | Inicio completo, avisos en la app y búsqueda                       | AC-1, AC-2, AC-3, AC-5                                          | Una mención llega solo a quien corresponde               |
| 8. Trazzo IA y kit      | Chat, reescritura, imágenes y límite mensual                       | IA-1 a IA-6, MA-1, MA-2, PA-2, GE-15                            | Una generación fallida devuelve los créditos             |
| 9. Plan y uso           | Gratis y Equipo con Stripe en modo de prueba                       | PA-1                                                            | Subir y bajar de plan con la tarjeta de prueba           |
| 10. Lanzamiento         | Demo pública, datos personales y revisión completa                 | DE-1 a DE-4, GE-11                                              | Recorrido entero, en español e inglés, a 360 px          |

GE-3, GE-4 y GE-5 se cumplen en cada etapa que agrega pantallas. La etapa 10 los revisa todos juntos.

Conviene que alguien de confianza haga de cliente al terminar la etapa 6. Es el momento más barato para descubrir que algo debe cambiar.

## Pruebas

| Tipo        | Qué cubre                                                         |
| ----------- | ----------------------------------------------------------------- |
| Reglas      | Cambios de estado, límites del plan, créditos y aprobaciones      |
| Permisos    | Cada rol y el cliente contra cada tabla y cada ruta               |
| Integración | API con una base de datos real; IA, Stripe y correo simulados     |
| Recorrido   | Crear proyecto, subir, compartir, aprobar como cliente y entregar |
