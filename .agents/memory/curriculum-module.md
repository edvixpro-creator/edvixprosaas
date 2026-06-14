---
name: Curriculum Module Architecture
description: Complete curriculum management module — tables, routes, and frontend hub pattern.
---

## Tables (lib/db/src/schema/curriculum.ts)
6 tables: `curriculumMapsTable`, `curriculumChaptersTable`, `curriculumTopicsTable`,
`lessonPlansTable`, `curriculumResourcesTable`, `topicProgressTable`.
Exported in `lib/db/src/schema/index.ts`.

## API Routes (artifacts/api-server/src/routes/curriculum.ts)
Registered in `routes/index.ts` as `router.use(curriculumRouter)`.
Key prefix patterns: `/curriculum/maps`, `/curriculum/chapters/:id`, `/curriculum/topics/:id`,
`/curriculum/lesson-plans`, `/curriculum/resources`, `/curriculum/progress`,
`/curriculum/analytics` (BEFORE /:id), `/curriculum/ai` (BEFORE /:id), `/curriculum/portal`.
Auth: `requireRole("school_admin","teacher")` per route; delete/approve = `school_admin` only.
Direct fetch pattern (no codegen).

## Frontend Hub (artifacts/school-saas/src/pages/school/curriculum.tsx)
Sidebar-nav hub like accounting.tsx. State: `section` + `drillMap` (for chapters drill-in).
Sub-components in `curriculum/`: overview, maps, chapters, lesson-plans, tracker, resources, reports, ai-assistant.
All use direct fetch (not codegen hooks). Existing hooks (useListClasses, useListSubjects, useListTerms) used for lookups.

**Why:** Follows payroll/accounting direct-fetch pattern for new modules.
**How to apply:** New curriculum endpoints → direct fetch in frontend; existing entity lookups → codegen hooks.

## Nav
Added `{ title: "Curriculum", url: "/curriculum", icon: BookOpen }` to school_admin nav
(after "Examination") and teacher nav. Route: `/curriculum` in App.tsx.
