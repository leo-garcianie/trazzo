# Requerimientos no funcionales

Aplican a todos los módulos. Los números son una propuesta inicial. Los marcados con * son nuevos: no estaban en la lista original y salen de la arquitectura.

| Clave  | Tema                    | Regla                                                                                                         | Cómo se comprueba                                                   |
| ------ | ----------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| GE-1   | Idiomas                 | Español por defecto e inglés. Textos, fechas, números y correos se traducen; el contenido del usuario no      | Prueba que falla si a un idioma le falta un texto                   |
| GE-2   | Agregar idiomas         | Sumar un idioma es traducir un archivo de textos, sin tocar pantallas                                         | Ningún texto visible escrito dentro de una pantalla                 |
| GE-3   | Apariencia              | Solo modo claro, con la identidad del boceto                                                                  | Comparación visual con el boceto                                    |
| GE-4   | Celular                 | Todo se puede hacer desde 360 px de ancho, en el navegador                                                    | Recorrido principal probado a 360 px                                |
| GE-5   | Accesibilidad           | WCAG 2.2 nivel AA: contraste, teclado y lectores de pantalla                                                  | Revisión automática en cada pantalla y recorrido manual con teclado |
| GE-6   | Permisos                | Se comprueban en el servidor y en la base de datos, no solo en la pantalla                                    | Pruebas por rol en la API y directamente en la base de datos        |
| GE-7   | Archivos                | Privados, con enlaces temporales. Máximo 50 MB por archivo                                                    | Un enlace vencido no abre; un archivo mayor se rechaza              |
| GE-8   | Almacenamiento          | 200 MB por espacio, con aviso al 80 %                                                                         | Prueba con un espacio cerca del límite                              |
| GE-9   | Velocidad               | El tablero de un proyecto con 100 piezas abre en menos de 2 segundos con buena conexión                       | Medición con datos de ejemplo antes del lanzamiento                 |
| GE-10  | Respaldo                | Copia diaria de la base de datos                                                                              | Una restauración de prueba antes del lanzamiento                    |
| GE-11  | Datos personales        | Cada persona puede descargar sus datos y eliminar su cuenta                                                   | Tras eliminarla no queda nombre, correo ni foto                     |
| GE-12* | Tiempo real             | Un cambio ajeno aparece en menos de 3 segundos. Si la conexión se corta, la pantalla se pone al día al volver | Dos navegadores abiertos, uno sin red por un momento                |
| GE-13* | Cambios simultáneos     | Nadie pisa el cambio de otra persona sin darse cuenta                                                         | Dos guardados con la misma versión: el segundo se rechaza           |
| GE-14* | Abuso                   | Límite de intentos al entrar, al abrir enlaces de cliente, al usar la demo y al usar la IA                    | Prueba que supera el límite y recibe el error esperado              |
| GE-15* | Gasto de IA             | El tope diario no se puede superar, ni con peticiones al mismo tiempo                                         | Prueba con peticiones simultáneas cerca del tope                    |
| GE-16* | Tareas en segundo plano | Una tarea fallida se reintenta y nunca se cobra ni se envía dos veces                                         | Prueba que ejecuta la misma tarea dos veces                         |
| GE-17* | Errores                 | Quedan registrados con un número que también ve la persona. Nunca incluyen contraseñas, enlaces ni contenido  | Revisión de los registros                                           |
