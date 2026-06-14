---
name: Platform-owner route ordering in routes/index.ts
description: School-scoped routers block all requests for platform owners without an active school AND for non-admin roles — portal/curriculum/ptm routers must come before school-scoped routers.
---

## Rule
Any router that serves non-school_admin endpoints (portal routes for teacher/student/parent, curriculum routes, PTM routes, PO-only routes) **must be registered BEFORE `schoolRouter`, `peopleRouter`, `academicsRouter`** in `artifacts/api-server/src/routes/index.ts`.

## Why
`schoolRouter` has `router.use(requireRole("school_admin"))` at its top level with no path prefix. Because Express passes **every request** through every router, this middleware fires for ALL requests including those headed for `/teacher/`, `/student/`, `/parent/`, `/curriculum/`, `/ptm/` — returning 403 before they can reach their actual router.

The safe zone in `routes/index.ts` is immediately after `requireAuth` + `adminRouter`, before `schoolRouter`.

## Current safe registration order (index.ts)
```
router.use(requireAuth);
router.use(adminRouter);
router.use(affiliatesRouter);
router.use(portalsRouter);    // teacher/student/parent portal routes
router.use(curriculumRouter); // per-route role checks (allows teacher)
router.use(ptmRouter);        // allows school_admin + teacher
router.use(academicsRouter);  // GET allows teacher; POST attendance/grades allows teacher
router.use(schoolRouter);     // requireRole("school_admin") wall — MUST be after above
router.use(peopleRouter);
...
```

## How to apply
- New teacher/student/parent portal routes → register their router BEFORE `schoolRouter`
- New modules with per-route requireRole checks (not router-level) → also register before `schoolRouter`
- PO-only modules → also register before `schoolRouter`
- Admin-only modules → can go after `schoolRouter` safely
