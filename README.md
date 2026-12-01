# Properties Management

A multi-module properties management app: a public **landing site** (available properties, for-rent count, customer count, rent/sell/buy services, about us, contact us) and an **admin module** (property CRUD, customer listing) in one TanStack Start application.

## Stack

- **TanStack Start** (file-based routing, server functions) + React 19 + TypeScript strict
- **shadcn-style UI primitives** + **Tailwind CSS v4** (`@tailwindcss/vite`)
- **Prisma 7** + PostgreSQL via `@prisma/adapter-pg`
- **TanStack Query** (server state + SSR hydration) and **TanStack Table** (admin lists)
- **Zustand** (client UI/filter state)
- **React Hook Form** + **Zod** (forms and validation)
- **Vitest** + Testing Library

## Clean architecture

```
src/
  modules/{landing,admin,properties,customers,contacts}/
    domain/          entities, value objects, repository ports — zero framework deps
    application/     use cases + DTOs (no Prisma)
    infrastructure/  Prisma repository implementations + mappers
    interface/       Zod schemas + TanStack createServerFn adapters
    presentation/    React components, forms, tables, Zustand stores
  shared/            Result, AppError, Money, pagination, branded ids
  core/              env validation, Prisma singleton, query keys
  components/ui/     local shadcn-style primitives
  routes/            thin TanStack file routes
prisma/              schema.prisma, prisma.config.ts, migrations/, seed.ts
src/generated/prisma/ generated Prisma client (gitignored)
```

Dependencies point inward: `presentation → interface → application → domain`; `infrastructure` implements domain ports and is injected at the interface boundary. Presentation only sees DTOs.

## Setup

Requires **Node ≥ 20.19** and **pnpm**, plus a PostgreSQL database.

1. `cp .env.example .env` and set `DATABASE_URL` to your PostgreSQL connection string. (Do **not** commit `.env`.)
2. `pnpm install` — `postinstall` runs `prisma generate`.
3. `pnpm db:migrate` — apply the committed migration.
4. `pnpm db:seed` — seed properties, customers, and contact messages.
5. `pnpm dev` — app at <http://localhost:3000>. Admin at `/admin`.

## Environments

- `.env.example` — documented template (committed)
- `.env.development` / `.env.production` — non-secret defaults per profile (committed)
- `.env` / `.env.local` — local secrets (gitignored)
- `src/core/env.ts` validates with Zod and fails fast at boot. `PUBLIC_*` vars are exposed to the client; all others are server-only.

## Scripts

| Script | Purpose |
| --- | --- |
| `pnpm dev` | Dev server |
| `pnpm build` / `pnpm preview` | Production build / preview |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm lint` / `pnpm format` | ESLint / Prettier |
| `pnpm test` / `pnpm test:watch` | Vitest |
| `pnpm check` | typecheck + lint + test + build |
| `pnpm db:generate` / `db:migrate` / `db:deploy` / `db:seed` / `db:studio` / `db:reset` | Prisma |

## Notes

- Prisma 7 requires the `prisma-client` generator with an explicit output (`src/generated/prisma`) and a driver adapter (`@prisma/adapter-pg`). The generated client is gitignored — regenerate with `pnpm db:generate`.
- Admin routes are intentionally unauthenticated in this scaffold. Add auth as a cross-cutting concern before production use.
- Landing stats count only **published** properties: `availableCount` = published + `AVAILABLE`; `forRentCount` = published + `AVAILABLE` + `RENT`; `customerCount` = total customers.
- Property images are plain URL strings (`imageUrls`); there is no upload pipeline.
