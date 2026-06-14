---
name: Fee Module v2 Architecture
description: Comprehensive fee module rebuild — DB schema extensions, new pages, hook signatures, route count.
---

## DB Schema Extensions (fee_heads table)
Added to `lib/db/src/schema/fees.ts` feeHeadsTable:
- `feeType` text default "monthly" (monthly/one-time/annual/quarterly)
- `isRefundable` boolean default false
- `isSecurity` boolean default false
- `taxApplicable` boolean default false

Zod schemas updated in `lib/api-zod/src/generated/api.ts` for ListFeeHeadsResponseItem, CreateFeeHeadBody, UpdateFeeHeadBody, UpdateFeeHeadResponse.

## New Pages Built
- `fees/fee-heads.tsx` — full CRUD with property toggles (isActive, isRefundable, isSecurity, taxApplicable)
- `fees/security-deposits.tsx` — tracks advance payments as security deposits
- `fees/family.tsx` — family-wise fee management with accordion per guardian

## Hook Signatures (important)
- `useCollectFamilyFees` → mutateAsync({guardianId: string, data: {...}})
- `useCreateFeeAdvancePayment` → mutateAsync({data: {...}})
- `useRecordFeePayment` → mutateAsync({invoiceId: string, data: {...}})

## Payment Methods (challan.tsx)
METHODS is now an array of objects: `{value, label, icon}` — not plain strings.
Values: cash, bank, jazzcash, easypaisa, credit_card, cheque, online

## Route Count
22 fee routes in App.tsx, 24 fee sidebar items in layout.tsx.

**Why:** User requested comprehensive SaaS-level fee module replacement per spec covering 15 sections including family-wise management, security deposits, multiple payment methods (JazzCash/Easypaisa).

**How to apply:** When adding new fee pages, follow the fee-heads.tsx pattern. Keep METHODS as objects. Always use `getCtx(req)` + `requireSchool` in API routes.
