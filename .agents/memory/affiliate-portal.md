---
name: Affiliate Portal architecture
description: Standalone affiliate self-service portal at /affiliate-portal/; Clerk auth, self-service API routes, qrcode.react quirk
---

## Architecture
- Artifact: `artifacts/affiliate-portal`, port 21740, BASE_PATH=/affiliate-portal/
- React+Vite+Clerk (same Clerk instance as school-saas)
- API proxy: `/api` → `localhost:8080` in vite.config.ts

## Critical: DO NOT use @clerk/themes in affiliate-portal
`@clerk/themes@2.4.57` pulls in `@clerk/shared@3.47.7` while `@clerk/react@6.7.3` needs `@clerk/shared@4.15.0`. The two conflicting versions crash ClerkProvider with "Cannot read properties of null (reading 'useEffect')". Remove `appearance={{ baseTheme: shadcn }}` and don't import from `@clerk/themes`.

**Why:** Two @clerk/shared versions break the internal React singleton check inside ClerkProvider.

## Self-service API routes
All `/api/affiliate/me*` routes are in `artifacts/api-server/src/routes/affiliates.ts`, registered after `requireAuth` in routes/index.ts (line 36). No school context needed — routes look up affiliate by `ctx.user.email`.

Auth flow: not signed in → 401, signed in but no affiliate record → 404, affiliate not approved → 403 with `{ error, status }` in body.

## DB
`affiliateLeadsTable` in `lib/db/src/schema/affiliates.ts`. Created directly via executeSql (no db push needed for this table).

## Packages
- `qrcode.react` must be installed in affiliate-portal for the referral page (QRCodeCanvas component)
