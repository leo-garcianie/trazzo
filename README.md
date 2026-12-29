# Trazzo

Project management for freelancers and small creative teams: plan the work, make it with your team and get it approved by the client.

**[Try the demo](https://trazzo.up.railway.app)**, no account needed.

## What it does

- Projects with a board, a list and a timeline.
- Pieces with versions, comments and approval.
- A link for the client to review and approve without an account.
- An AI assistant that helps with plans, texts and images.
- Workspaces with roles, brand kits and plans.
- Spanish and English.

This is a portfolio project. Payments run in Stripe's test mode.

## How it's built

| Part | With |
|---|---|
| Web | Next.js, React, TypeScript |
| API and background jobs | NestJS, Kysely |
| Data, sign-in, files and live updates | Supabase (PostgreSQL with row level security) |
| AI | Claude for text, OpenAI for images |
| Hosting | Railway |

## Run it

You need Node 22 and pnpm, plus a Supabase project with the migrations in `supabase/migrations`.

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local
cp apps/api/.env.example apps/api/.env
# fill in both files
pnpm dev
```

The web opens at http://localhost:3000.

```bash
pnpm test       # unit tests
pnpm test:e2e   # end-to-end tests
```

## Documentation

Requirements, architecture, data model and API are in [`docs`](docs/README.md), in Spanish.
