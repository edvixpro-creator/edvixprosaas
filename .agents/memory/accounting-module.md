---
name: Accounting Module Architecture
description: Double-entry accounting module — tables, API routes, frontend structure, and key quirks.
---

## Tables (lib/db/src/schema/accounting.ts)
- `coaTable` — chart of accounts (code, name, type, subType, normalBalance, openingBalance)
- `bankAccountsTable` — bank/cash accounts linked to COA
- `vouchersTable` — voucher headers (JV/PV/RV/CPV/CRV/BPV/BRV, status: draft/posted/void)
- `voucherLinesTable` — double-entry lines (debit, credit per account per voucher)
- `budgetsTable` — budget by account and fiscal year

## API Routes (artifacts/api-server/src/routes/accounting.ts)
- Registered via `router.use(accountingRouter)` in index.ts
- **Critical**: `POST /accounts/seed` MUST be before `PATCH /accounts/:id` (else "seed" is treated as :id)
- Reports at `/api/accounting/trial-balance`, `/profit-loss`, `/balance-sheet`, `/cash-flow`, `/general-ledger`, `/dashboard`
- `computeBalances(schoolId, fromDate?, toDate?)` is shared helper for all reports
- Balance = openingBalance + (debit - credit) for normalBalance="debit" accounts; reversed for "credit"

## Frontend (artifacts/school-saas/src/pages/school/)
- Hub: `accounting.tsx` — left sidebar nav + content routing via useState section
- Sub-pages in `accounting/` dir: dashboard, coa, banks, vouchers, reports, budget, audit
- All use direct fetch (no codegen hooks)
- Reports page uses `initialTab` prop — hub passes active section directly for deep-linking

## Seed Data
- 50 accounts via `POST /api/accounts/seed` — runs only if 0 existing accounts
- COA types: ASSET (1xxx), LIABILITY (2xxx), EQUITY (3xxx), INCOME (4xxx), EXPENSE (5xxx)
- Cash/Bank accounts use subType="Cash" or "Bank" — cash flow report filters by these subTypes

## lib/db Export Pattern
- lib/db exports TypeScript source directly (no build step — `"exports": { ".": "./src/index.ts" }`)
- esbuild in API server resolves TS directly at build time
- tsc typecheck may show "Module has no exported member" but API builds and runs correctly
- After adding new tables: run `cd lib/db && pnpm run push-force` to push schema

**Why:** Esbuild bundles the workspace package's TS source directly; tsc's type resolution differs but doesn't affect runtime.
