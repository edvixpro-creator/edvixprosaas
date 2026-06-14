---
name: Student advance search pattern
description: How the collapsible Advance Search panel is implemented across 4 student pages
---

All 4 pages (active, admissions, withdrawals, old) share this pattern:

**State vars added to each page component:**
- advSearchOpen, advGender, advFromDate, advToDate, advGuardian
- active.tsx also has advClass (since it has no class selector in main bar)

**Advance Search button:** teal outline, toggles advSearchOpen, highlights when open.

**Panel:** rendered conditionally below the filter bar — grid of selects/inputs for gender, guardian, date range.
Clear Filters button resets all adv* states.

**filtered useMemo:** applies adv* filters before the text search term.
Date comparison: `s.enrolledAt >= advFromDate` and `s.enrolledAt <= advToDate + "T23:59:59.999Z"`.

**Why:** enrolledAt is ISO datetime; date inputs give YYYY-MM-DD; appending time ensures full-day inclusivity for the "to" bound.
