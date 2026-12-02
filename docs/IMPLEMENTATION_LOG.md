# Nephra Implementation Log

Newest first. Only list work that has been implemented and tested; say how it was verified.

## 2026-12-02

### Phase 0.1 + 0.2: authorization sweep and server-side safety rules
- **Auth sweep:** checked every route in `server/`. Two more gaps fixed:
  - `POST /api/log-health` accepted a user id from the request body when signed out. It now requires sign-in and always uses the signed-in user.
  - `POST /api/education-resources` let anyone create education content. It now requires an admin (`requireAdmin`, ids in `ADMIN_USER_IDS`; unset means nobody).
- **Session secret:** `server/auth.ts` falls back to a secret that is public in the repo. Production now logs an error at startup if `SESSION_SECRET` is missing. Not yet confirmed whether Railway sets it.
- **Integration tests** (`server/auth-routes.test.ts`): 32 data routes return 401 signed out; reads of another user's records return 403; owners are allowed; body user-id spoofing returns 403. Database, storage, and Supabase are mocked; no real data.
- **Safety rules** (`shared/safety-rules.ts`, `server/safety-middleware.ts`): deterministic rules run on every POST/PUT/PATCH under `/api`, for crisis language (988 + 911), urgent symptoms, and the existing BP/GFR/hydration thresholds. Results go in the `X-Nephra-Safety` header and a `safetyFlags` field, including on error responses, so they work when AI fails. The client (`lib/safetyEvents.ts`, `components/SafetyGuidance.tsx`) shows a dialog for crisis/urgent and a toast for warnings on every page. Rules are **pending clinical review**.
- Verified: typecheck, 115/115 tests, build.

### Earlier on 2026-12-02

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
