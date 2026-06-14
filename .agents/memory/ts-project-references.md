---
name: TS project references & stale dist
description: Why cross-package imports show "has no exported member" in this pnpm monorepo
---
In this monorepo, libs (e.g. `lib/db`, `lib/api-zod`) are composite TS projects with `emitDeclarationOnly` + `outDir: dist`. Consumers (e.g. `artifacts/api-server`) reference them via `references` in tsconfig, so TypeScript resolves their types through the built `dist/*.d.ts`, NOT the live `src`.

**Symptom:** `tsc --noEmit` on a consumer reports `Module '"@workspace/db"' has no exported member 'fooTable'` even though `src` clearly exports it.

**Why:** `dist/` holds stale declarations from an earlier scaffold (before new schema/tables were added). Project references trust the stale dist.

**How to apply:** After editing a referenced lib's source, rebuild its declarations before typechecking consumers: `pnpm exec tsc --build lib/db lib/api-zod`. The dev/build workflow may also do this, but manual typecheck won't.
