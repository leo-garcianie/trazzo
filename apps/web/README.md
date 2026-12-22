# Trazzo web

Las pantallas de Trazzo, con Next. Se arranca desde la raíz del repositorio con `pnpm dev`.

```text
messages/            Textos en español e inglés
src/app/[locale]/    Pantallas y layouts
src/components/      Piezas que se repiten, cada una con su CSS y su prueba
src/i18n/            Idiomas
src/styles/          tokens.css (colores y medidas) y base.css
e2e/                 Recorridos en un navegador real
```

`[locale]` no aparece en la dirección: `proxy.ts` detecta el idioma y muestra la pantalla que corresponde.

| Comando | Hace |
|---|---|
| `pnpm --filter web test` | Pruebas de componentes |
| `pnpm --filter web test:e2e` | Recorridos. Usa el Chrome instalado |
