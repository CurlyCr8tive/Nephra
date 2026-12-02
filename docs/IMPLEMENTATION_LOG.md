# Nephra Implementation Log

Newest first. Only list work that has been implemented and tested; say how it was verified.

## 2026-12-02

### Planning docs
- Added `PRODUCT_VISION.md`, `FEATURE_INVENTORY.md`, `PRODUCT_ROADMAP.md`, `AI_SAFETY.md`, `DATA_PRIVACY.md`, and this log, based on a repository audit at `5632324`.
- No feature code changed. Next step is owner review of the proposed architecture and first slice.

### Security: closed signed-out access to health data (`5632324`)
- New `server/auth-guards.ts`. Applied to emotional check-ins, AI chat, transplant progress, journal entries, GFR estimate, evidence-health-info, explain-medical-terms, and the whole `/api/ai` router.
- Verified locally: signed-out requests to every affected endpoint return 401; health check returns 200; 30/30 tests pass; build passes.
- Verified in production (2026-12-02): signed-out GET of `/api/emotional-check-in/2`, `/api/ai-chat/2`, `/api/transplant-progress/2` and POST `/api/ai-chat` all return 401; `/api/status/health` returns 200.

### Storage: Railway Bucket replaces Replit object storage (`0abd57a`, `85dc9ce`)
- `server/objectStorage.ts` and `server/objectAcl.ts` rewritten for S3-compatible storage. Uploads proxied through the server; files private and owner-only.
- Deployed. **Not yet verified with a signed-in upload in production.**

### Maintenance
- Dependencies upgraded (zod 4, vite 8, vitest 5, openai 7, drizzle-orm 0.45); Node 22 in Docker and `engines`.
- GitHub Actions CI added: typecheck, tests, build, `npm audit --audit-level=high` (`a84454f`, `d308beb`).
- Git history shrunk; old Replit projects backed up and deleted.
