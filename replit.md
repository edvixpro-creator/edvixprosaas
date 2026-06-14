# SchoolSphere

A monthly-subscription, multi-tenant SaaS where a platform owner onboards and bills schools, and each school's admins, teachers, students, and parents log into one role-aware app to run day-to-day school operations.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (binds to `PORT`)
- `pnpm --filter @workspace/school-saas run dev` — run the web app (binds to `PORT`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec (run after any `lib/api-spec/openapi.yaml` change)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Seed demo data: build & run `artifacts/api-server/src/scripts/seed.ts` (bundled to `dist/seed.mjs`)
- Required env: `DATABASE_URL`, Clerk keys (managed via the Replit Clerk integration)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Clerk (cookie-based auth)
- Web: React + Vite + wouter + TanStack Query + shadcn/ui + Tailwind
- DB: PostgreSQL + Drizzle ORM
- API codegen: Orval — OpenAPI spec is the single source of truth for client hooks AND Zod schemas

## Where things live

- API contract (source of truth): `lib/api-spec/openapi.yaml` → generates `lib/api-client-react` (React Query hooks) and `lib/api-zod` (Zod schemas)
- API routes: `artifacts/api-server/src/routes/` (index.ts wires health+me public, then `requireAuth`, then domain routers)
- Auth/context resolution: `artifacts/api-server/src/lib/auth.ts` (`AppCtx`, `requireAuth`/`requireSchool`/`requirePlatformOwner`)
- Web app shell + role nav + context switcher: `artifacts/school-saas/src/components/layout.tsx`
- Web pages: `artifacts/school-saas/src/pages/{admin,school,teacher,student,parent}`
- Theme tokens: `artifacts/school-saas/src/index.css`

## Architecture decisions

- **Single role-aware app**: one shell renders different navigation and routes based on the active role from `useGetMe`. No separate apps per role.
- **First user becomes platform owner**: `auth.ts` sets `isPlatformOwner` on the first-ever user row. All others are regular users whose access comes from `memberships` linked by email at first sign-in.
- **Context switching**: platform owners pick any school from the header switcher (`useSetContext` → `viewAsRole: school_admin`); multi-membership users pick a membership. The switcher invalidates the getMe query after switching.
- **Manual billing is primary**: the platform owner marks subscription invoices paid; schools can optionally self-pay via Stripe. Checkout hooks return `{ configured, url }` — when Stripe isn't configured the UI shows a graceful notice instead of breaking.

## Product

Modules: student/staff/guardian management, classes/subjects/terms, attendance, exams/grades/report cards, timetable, fees (manual + optional Stripe), announcements, messaging, and subscription/billing. Roles: platform_owner, school_admin, teacher, student, parent.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- The OpenAPI spec drives both clients. After editing `openapi.yaml`, always run the api-spec `codegen` script — don't hand-edit generated files under `lib/*/src/generated`.
- Stale `lib/*/dist` `.d.ts` files can cause phantom "no exported member" errors; rebuild with `tsc --build` for the affected lib.
- Health route is `/api/healthz` (not `/health`).

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
