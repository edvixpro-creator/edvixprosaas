---
name: Front Desk module architecture
description: DB schema, API routes, and frontend structure for the Front Desk module (visitors, inquiries, complaints).
---

## Tables
- `front_desk_visitors` — daily visitor register (check-in/check-out)
- `front_desk_inquiries` — admission inquiries with status pipeline (new → follow_up_pending → interested → admission_confirmed)
- `front_desk_complaints` — complaint tracking with category, priority, and status pipeline

All tables live in `lib/db/src/schema/front-desk.ts`, exported from `lib/db/src/schema/index.ts`.

## DB Push Warning
`pnpm --filter @workspace/db run push` gets blocked by an interactive TTY prompt about adding a unique constraint to `curriculum_subject_teachers`. Use `executeSql` (code_execution sandbox) to create new tables directly with `CREATE TABLE IF NOT EXISTS`.

**Why:** drizzle-kit push fails non-interactively when ANY pending migration requires user confirmation, even for unrelated tables.

## API Routes
Direct-fetch pattern (no codegen). Routes file: `artifacts/api-server/src/routes/front-desk.ts`.
- `GET /api/front-desk/visitors` — filter by ?date, ?search
- `GET /api/front-desk/inquiries` — filter by ?status, ?search
- `GET /api/front-desk/complaints` — filter by ?status, ?category, ?priority, ?search
- `GET /api/front-desk/stats` — dashboard summary counts
- POST / PATCH /:id / DELETE /:id for all three entities
- Complaint numbers auto-generated as CMP-0001, CMP-0002…

## Frontend
- Hub page: `artifacts/school-saas/src/pages/school/front-desk.tsx` (sidebar-nav hub)
- Sub-pages in `artifacts/school-saas/src/pages/school/front-desk/`:
  - `dashboard.tsx` — stats cards + quick action buttons (accepts `onNavigate` prop)
  - `visitors.tsx` — table with check-in/check-out action
  - `inquiries.tsx` — table with inline status dropdown
  - `complaints.tsx` — table with inline status dropdown, auto complaint-number
- Route added at `/front-desk` in `artifacts/school-saas/src/App.tsx`
- Nav entry added in `artifacts/school-saas/src/components/layout.tsx` (school_admin nav, uses ClipboardList icon)
