---
name: Student photoUrl full-stack
description: How photoUrl is wired from DB to frontend across the student module
---

photoUrl was added as a nullable text column to studentsTable.

**Stack touch-points (must update all when changing):**
1. `lib/db/src/schema/people.ts` — `photoUrl: text("photo_url")`
2. `lib/api-spec/openapi.yaml` — Student + StudentInput schemas
3. Run codegen: `pnpm --filter @workspace/api-spec run codegen`
4. `artifacts/api-server/src/routes/people.ts` — serializeStudent select, list select, insert, update
5. `artifacts/school-saas/src/pages/school/students/student-status.ts` — toStudentInput()
6. Frontend forms (StudentForm in active.tsx, SimpleEditForm in admissions.tsx) — Photo URL text input

**Display:** `StudentAvatar` component in `student-avatar.tsx` — img if photoUrl, UserRound (pink) for Female, User (blue) otherwise.

**Why:** photoUrl is nullable; empty string must be converted to null before saving.
