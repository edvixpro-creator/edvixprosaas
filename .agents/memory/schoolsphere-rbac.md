---
name: SchoolSphere authorization & billing model
description: Durable role/tenant/billing decisions for the school-saas + api-server product, plus testing gotchas.
---

# SchoolSphere authorization & billing

## Role resolution
- A platform_owner viewing a specific school carries `role="school_admin"` for that request via `viewAsRole` (set by the context switcher). It is NOT a separate "owner" role at the route level.
  - **Why:** route guards check `ctx.role`, so RBAC tests and any role-matrix reasoning must account for the platform owner appearing as `school_admin` when a school is active.

## Teacher write-scope (decision)
- Teachers may write attendance/grades ONLY for classes they own (homeroom/class-teacher) or are timetabled to teach (and, for grades, the exam's subject must match their timetable assignment). school_admin (incl. platform owner viewing as admin) bypasses this.
  - **Why:** a school-wide teacher role that can edit any class's marks is a functional authorization failure.
  - **How to apply:** any new teacher-writable academic mutation must gate on the teacher's class/subject assignment, not just role.

## Self-pay gating (decision)
- Online Stripe checkout (BOTH subscription self-pay AND parent fee payment) is gated on the school's `selfPayEnabled` flag; return 403 `{code:"self_pay_disabled"}` when off. Manual mark-paid by the platform owner is always the primary path and is never gated.
  - **Why:** self-pay is opt-in per school; the default billing model is manual.

## Suspension lockout policy (decision)
- A suspended school is blocked from ALL operational endpoints, EXCEPT the school's own subscription billing (view subscription + create checkout), so it can pay to restore access.
  - **Why:** subscription is the only way out of suspension; blocking it would trap the school.
  - **How to apply:** the suspension guard wraps the operational routers; subscription view/checkout endpoints must stay allowlisted (outside the guard). Platform-owner routes are never suspension-gated.

## Stripe billing (decision)
- Two self-pay flows share one Checkout helper: school subscription and per-student fee invoices. They are distinguished ONLY by Checkout `metadata.type` ("subscription" vs "fee").
  - **Why:** a single webhook reconciles both; without correct metadata the webhook cannot tell what was paid.
  - **How to apply:** any new Stripe checkout path must set `metadata.type` plus the IDs the webhook needs (schoolId / invoiceId), or payment will not reconcile.
- The webhook must read the RAW request body (mount its raw body parser BEFORE the global JSON parser) or signature verification fails.
- Stripe is optional: the checkout helper returns `{configured:false, message}` when no secret key is set; callers surface this gracefully instead of erroring.

## Portal & comms read-scope (decision)
- Portal endpoints are role-gated by path prefix (`/teacher/*` → teacher, `/student/*` → student, `/parent/*` → parent); school context + active-school guards alone are not enough.
- Announcement list visibility is filtered per role: school_admin sees all; others see `audience=all`, their own role's audience, or `audience=class` only for classes they teach (class-teacher) / belong to / their children attend.
  - **Why:** returning every school announcement to every member leaks role/class-targeted comms within a tenant.
- Message-thread recipient membership IDs must be validated `eq(schoolId)` (not just `inArray(ids)`) so a caller cannot attach cross-school participants.

## Multi-tenant integrity
- Foreign IDs in mutation payloads (student IDs in attendance/grades, guardian's studentId, fee invoice ownership for parent checkout) must be validated against the active school / the caller's linked children before use — never trust client-supplied IDs across tenants.

## Re-testing auth flows
- First signed-in user becomes platform_owner (assigned when `users` table is empty). To reset for a clean e2e run:
  `psql "$DATABASE_URL" -c "UPDATE memberships SET user_id = NULL; DELETE FROM users;"`
  Always reset again AFTER testing so the real first user becomes platform_owner.
- The seeded demo school ("Greenwood High") is `active`; to exercise the suspension lockout you must set its `subscription_status` to `suspended` first.
