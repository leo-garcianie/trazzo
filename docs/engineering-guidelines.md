# Guía de desarrollo

Reglas para escribir el código de Trazzo. Salen de la documentación oficial de cada herramienta, consultada el 21 dic 2026, y de lo que ya se decidió en [Arquitectura](architecture.md). Las marcadas con † son elección nuestra, no una recomendación oficial.

## Principios

- **Lo más simple que cumpla el requerimiento.** No se agrega una capa, librería o servicio hasta que haga falta.
- **Una regla vive en un solo lugar.** Las de negocio, en la API. La pantalla las muestra, no las decide.
- **Nada llega a `main` sin pasar las revisiones automáticas.**
- **Si el código cambia una decisión, el documento cambia en el mismo pull request.**

## Organización †

```text
apps/web             Next: pantallas y textos
apps/api             Nest: reglas, permisos y tareas
packages/contracts   Esquemas Zod que comparten los dos
supabase/            Migraciones
docs/
```

- Un solo repositorio con `pnpm` y un solo `pnpm-lock.yaml` en la raíz, que se sube a git.
- La misma versión de Node y de TypeScript en todo el repositorio.
- `contracts` solo lleva esquemas y tipos: nada de React, Nest ni base de datos. La API valida con el mismo esquema del que la web saca sus tipos.
- El código se agrupa por función, con los módulos de [Arquitectura](architecture.md#módulos-de-la-api), y no por tipo de archivo.
- Sin Turborepo ni otras herramientas de monorepo mientras `pnpm --filter` alcance.

## TypeScript y estilo

- `strict` activado. Sin `any`: si no se conoce el tipo, `unknown` y se valida.
- Identificadores en inglés. Textos de la app en archivos de traducción, nunca dentro del componente.
- Prettier decide el formato y el linter busca errores. No se discuten en revisión.
- Los comentarios explican por qué, no qué.

## API · Nest

- **Controlador delgado:** recibe, valida y responde. La regla va en el servicio.
- **Validar toda entrada** con `StandardSchemaValidationPipe` y Zod. `z.strictObject()` rechaza campos de más.
- **Permiso en cada ruta,** cerrado por defecto: una ruta sin permiso declarado no responde. †
- **Configuración validada al arrancar** con `@nestjs/config`. Si falta una variable, la API no inicia.
- **Errores con un solo formato,** el de [API](api.md), sin detalles internos.
- **Límite de peticiones** con `@nestjs/throttler` en entrada, enlace del cliente e IA.
- **Tareas repetibles:** ejecutar dos veces la misma no cobra ni envía dos veces. †
- **Antes de sumar una librería,** revisar si Nest ya tiene un paquete propio.

## Web · Next

- Componentes de servidor por defecto. `"use client"` solo en la parte que responde a clics.
- A un componente de cliente se le pasan solo los datos que usa.
- Los datos privados se piden desde módulos marcados con `server-only`.
- `proxy.ts` puede redirigir a quien no entró, pero nunca es la protección. El permiso se revisa en la API.
- Solo lo público lleva `NEXT_PUBLIC_`.
- Cada pantalla resuelve sus estados: cargando, vacía, error y sin permiso. †
- Lo que rodea a varias pantallas va en un `layout.tsx`, no repetido en cada una.
- Un archivo `.module.css` por componente, a su lado. Los colores y medidas salen de `src/styles/tokens.css`; un color suelto hace fallar las pruebas. †
- Primero el celular: los estilos base son para 360 px y `@media (width >= …)` agrega lo de pantallas grandes. †
- Imágenes, letras y enlaces con `next/image`, `next/font` y `next/link`.
- Accesible desde el inicio: etiquetas reales, teclado, foco visible y contraste. †

## Base de datos · Supabase

- Todo cambio es una migración en git. Nunca se edita la base publicada desde el panel.
- La tabla, sus accesos y sus permisos por fila van en la misma migración.
- Permisos por fila en todas las tablas. Se quitan los accesos que vienen por defecto y se dan solo los necesarios.
- Una política por operación y siempre con `to`. No se usa `for all`.
- `(select auth.uid())` en vez de `auth.uid()`, e índice en cada columna que use una política.
- El rol nunca se lee de `user_metadata`, porque la persona puede cambiarlo.
- Las funciones `security definer` llevan `search_path = ''` y viven en un esquema no expuesto.
- Las vistas llevan `security_invoker = true`.
- La llave secreta solo existe en la API.

## Seguridad

Se usa el [OWASP Top 10:2025](https://top10.owasp.org/2025/) como lista de revisión. Lo principal para Trazzo:

| Riesgo                | Qué hacemos                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| Acceso indebido       | Permiso en la API y por fila, con pruebas por cada rol                   |
| Mala configuración    | Variables validadas, encabezados de seguridad y nada abierto por defecto |
| Dependencias          | Pocas, con versiones fijas en el lockfile y avisos de Dependabot         |
| Inyección             | Consultas con parámetros y entradas validadas                            |
| Registro              | Quién hizo qué y cuándo, sin contraseñas, enlaces ni contenido privado   |
| Errores mal manejados | Ante la duda se niega el acceso y se deshace la operación                |

Ninguna clave se sube a git. `.env.example` lista los nombres, sin valores.

## Pruebas

| Qué                    | Herramienta                                   | Cuándo                                                      |
| ---------------------- | --------------------------------------------- | ----------------------------------------------------------- |
| Reglas de negocio      | Vitest                                        | Cada regla nueva                                            |
| API con base de datos  | Vitest y PostgreSQL dentro de Node (PGlite)   | Cada ruta: quien puede, quien no puede y dato inválido      |
| Permisos por fila      | Vitest y PGlite, con las migraciones reales † | Cada tabla y cada rol                                       |
| Componentes de la web  | Vitest y Testing Library                      | Los que responden a clics o deciden algo                    |
| Cada pantalla          | Playwright y axe                              | Accesibilidad, español, inglés y 360 px                     |
| Recorridos principales | Playwright                                    | Pocos: los de [Plan de construcción](build-plan.md#pruebas) |

- No se usa Docker. Las pruebas corren en memoria y no tocan el proyecto de Supabase.
- Se prueba lo que ve la persona: en Playwright se busca por rol y texto, no por clases.
- Cada prueba prepara sus datos y no depende de otra.
- Un error corregido deja una prueba que lo habría detectado. †
- No se persigue un porcentaje de cobertura. †

## Git y revisiones †

- Una rama corta por cambio y un pull request pequeño, con qué cambia y cómo se probó.
- Mensajes de commit en inglés, como `feat(projects): add board view`.
- En cada pull request, GitHub Actions revisa formato, linter, tipos, pruebas y compilación.
- Las acciones usan permiso de solo lectura y se fijan por commit completo, no por etiqueta.
- `main` siempre se puede publicar.

## Un cambio está terminado cuando

1. Cumple el «Está terminado cuando» de su requerimiento.
2. Tiene pruebas de lo que puede romperse, incluidos los permisos.
3. Funciona en español, en inglés y a 360 px.
4. Pasa todas las revisiones automáticas.
5. La documentación coincide con el código.

## Qué no usamos

Microservicios, Redis, Kubernetes, GraphQL, CQRS ni ambientes de más. Para equipos de 10 personas y un portafolio, suman trabajo sin resolver un problema que tengamos.

## Fuentes

- [Next: lista para producción](https://nextjs.org/docs/app/guides/production-checklist) y [seguridad de datos](https://nextjs.org/docs/app/guides/data-security)
- [Nest: validación](https://docs.nestjs.com/techniques/validation) y [guía de la versión 12](https://docs.nestjs.com/migration-guide)
- [Supabase: permisos por fila](https://supabase.com/docs/guides/database/postgres/row-level-security) y [migraciones](https://supabase.com/docs/guides/deployment/database-migrations)
- [GitHub Actions: uso seguro](https://docs.github.com/en/actions/reference/security/secure-use)
- [Playwright: buenas prácticas](https://playwright.dev/docs/best-practices)
