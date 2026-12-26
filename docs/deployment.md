# Publicación

Tres partes: los datos en Supabase, la API en Railway y la web en Amplify. Se publica en ese orden, porque cada una necesita la dirección de la anterior.

Preparado el 26 dic 2026 con la documentación de cada servicio. **Todavía no se ha publicado**: lo marcado con ⚠ se confirma la primera vez.

## 1. Supabase

Ya está en uso, en `us-west-2` (Oregón). Falta:

- Activar Google en *Authentication > Providers*.
- En *Authentication > URL Configuration*, poner la dirección de la web y permitir `https://<web>/auth/callback`.

## 2. API y tareas en Railway

Un servicio desde GitHub, sin carpeta raíz: necesita `packages/contracts`. Se configura en su panel. `railway.json` deja de leerse el 1 ene 2027.

| Ajuste | Valor |
|---|---|
| Región | `us-west2` (California), la más cercana a la base |
| Build | `pnpm --filter @trazzo/contracts --filter api run build` |
| Start | `node apps/api/dist/start.js` |
| Healthcheck | `/api/v1/health` |
| Watch paths | `/apps/api/**`, `/packages/contracts/**`, `/pnpm-lock.yaml` |
| Serverless | Apagado: las tareas tienen que seguir corriendo |

`start.js` abre los dos procesos, la API y las tareas. Si uno se cae, termina el otro y Railway reinicia ambos.

La región importa: abrir una pantalla hace varios viajes seguidos a la base.

**Variables:** las de [`apps/api/.env.example`](../apps/api/.env.example), menos `PORT`, que la pone Railway. Cuidado con estas:

| Variable | Valor |
|---|---|
| `SHARE_LINK_SECRET` | Uno nuevo, distinto al local. Cambiarlo después rompe los enlaces ya enviados |
| `WEB_URL` | La dirección de la web. Se pone después del paso 3 |
| `PROXY_HOPS` | ⚠ Se averigua ya publicado, ver abajo |

## 3. Web en Amplify

La configuración está en [`apps/web/amplify.jsonc`](../apps/web/amplify.jsonc). La carpeta raíz de la app es `apps/web`.

**Variables:** las de [`apps/web/.env.example`](../apps/web/.env.example). `API_URL` es la dirección de Railway, sin `/api` al final.

⚠ Amplify no documenta cómo compila un monorepo ni cómo elegir la versión de Node, y hace falta la 22 o posterior.

## 4. Stripe, en modo de prueba

Un webhook a `https://<api>/api/v1/webhooks/stripe`. Su secreto va en `STRIPE_WEBHOOK_SECRET`.

## Qué revisar al publicar

| Qué | Cómo | Si falla |
|---|---|---|
| ⚠ La página se abre por partes | El esqueleto sale antes que los datos | Amplify no menciona esta función de Next. Se apaga `cacheComponents` o se cambia de alojamiento |
| ⚠ El chat escribe poco a poco | Preguntar algo a Trazzo IA | El navegador llama a la API directo, como prevé la [arquitectura](architecture.md#9-alojamiento) |
| ⚠ Dirección del visitante | Comparar la que ve la API desde dos redes | Ajustar `PROXY_HOPS`. Si queda mal, todos comparten el mismo límite de peticiones |
| Demo | Abre en menos de 5 segundos (DE-1) | Revisar que Railway quedó en `us-west2` |
| Tareas | Una demo vencida desaparece | Revisar los registros de Railway |

## Mediciones antes de publicar

26 dic 2026, con la app compilada en una computadora en casa y la base real. Cada viaje a la base tardó 73 ms; con la API junto a la base debe tardar mucho menos.

| Requerimiento | Meta | Resultado |
|---|---|---|
| GE-9, tablero con 100 piezas | Menos de 2 s | 1.5 s |
| DE-1, abrir la demo | Menos de 5 s | De 3.7 a 6.7 s. Se repite ya publicada |
| Recorrido en español e inglés, computadora y teléfono | Sin errores | Sin errores ni textos sin traducir |

## Pendiente

- **Respaldo (GE-10):** confirmar si el plan de Supabase incluye copia diaria, y hacer la restauración de prueba.
