# Trazzo web

Las pantallas de Trazzo, con Next. Se arranca desde la raíz del repositorio con `pnpm dev`.

```text
messages/            Textos en español e inglés
src/app/[locale]/    Pantallas y layouts
src/components/      Piezas que se repiten, cada una con su CSS y su prueba
src/i18n/            Idiomas
src/server/          Sesión y peticiones a la API. Nunca llega al navegador
src/styles/          tokens.css (colores y medidas) y base.css
e2e/                 Recorridos en un navegador real
```

`[locale]` no aparece en la dirección: `proxy.ts` detecta el idioma y muestra la pantalla que corresponde.

## Sesión

- La guarda Supabase Auth en cookies que el código de la página no puede leer.
- `proxy.ts` la renueva cuando vence, y pasa a la API lo que llega a `/api` con la sesión puesta.
- Las pantallas piden datos con `api()`, de `src/server/api.ts`.

Para entrar en tu computadora, copia `.env.example` como `.env.local` y llénalo. En Supabase hacen falta dos cosas, en Authentication:

1. **Sign In / Providers**: activar Google y las sesiones anónimas, que usa la demo.
2. **URL Configuration**: agregar `http://localhost:3000/auth/callback` a las direcciones permitidas.

## Comandos

| Comando | Hace |
|---|---|
| `pnpm --filter web test` | Pruebas de componentes |
| `pnpm --filter web test:e2e` | Recorridos. Usa el Chrome instalado |

Los recorridos usan la API de verdad con una base en memoria (`apps/api/test/serve.ts`): no tocan Supabase ni necesitan `.env.local`.
