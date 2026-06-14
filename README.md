# SchoolSphere

A multi-tenant school management SaaS built with the PERN stack (PostgreSQL, Express, React, Node). A platform owner onboards schools and manages billing; each school's admins, teachers, students, and parents log into one role-aware app to run day-to-day operations.

---

## Features

**Platform Owner**
- Onboard and manage schools, users, and subscriptions
- Affiliate marketing program with commission tracking and payouts
- Marketing resources management

**School Administration**
- Student, staff, and guardian management with photo uploads
- Class, section, subject, and academic term configuration
- Student promotion between academic years

**Academic Operations**
- Attendance tracking for students and staff
- Exam management — tests and term exams with class/section/subject filters
- Marks entry with AI-generated teacher remarks
- Grade configuration and report cards
- Timetable builder
- Curriculum management (books, chapters, topics)

**Finance**
- Fee management — fee heads, invoices, family billing, security deposits
- Optional Stripe integration for online payments
- Payroll management for staff

**Communication & Admin**
- Announcements and messaging
- Parent–Teacher Meeting (PTM) scheduling and reports
- Front Desk — visitor register, admission inquiries, complaints
- School-wide dashboard and analytics

---

## Tech Stack

| Layer | Technology |
|---|---|
| Runtime | Node.js 24, TypeScript 5.9 |
| Monorepo | pnpm workspaces |
| API | Express 5 |
| Auth | Clerk (cookie-based, multi-role) |
| Web apps | React 19 + Vite + Wouter + TanStack Query + shadcn/ui + Tailwind CSS |
| Database | PostgreSQL + Drizzle ORM |
| Payments | Stripe (optional) |
| AI | OpenAI API (optional — exam remarks) |
| API contract | OpenAPI 3 spec → Orval codegen (React Query hooks + Zod schemas) |

---

## Project Structure

```
.
├── artifacts/
│   ├── api-server/          # Express API (auth, all routes, DB access)
│   ├── school-saas/         # Main web app (platform owner + all school roles)
│   ├── affiliate-portal/    # Affiliate partner portal
│   └── edvixpro-landing/    # Public marketing landing page
├── lib/
│   ├── api-spec/            # OpenAPI 3 spec (source of truth) + Orval config
│   ├── api-client-react/    # Generated: React Query hooks (do not edit)
│   ├── api-zod/             # Generated: Zod schemas (do not edit)
│   └── db/                  # Drizzle schema, migrations, DB client
└── scripts/                 # Post-merge and utility scripts
```

---

## Getting Started

### Prerequisites

- Node.js 24+
- pnpm 9+
- PostgreSQL database (Neon, Supabase, Railway, or self-hosted)
- Clerk account — [clerk.com](https://clerk.com)

### 1. Clone and install

```bash
git clone https://github.com/your-username/schoolsphere.git
cd schoolsphere
pnpm install
```

### 2. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in at minimum:

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string |
| `CLERK_SECRET_KEY` | Yes | From Clerk dashboard → API Keys |
| `CLERK_PUBLISHABLE_KEY` | Yes | From Clerk dashboard → API Keys |
| `VITE_CLERK_PROXY_URL` | Yes | Public URL of your API server (used by the web apps) |
| `STRIPE_SECRET_KEY` | No | Enables online payments |
| `AI_INTEGRATIONS_OPENAI_API_KEY` | No | Enables AI exam remarks |

### 3. Push the database schema

```bash
pnpm --filter @workspace/db run push
```

### 4. Run in development

Start the API server and web app in two separate terminals:

```bash
# Terminal 1 — API server (default: port 8080)
PORT=8080 pnpm --filter @workspace/api-server run dev

# Terminal 2 — Main web app
PORT=3000 BASE_PATH=/ \
  VITE_CLERK_PUBLISHABLE_KEY=pk_test_... \
  VITE_CLERK_PROXY_URL=http://localhost:8080 \
  pnpm --filter @workspace/school-saas run dev

# Optional — Affiliate portal
PORT=3001 BASE_PATH=/ \
  VITE_CLERK_PUBLISHABLE_KEY=pk_test_... \
  VITE_CLERK_PROXY_URL=http://localhost:8080 \
  pnpm --filter @workspace/affiliate-portal run dev
```

Open [http://localhost:3000](http://localhost:3000). The first user who signs up automatically becomes the **platform owner**.

### 5. Seed demo data (optional)

```bash
pnpm --filter @workspace/api-server run build
node artifacts/api-server/dist/seed.mjs
```

---

## Development Workflow

### Regenerate API client after changing the OpenAPI spec

```bash
# Edit lib/api-spec/openapi.yaml, then:
pnpm --filter @workspace/api-spec run codegen
```

This regenerates both `lib/api-client-react` (React Query hooks) and `lib/api-zod` (Zod validation schemas). **Never edit the generated files directly.**

### Typecheck all packages

```bash
pnpm run typecheck
```

### Build all packages

```bash
pnpm run build
```

---

## Architecture Notes

- **Single role-aware app** — one React app renders different navigation and pages based on the active role returned by `/api/me`. No separate builds per role.
- **First user = platform owner** — the first account created is automatically the platform owner. All other users gain access via memberships linked by email.
- **Context switching** — platform owners can switch into any school's admin view from the header. Multi-membership users pick their active school/role from a switcher.
- **API contract is the source of truth** — all client hooks and server-side Zod validators are generated from `lib/api-spec/openapi.yaml`.
- **Stripe is optional** — the fee module works without Stripe. When `STRIPE_SECRET_KEY` is not set, the checkout UI shows a graceful notice instead of failing.

---

## Environment Variables Reference

See [`.env.example`](.env.example) for the full list with descriptions.

---

## License

MIT
