---
name: Clerk + DB setup requirement
description: This project's auth and data layer need two separate provisioning steps; missing either breaks the app silently.
---

# SchoolSphere requires Clerk provisioning AND a DB schema push

The app code already wires up Clerk auth (canonical wiring in `school-saas/src/App.tsx`, proxy middleware + `clerkMiddleware` in `api-server/src/app.ts`) and Drizzle-backed routes, but the environment can be missing the runtime provisioning these depend on. Two independent failures look similar (blank/loading preview) but have different causes:

1. **Clerk not provisioned** — `checkClerkManagementStatus()` returns `not_configured` and Clerk env vars (`CLERK_*`, `VITE_CLERK_PUBLISHABLE_KEY`) are absent → "Failed to load Clerk JS" in console, preview never loads. Fix: `setupClerkWhitelabelAuth()` then restart web + api workflows.

2. **DB schema never pushed** — tables don't exist, so authenticated `/api/me` (via `provisionUser` in `api-server/src/lib/auth.ts`) throws a 500 and any auth-gated page (e.g. `/dashboard`) hangs on its loading spinner. A 401 means "not signed in"; a 500 from `/api/me` means the `users` table query failed. Fix: run `pnpm run push` in `lib/db` (schema lives at `lib/db/src/schema/index.ts`, drizzle config at `lib/db/drizzle.config.ts`).

**Why:** these are environment/provisioning steps, not code — a fresh clone or reset can have correct code but an unprovisioned Clerk tenant and empty database.

**How to apply:** when the preview/dashboard is blank or stuck loading, check Clerk status first (console for Clerk JS errors), then check the DB has tables (`psql "$DATABASE_URL" -c "\dt"`); push schema from `lib/db` if empty.
