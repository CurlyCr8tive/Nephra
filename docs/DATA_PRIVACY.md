# Nephra Data Privacy

_Last updated: 2026-12-02. This is an engineering document, not a privacy policy or legal opinion. Whether HIPAA or state health-privacy laws apply needs privacy counsel._

## What Nephra stores

| Category | Tables / storage | Sensitivity |
|---|---|---|
| Account | `users` (username, email, password hash, demographics) | High |
| Clinical | `health_metrics`, `medical_appointments`, `medication_reminders`, transplant progress, GFR/KSLS values, kidney type and stage | Very high |
| Emotional | `journal_entries`, `emotional_check_ins`, AI chat history | Very high |
| Care team | `users.nephrologist`, `primaryCareProvider`, `otherSpecialists`, transplant coordinator | High (third-party data) |
| Insurance | `users.insuranceProvider`, `insurancePolicyNumber` | High |
| Documents | S3 bucket `uploads/<uuid>`, private by default, owner-only ACL in object metadata | Very high |

Clinical, access/administrative, and emotional data are kept in separate tables and must stay separately shareable.

## Where data goes

| Destination | What is sent |
|---|---|
| Neon Postgres | Everything above |
| Railway Bucket (S3-compatible) | Uploaded files |
| OpenAI, Anthropic, Google, Perplexity | Journal text, chat messages, metric values, and term lists for AI features |
| Railway logs | Request logs; must not contain health data |

No business associate agreements (BAAs) are known to be in place with any of these providers. Until that is resolved, Nephra should not be marketed as HIPAA-compliant.

## Incident: signed-out access to health data (fixed 2026-12-02)

- **What:** Anyone without signing in could read and write emotional check-ins (including free-text notes), AI chat history, and transplant progress for any user ID, and call several AI endpoints.
- **Found:** During this audit, by probing production endpoints while signed out.
- **Fixed:** Commit `5632324` added `server/auth-guards.ts` (`requireAuth`, `requireUserId`, `enforceBodyUserId`) and applied them to the affected routes and to all of `/api/ai/*`. Writes now always use the signed-in user's ID.
- **Verified:** Local probes return 401 signed out. Production verification is recorded in [IMPLEMENTATION_LOG.md](IMPLEMENTATION_LOG.md).
- **Follow-up:** Server logs from before the fix can't show whether the endpoints were accessed by anyone else. Consider whether users need to be told; that is a legal question.

## Required controls

| Control | Status |
|---|---|
| Every user-data route requires auth and checks ownership | ✅ Swept 2026-12-02 |
| Integration tests for 401/403 on every router | ✅ `server/auth-routes.test.ts` |
| `SESSION_SECRET` set in production (fallback is public) | ⚠️ Confirm in Railway |
| Status endpoints (`/api/status/*`) expose provider/DB status signed out | 🟡 Low risk; consider restricting |
| Uploaded files private, owner-only | ✅ |
| Session cookies `httpOnly`, `secure`, `sameSite` | Verify |
| CSRF origin check | ✅ |
| Minimum-necessary data sent to AI providers; no IDs or policy numbers | ⬜ |
| No health data in logs | 🟡 AI gateway logs no content, and debug logs that printed journal text and follow-up questions were removed (2026-12-02). Other `console.log` calls not yet audited. |
| Data export (user can download everything) | ⬜ |
| Account and data deletion, including S3 files | ⬜ |
| Caregiver sharing: explicit, previewable, revocable, logged | ⬜ (Phase 4) |
| Encryption at rest | Provided by Neon and Railway; confirm |
| Retention policy | ⬜ Needs counsel |
| Synthetic data only in repo, tests, and eval fixtures | ✅ Policy; enforce in review |

## Rules for contributors

- Never commit real patient information, correspondence, credentials, API keys, or identifying medical records.
- Use synthetic fixtures for tests and AI evaluations.
- No destructive database migrations without explicit approval from the project owner.
- New routes that touch user data must use `requireAuth` / `requireUserId` from `server/auth-guards.ts`.
