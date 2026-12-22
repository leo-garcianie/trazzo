# Diagramas de secuencia

Cada diagrama muestra el camino normal y los fallos que cambian lo que ve la persona. «Base» es PostgreSQL y «Tareas» es el proceso en segundo plano.

1. [Crear cuenta y entrar](#1-crear-cuenta-y-entrar)
2. [Una petición con permisos](#2-una-petición-con-permisos)
3. [Invitar a alguien](#3-invitar-a-alguien)
4. [Crear un proyecto](#4-crear-un-proyecto)
5. [Mover una pieza](#5-mover-una-pieza)
6. [Editar un brief](#6-editar-un-brief)
7. [Subir una versión de un archivo](#7-subir-una-versión-de-un-archivo)
8. [El cliente abre su enlace](#8-el-cliente-abre-su-enlace)
9. [Aprobar o pedir cambios](#9-aprobar-o-pedir-cambios)
10. [Conversar con Trazzo IA](#10-conversar-con-trazzo-ia)
11. [Generar imágenes](#11-generar-imágenes)
12. [Cambiar de plan](#12-cambiar-de-plan)
13. [Probar la demo](#13-probar-la-demo)

## 1. Crear cuenta y entrar

Cubre CU-1, CU-2 y AC-4. Todos los correos salen de Trazzo, para respetar el idioma de la persona.

```mermaid
sequenceDiagram
  actor P as Persona
  participant W as Web
  participant S as Supabase Auth
  participant A as API
  participant C as Correo

  P->>W: Nombre, correo y contraseña
  W->>S: Crear cuenta, con su idioma
  S->>A: Pide enviar el correo de confirmación
  A->>C: Correo en el idioma de la persona
  S-->>W: Falta confirmar
  W-->>P: Revisa tu correo
  P->>S: Abre el enlace de confirmación
  S-->>W: Sesión iniciada
  W->>A: Primera entrada
  A->>A: Crea su perfil y un espacio en Gratis
  A-->>W: Perfil y espacio
  W-->>P: Inicio vacío, con cómo crear el primer proyecto
```

Con Google no hay correo de confirmación. Recuperar la contraseña sigue el mismo camino, y la pantalla responde igual exista o no la cuenta, para no revelar quién está registrado.

## 2. Una petición con permisos

Cubre GE-6. Todas las peticiones siguientes pasan por aquí, aunque los demás diagramas no lo repitan.

```mermaid
sequenceDiagram
  participant W as Web
  participant A as API
  participant B as Base

  W->>A: Petición con la sesión
  A->>A: Comprueba la firma y la vigencia de la sesión
  alt Sesión no válida
    A-->>W: 401, volver a entrar
  else Sesión válida
    A->>B: Abre transacción con la identidad de la persona
    A->>B: Lee su rol en el espacio
    alt No pertenece al espacio
      A-->>W: 404, como si no existiera
    else Su rol no alcanza
      A-->>W: 403
    else Permitido
      A->>B: Lee o cambia datos
      Note over B: Los permisos por fila se aplican también aquí
      A->>B: Registra la actividad y confirma
      A-->>W: Respuesta
    end
  end
```

El rol se lee en cada petición, no se guarda en la sesión. Por eso, quitar a alguien surte efecto de inmediato (CU-6).

## 3. Invitar a alguien

Cubre CU-5.

```mermaid
sequenceDiagram
  actor O as Propietario
  actor I as Persona invitada
  participant A as API
  participant B as Base
  participant T as Tareas
  participant C as Correo
  participant X as Stripe

  O->>A: Correo y rol
  A->>B: Revisa el límite de personas del plan
  alt Sin lugar en el plan
    A-->>O: Explica el límite y ofrece Equipo
  else Hay lugar
    A->>B: Guarda la invitación y la tarea de correo
    A-->>O: Invitación pendiente
    T->>C: Envía el enlace, válido 7 días
    C-->>I: Correo
    I->>A: Abre el enlace con su cuenta
    alt Vencida, anulada o de otro correo
      A-->>I: Explica qué pasó y a quién pedir otra
    else Válida
      A->>B: Crea la membresía y marca la invitación como usada
      A->>B: Deja una tarea para actualizar las personas del plan
      A-->>I: Entra al espacio
      T->>X: Actualiza el número de personas
    end
  end
```

## 4. Crear un proyecto

Cubre PR-1, PR-2 y PR-3.

```mermaid
sequenceDiagram
  actor E as Editor
  participant W as Web
  participant A as API
  participant B as Base

  E->>W: Nombre, plantilla y, si quiere, portada
  W->>A: Crear proyecto
  A->>B: Revisa el límite de proyectos del plan
  alt Llegó al límite
    A-->>W: Explica el límite y ofrece archivar o cambiar de plan
  else Puede crear
    opt No eligió portada
      A->>A: Asigna una según la plantilla
    end
    A->>B: Crea proyecto, presupuesto y piezas en Borrador
    Note over A,B: Una sola transacción:<br/>no quedan proyectos a medias
    A-->>W: Proyecto con sus piezas
    W-->>E: Tablero listo
  end
```

## 5. Mover una pieza

Cubre TA-2, TA-4 y GE-13.

```mermaid
sequenceDiagram
  actor U as Ana
  actor V as Bruno
  participant W as Web de Ana
  participant A as API
  participant B as Base
  participant R as Realtime
  participant Z as Web de Bruno

  U->>W: Arrastra la tarjeta
  W-->>U: La mueve al instante
  W->>A: Nuevo estado y posición, versión 7
  A->>B: Cambia solo si sigue en la versión 7
  alt El cambio no está permitido
    A-->>W: Rechazado, con la razón
    W-->>U: Regresa la tarjeta y explica por qué
  else Alguien la cambió antes
    A-->>W: 409, con la pieza actual
    W-->>U: Muestra cómo quedó
  else Correcto
    A-->>W: Pieza en versión 8
    B->>R: Cambió la pieza, versión 8
    R-->>Z: Aviso sin datos
    Z->>A: Pide la pieza
    A-->>Z: Lo que Bruno puede ver
    Z-->>V: La tarjeta se mueve
  end
```

## 6. Editar un brief

Cubre BR-1, BR-4 y BR-5.

```mermaid
sequenceDiagram
  actor U as Ana
  actor V as Bruno
  participant A as API
  participant B as Base

  U->>A: Empieza a escribir
  A->>B: Toma el turno si está libre o venció
  A-->>U: Turno por 60 segundos
  V->>A: Abre el mismo brief
  A-->>V: Solo lectura, Ana está editando
  loop Mientras Ana escribe
    U->>A: Guardar, con la última versión que tenía
    A->>B: Guarda y renueva el turno
    A-->>U: Guardado hace un momento
  end
  alt Ana termina
    U->>A: Suelta el turno
    A->>B: Crea una versión para el historial
  else Ana pierde la conexión
    Note over B: El turno vence a los 60 segundos
  end
  V->>A: Editar
  A->>B: Toma el turno
  A-->>V: Texto actual, ya puede escribir
```

Si Ana vuelve después de que Bruno editó, su guardado se rechaza porque la versión ya no coincide. La pantalla conserva su texto y le deja copiarlo.

## 7. Subir una versión de un archivo

Cubre CR-1, CR-3, GE-7 y GE-8.

```mermaid
sequenceDiagram
  actor E as Editor
  participant W as Web
  participant A as API
  participant B as Base
  participant S as Storage

  E->>W: Elige uno o varios archivos
  loop Por cada archivo
    W->>A: Nombre, tipo y tamaño
    A->>B: Revisa tipo, 50 MB y espacio disponible
    alt No cabe o no se permite
      A-->>W: Razón, solo para ese archivo
    else Se acepta
      A->>B: Archivo en estado subiendo
      A-->>W: Enlace temporal para subir
      W->>S: Sube directo, mostrando el avance
      opt Se corta la conexión
        W->>S: Reintenta ese archivo
      end
      W->>A: Terminó de subir
      A->>S: Comprueba el tamaño y el tipo reales
      A->>B: Crea la versión y reinicia la aprobación
      A-->>W: Versión lista
    end
  end
  W-->>E: Archivos listos y los que faltan por reintentar
```

Si la pieza ya estaba aprobada, la app avisa antes de subir que volverá a Borrador.

## 8. El cliente abre su enlace

Cubre CL-1 a CL-5.

```mermaid
sequenceDiagram
  actor K as Cliente
  participant W as Web
  participant A as API
  participant B as Base

  K->>W: Abre el enlace
  W->>A: Id y firma del enlace
  A->>A: Comprueba la firma
  A->>B: Revisa que no esté anulado ni vencido
  alt No sirve
    A-->>W: Enlace no disponible
    W-->>K: Pide uno nuevo a tu equipo
  else Sirve
    A-->>W: Proyecto, solo con piezas visibles
    W-->>K: Proyecto en el idioma del enlace
    K->>W: Quiere comentar o aprobar
    W-->>K: Pide nombre y correo, una vez
    K->>A: Nombre y correo
    A->>B: Guarda al cliente
    A-->>W: Cookie firmada con quién es, solo para ese enlace
    K->>A: Comentario o decisión
    A->>B: Vuelve a revisar el enlace y guarda firmado
    A-->>K: Guardado con su nombre y la fecha
  end
```

## 9. Aprobar o pedir cambios

Cubre CR-2, CR-5 y AC-3. Sirve igual para el equipo y para el cliente.

```mermaid
sequenceDiagram
  actor Q as Quien revisa
  participant A as API
  participant B as Base
  participant R as Realtime
  actor E as Responsable

  Q->>A: Decisión sobre una versión
  A->>B: Bloquea la pieza y busca la versión vigente
  alt Ya hay una versión más nueva
    A-->>Q: 409, muestra la nueva
  else Pide cambios sin comentario
    A-->>Q: Falta decir qué cambiar
  else Decisión válida
    A->>B: Guarda la decisión firmada
    alt Falta la aprobación del cliente
      Note over A,B: La aprobación del equipo queda registrada<br/>y la pieza sigue en revisión
    else Faltan variaciones por responder
      Note over A,B: La pieza sigue en revisión
    else Todas aprobadas
      A->>B: Pieza a Aprobado
    else Alguna pide cambios
      A->>B: Pieza a Borrador
    end
    A->>B: Actividad y aviso, en la misma transacción
    A-->>Q: Resultado
    B->>R: Cambió la pieza
    R-->>E: Aviso en la app
  end
```

## 10. Conversar con Trazzo IA

Cubre IA-1, IA-2 e IA-5.

```mermaid
sequenceDiagram
  actor E as Editor
  participant W as Web
  participant A as API
  participant B as Base
  participant I as Proveedor de IA

  E->>W: Pregunta sobre el proyecto
  W->>A: Mensaje
  A->>B: Reserva créditos y parte del tope diario
  alt Sin créditos
    A-->>W: Cuándo se renuevan
  else Tope diario alcanzado
    A-->>W: Tope alcanzado
    W-->>E: Ejemplo ya hecho, marcado como ejemplo
  else Hay saldo
    A->>B: Lee el proyecto con los permisos de la persona
    A->>I: Instrucciones, contexto y mensaje
    loop Mientras responde
      I-->>A: Texto
      A-->>W: Texto
    end
    opt La persona detiene la respuesta
      W->>A: Detener
      A->>I: Cancela
    end
    A->>B: Guarda lo escrito, qué leyó y el costo
    A->>B: Devuelve los créditos reservados que no se usaron
    A-->>W: Respuesta y fuentes
  end
  opt Convertir el plan en piezas
    E->>W: Revisa la lista y confirma
    W->>A: Crear piezas
    A->>B: Piezas en Borrador, marcadas como hechas con IA
  end
```

Retomar una respuesta detenida manda lo ya escrito como contexto y sigue desde ahí. Reescribir un fragmento de un brief (IA-3) usa el mismo camino; el documento no cambia hasta elegir Insertar o Reemplazar.

## 11. Generar imágenes

Cubre IA-4, MA-2, PA-2, GE-15 y GE-16.

```mermaid
sequenceDiagram
  actor E as Editor
  participant W as Web
  participant A as API
  participant B as Base
  participant T as Tareas
  participant I as Proveedor de IA
  participant S as Storage

  E->>W: Instrucciones, formato y 4 variaciones
  W-->>E: Costo en créditos y saldo
  E->>A: Generar
  A->>B: Bloquea el saldo del espacio
  alt No alcanza
    A-->>W: Cuánto falta y cuándo se renueva
  else Alcanza
    A->>B: Cobra créditos, reserva tope diario y anota la petición
    A-->>W: En espera
    T->>B: Toma la petición más antigua
    loop Por cada variación que falte
      T->>I: Instrucciones con los colores del kit
      alt Funciona
        T->>S: Guarda la imagen
        T->>B: Registra el archivo
      else Falla tras los reintentos
        T->>B: Anota la variación fallida
      end
    end
    T->>B: Devuelve los créditos de las fallidas
    T-->>W: Aviso por Realtime
    W-->>E: Imágenes para elegir
    E->>A: Agrega las que le gustan a una pieza
  end
```

Si el proceso se cae a la mitad, la tarea se retoma y solo genera lo que falta.

## 12. Cambiar de plan

Cubre PA-1. La pantalla nunca cambia el plan por sí sola: solo lo hace el aviso firmado de Stripe.

```mermaid
sequenceDiagram
  actor O as Propietario
  participant W as Web
  participant A as API
  participant X as Stripe
  participant B as Base

  rect rgb(247, 246, 241)
    Note over O,B: De Gratis a Equipo
    O->>W: Cambiar a Equipo
    W->>A: Iniciar pago
    A->>X: Crea el pago por número de personas
    X-->>O: Página de pago, con tarjeta de prueba
    X->>A: Aviso firmado, pago confirmado
    A->>A: Comprueba la firma
    A->>B: Guarda el id del aviso, si no existía
    A->>B: Plan Equipo y créditos del mes
    O->>W: Regresa a Trazzo
    W->>A: Consulta el plan hasta que cambie
    A-->>W: Equipo activo
  end

  rect rgb(247, 246, 241)
    Note over O,B: De Equipo a Gratis
    O->>A: Cambiar a Gratis
    A->>X: Terminar al final del mes pagado
    A->>B: Marca la baja programada
    A-->>O: Equipo sigue activo hasta esa fecha
    X->>A: Aviso firmado, terminó el periodo
    A->>B: Plan Gratis
  end
```

## 13. Probar la demo

Cubre DE-1 a DE-4.

```mermaid
sequenceDiagram
  actor V as Visitante
  participant W as Web
  participant S as Supabase Auth
  participant A as API
  participant B as Base
  participant T as Tareas

  V->>W: Probar la demo
  W->>S: Sesión anónima
  S-->>W: Sesión iniciada
  W->>A: Crear copia de la demo
  A->>A: Revisa el límite de visitas
  A->>B: Copia el espacio de ejemplo, vence en 24 horas
  Note over A,B: Los archivos no se copian:<br/>se comparte la misma ruta
  A->>B: Créditos de demo y enlace de cliente
  A-->>W: Espacio listo
  W-->>V: Tablero con proyectos llenos
  opt Ver como cliente
    V->>W: Abre el enlace del cliente en otra pestaña
  end
  T->>B: Cada hora borra las copias vencidas
  T->>S: Borra sus cuentas anónimas
```
