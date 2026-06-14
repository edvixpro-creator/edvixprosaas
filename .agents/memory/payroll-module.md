---
name: Payroll module architecture
description: Architecture decisions, route ordering, and patterns for the Payroll & Security Hold module at /payroll.
---

## Structure
- Main hub: `artifacts/school-saas/src/pages/school/payroll.tsx` — 7-tab Tabs component importing 7 sub-components.
- Sub-components: `payroll/dashboard.tsx`, `processing.tsx`, `salary-structure.tsx`, `security-holds.tsx`, `loans-advances.tsx`, `settlement.tsx`, `reports.tsx`.
- All sub-components use direct `fetch('/api/...')` + React Query `useQuery`/`useMutation` (no codegen), since new tables aren't in the openapi spec.

## DB Tables Added (lib/db/src/schema/modules.ts)
- `payrollRecordsTable` — extended with grossSalary, holdDeduction, loanDeduction, advanceDeduction, presentDays, attendanceDays, reviewedAt, approvedAt.
- New: `salaryStructuresTable`, `securityHoldsTable`, `holdLedgerTable`, `loansTable`, `settlementsTable`, `payrollAuditTable`.
- `boolean` must be imported from drizzle-orm/pg-core (was missing initially).

## API Route Ordering (Critical)
- `POST /payroll/bulk-generate` MUST be registered BEFORE `PATCH /payroll/:recordId` and other `/:recordId` routes in Express, otherwise `/bulk-generate` matches as a recordId.
- Same pattern: specific named paths before wildcard `:id` params.

## New API Endpoints (artifacts/api-server/src/routes/modules.ts)
- `PATCH /payroll/:id/status` — advance workflow (draft→reviewed→approved→paid), auto-sets timestamps.
- `POST /payroll/bulk-generate` — generates records from active salary structures for a month.
- Full CRUD for: `/salary-structures`, `/security-holds`, `/loans`, `/settlements`.
- `POST /security-holds/:id/release` — partial or full hold release, creates hold ledger entry.
- `POST /loans/:id/pay-installment` — reduces remaining balance, auto-settles when balance hits 0.
- `GET /hold-ledger` — filterable by staffId/holdId.
- `GET /payroll-audit` — filterable by staffId, limit 200.
- All new routes auto-insert payrollAuditTable entries for financial actions.

## Payroll Workflow
Status: draft → reviewed → approved → paid
Each transition sets the corresponding timestamp (reviewedAt, approvedAt, paidAt).

## Why direct fetch (not hooks)
New tables aren't in the openapi spec (lib/api-spec), so orval hasn't generated hooks for them. Adding them to the spec + running codegen would be the right long-term approach but requires spec updates. Direct fetch with useQuery works perfectly and avoids codegen barrel-collision issues.
