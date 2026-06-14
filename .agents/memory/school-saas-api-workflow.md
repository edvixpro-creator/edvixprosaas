---
name: SchoolSphere API codegen + RBAC workflow
description: How to add an endpoint/entity across the school-saas monorepo and the GET-RBAC gotcha
---

Adding a backend entity/endpoint spans three layers in order:
1. `lib/db/src/schema/*.ts` — drizzle table; apply with `pnpm --filter @workspace/db run push` (push-based, no migration files).
2. `lib/api-spec/openapi.yaml` — add schemas + paths, then `pnpm --filter @workspace/api-spec run codegen` (orval). This regenerates `@workspace/api-zod` (server validators) AND `@workspace/api-client-react` (hooks + types) and runs `typecheck:libs`.
3. `artifacts/api-server/src/routes/*.ts` — import zod validators from `@workspace/api-zod`, add Express routes.

**Why:** the frontend hooks (`useXxx`) and the server zod validators are both generated from openapi.yaml — never hand-write them; always edit the spec and re-run codegen.

**RBAC gotcha (router-level vs per-route):** when a router applies a blanket `router.use` role grant (e.g. people.ts allows all GETs to `school_admin`+`teacher`), a single endpoint cannot be loosened/tightened by editing the blanket rule. Attach a per-route `requireRole(...)` middleware on that route — it runs after the blanket check and the stricter guard wins. Use this pattern (or a path-prefix `router.use` switch, as in portals.ts/comms.ts) to scope individual routes without weakening the rest.

**Vite stale-error note:** after codegen regenerates `lib/api-client-react/src/generated/*`, old "Failed to load url .../generated/api.ts" pre-transform errors in vite logs are stale; the files exist once codegen completes.
