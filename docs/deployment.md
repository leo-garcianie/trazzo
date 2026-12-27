# Publicación

**Se publica solo como demo** (`DEMO_ONLY=true`): no hay página de acceso, cada visita recibe su propia copia de Halfmoon Studio y Trazzo IA contesta que no está disponible. Entrar con Google sigue en el código, apagado.

Tres partes: los datos en Supabase, la API y la web en Railway, en dos servicios. Se publica en ese orden, porque cada una necesita la dirección de la anterior.

Publicado el 26 dic 2026. Lo marcado con ⚠ sigue sin confirmarse.

## 1. Supabase

Ya está en uso, en `us-west-2` (Oregón). Falta:

- ⚠ En *Authentication > Rate Limits*, subir las sesiones anónimas por hora. El límite es por dirección, y todas las visitas llegan desde la de la web.
- Si algún día hay cuentas: activar Google y permitir `https://<web>/auth/callback`.

Las imágenes de la demo se suben con `pnpm --filter api demo:upload`. Ya están.

## 2. API y tareas en Railway

Un servicio desde GitHub, sin carpeta raíz: necesita `packages/contracts`. Se configura en su panel. `railway.json` deja de leerse el 1 ene 2027.

| Ajuste | Valor |
|---|---|
| Región | `us-west2` (California), la más cercana a la base. Railway no tiene Oregón |
| Build | `pnpm --filter @trazzo/contracts --filter api run build` |
| Start | `node apps/api/dist/start.js` |
| Healthcheck | `/api/v1/health` |
| Watch paths | `/apps/api/**`, `/packages/contracts/**`, `/pnpm-lock.yaml` |
| Serverless | Apagado: las tareas tienen que seguir corriendo |

`start.js` abre los dos procesos, la API y las tareas. Si uno se cae, termina el otro y Railway reinicia ambos.

La región importa: abrir una pantalla hace varios viajes seguidos a la base.

**Variables:** las de [`apps/api/.env.example`](../apps/api/.env.example), menos `PORT`, que la pone Railway, y las de IA y Stripe, que la demo no usa. Cuidado con estas:

| Variable | Valor |
|---|---|
| `SHARE_LINK_SECRET` | Uno nuevo, distinto al local. Cambiarlo después rompe los enlaces ya enviados |
| `WEB_URL` | La dirección de la web. Se pone después del paso 3 |
| `PROXY_HOPS` | 0. Railway reemplaza la dirección que manda la web, así que la API no distingue a los visitantes. Por eso el límite de demos es amplio |

## 3. Web en Railway

Otro servicio del mismo proyecto, con el mismo repositorio y sin carpeta raíz.

| Ajuste | Valor |
|---|---|
| Región | La misma que la API |
| Build | `pnpm --filter @trazzo/contracts --filter web run build` |
| Start | `pnpm --filter web start` |
| Watch paths | `/apps/web/**`, `/packages/contracts/**`, `/pnpm-lock.yaml` |

**Variables:** las de [`apps/web/.env.example`](../apps/web/.env.example). `DEMO_ONLY` va en `true`. `API_URL` es la dirección de la API, sin `/api` al final.

**Por qué no Amplify:** se publicó ahí primero y funcionaba, pero sumaba unos 0.4 segundos a cada petición. Medido desde la misma casa:

| | Amplify | Railway |
|---|---|---|
| Entrar por primera vez | 5.3 s | 2.5 s |
| Inicio | 1.2 s | 0.4 s |
| Activity | 1.5 s | 0.6 s |
| Un proyecto | 1.1 a 2.1 s | 0.8 s |

## 4. Stripe, en modo de prueba

La demo no lo necesita.

Un webhook a `https://<api>/api/v1/webhooks/stripe`. Su secreto va en `STRIPE_WEBHOOK_SECRET`.

## Qué revisar al publicar

| Qué | Cómo | Si falla |
|---|---|---|
| ⚠ El chat escribe poco a poco | Solo si hay llaves de IA: preguntar algo | El navegador llama a la API directo, como prevé la [arquitectura](architecture.md#9-alojamiento) |
| Demo | Abre en menos de 5 segundos (DE-1) | Revisar que Railway quedó en `us-west2` |
| Tareas | Una demo vencida desaparece | Revisar los registros de Railway |

## Mediciones antes de publicar

26 dic 2026, con la app compilada en una computadora en casa y la base real. Cada viaje a la base tardó 73 ms; con la API junto a la base debe tardar mucho menos.

| Requerimiento | Meta | Resultado |
|---|---|---|
| GE-9, tablero con 100 piezas | Menos de 2 s | 1.5 s |
| DE-1, abrir la demo | Menos de 5 s | De 3.7 a 6.7 s. Publicada, 2.5 s |
| Recorrido en español e inglés, computadora y teléfono | Sin errores | Sin errores ni textos sin traducir |

## Pendiente

- **Respaldo (GE-10):** confirmar si el plan de Supabase incluye copia diaria, y hacer la restauración de prueba.
