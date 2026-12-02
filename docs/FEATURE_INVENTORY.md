# Nephra Feature Inventory

_Audit date: 2026-12-02. Based on inspection of the repository at commit `5632324` on `main`._

## Stack (current)

| Layer | Technology |
|---|---|
| Client | React + TypeScript, Vite 8, wouter routing, TanStack Query, Tailwind + shadcn/ui (Radix) |
| Server | Express (TypeScript, bundled with esbuild), Passport session auth, origin-based CSRF |
| Database | Postgres on Neon (`@neondatabase/serverless`), Drizzle ORM, schema in `shared/schema.ts`, ad-hoc migrations in `server/migrate.ts` |
| Storage | S3-compatible bucket (Railway Bucket) via `server/objectStorage.ts` |
| AI | One gateway (`server/ai/gateway.ts`) over Anthropic (`claude-opus-5-5`), OpenAI (`gpt-6-luna`), Gemini (`gemini-3.8-flash`), Perplexity (`sonar`); model IDs in `server/ai/models.ts` |
| Hosting | Railway (Docker, Node 22), auto-deploys from `main` |
| CI | GitHub Actions: typecheck, tests, build, `npm audit --audit-level=high` |
| Tests | Vitest, 30 tests, all for the KSLS calculator |

## Status legend

- ✅ **Working**: implemented and functioning
- 🟡 **Incomplete**: exists but is missing significant parts of the spec
- 🔴 **Broken**: exists but doesn't work correctly
- 🧩 **Partial**: some supporting data or code exists, no real feature
- ⬜ **Not implemented**
- 🔌 **Needs external integration**
- ⚖️ **Needs clinical, legal, or privacy review before launch**

## Part 1: Original 21 improvement areas

| # | Feature | Status | Relevant files | Notes / required changes |
|---|---|---|---|---|
| 1 | Today dashboard | 🟡 | `pages/Dashboard.tsx`, `WelcomeCard`, `HealthStatusCard`, `KSLSCard`, `AICompanionCard` | Exists as a card dashboard. No priority task, no energy mode, no open loops. |
| 2 | Health tracking | ✅ / 🟡 | `pages/TrackPage.tsx` (1,849 lines), `health_metrics` table, `health-log-router.ts` | BP, pulse, hydration, pain, stress, fatigue, GFR, creatinine. No labs table, no medication-adherence log, no dialysis fields. TrackPage needs splitting. |
| 3 | Whole-body health | ⬜ | (none) | No cardiovascular, bone/mineral, anemia, neuropathy, or cognitive tracking. |
| 4 | Longitudinal AI | 🧩 | `EnhancedTrendAnalysis`, `KSLSTrendsAnalyzer`, `HealthTrendsCard`, GFR trend columns | Trend math exists for GFR/KSLS. No cross-record AI analysis with citations. |
| 5 | Pattern recognition | 🟡 | `SymptomPatternAnalyzer.tsx`, `nlp-service.ts` | Pattern UI exists, client-side. No evidence references or user correction. |
| 6 | Explainable AI | ⬜ | (none) | No `AIInsight` contract; AI responses are free text without supporting record IDs. |
| 7 | Specialist navigation | 🧩 | `users.nephrologist`, `users.otherSpecialists`, `AppointmentScheduler` | Stores specialist names; no referral-discussion suggestions. |
| 8 | Medical translator | ✅ | `POST /api/explain-medical-terms`, `/api/ai/explain-terms` | Works. Should move to the structured insight contract and cite sources. |
| 9 | Appointment preparation | 🟡 | `AppointmentScheduler.tsx`, `medical_appointments` table | Scheduling and reminders only; no question/summary generation. |
| 10 | AI journal | ✅ | `JournalPage.tsx`, `journal-service.ts`, `enhanced-journal-service.ts`, `journal_entries` | Works; AI analysis and follow-ups. Three overlapping journal pipelines (`/api/ai/journal`, `/api/enhanced-journal`, `/api/journal-entries`) should be consolidated. |
| 11 | Unified timeline | ⬜ | (none) | No cross-category event model. `LogHistoryPage` lists metric logs only. |
| 12 | Caregiver mode | ⬜ | (none) | No caregiver accounts, roles, or permissions. |
| 13 | Transplant journey | ✅ | `TransplantRoadmap.tsx`, `transplant_steps`, `user_transplant_progress` | Works. Signed-out access fixed 2026-12-02. |
| 14 | Education center | ✅ | `EducationHub.tsx`, `education_resources`, Perplexity/RSS news | Works; not yet personalized to stage/modality. |
| 15 | Safety system | 🔴 ⚖️ | `HealthMetricAlert.tsx`, `HealthAlertPopup.tsx`, `health-alerts-router.ts` | Only two BP thresholds (>180/120, >160/100), client-side. No symptom rules, no crisis (988) guidance, not professionally reviewed, not enforced server-side. |
| 16 | KSLS | ✅ | `server/utils/ksls-calculator.ts` (+30 tests), `ksls-router.ts`, `docs/KSLS*.md` | Works and is tested. Must stay free of administrative/access factors. |
| 17 | UI redesign | 🟡 | `components/ui/*`, Tailwind config | shadcn design system in place; not a calm, nonclinical visual language yet. |
| 18 | Accessibility (WCAG 2.2 AA) | 🟡 | 13 files use ARIA attributes | No `prefers-reduced-motion` support, no audit done, touch-target sizes unverified. |
| 19 | Data privacy | 🔴 ⚖️ | `auth.ts`, `routes.ts`, `auth-guards.ts` | Signed-out read/write of check-ins, AI chats, and transplant progress was open until 2026-12-02 (fixed). See [DATA_PRIVACY.md](DATA_PRIVACY.md) for remaining gaps. |
| 20 | AI architecture | ✅ | `server/ai/` (gateway, models, system prompt, schemas, providers, evals) | Single gateway with shared versioned prompt, zod validation, fallback, and content-free logs (2026-12-02). Still missing: shared context-retrieval layer and the `AIInsight` contract (Phase 2.1). |
| 21 | Testing | 🟡 | `*.test.ts` (203 tests), CI | Auth, safety rules, open loops, preferences, registration, AI gateway, and AI evals are tested. No accessibility or UI tests yet. |

## Part 2: New modules

| Feature | Status | Notes |
|---|---|---|
| Healthcare Access Navigator (coverage + renewals) | 🧩 | Only `users.insuranceProvider` / `insurancePolicyNumber` exist. |
| Administrative interaction log | ⬜ | |
| Income reporting organizer | ⬜ ⚖️ | Must never determine countable income. |
| Advocacy contacts | 🧩 | Specialist/coordinator fields on `users` only. |
| Document organizer | 🟡 | `MedicalDocuments.tsx` + new S3 storage; medical documents only, no categories for agency/financial docs. |
| Patient Advocacy Workspace (correspondence) | ⬜ | |
| Open-loop management | ✅ | Built 2026-12-02: `/loops` page, dashboard card, `/api/open-loops`. Links to other records (`sourceType`/`sourceId`) exist in the schema but aren't used in the UI yet. |
| Healthcare barrier detection | ⬜ ⚖️ | |
| Hospitalization and critical-care navigator | ⬜ ⚖️ | |
| Medical decision-support workspace (proxy) | ⬜ ⚖️ | |
| Advance care planning and donation education | ⬜ ⚖️ | |
| Dialysis session and complication tracker | ⬜ ⚖️ | The word "dialysis" appears only in education and AI prompts. |
| Caregiver coordination workspace | ⬜ | Depends on caregiver permissions (#12). |
| Anticipatory grief and bereavement support | ⬜ ⚖️ | |
| After-loss financial navigation | ⬜ ⚖️ | |
| Adaptive energy modes (Essential/Standard/Detailed) | ✅ | Built 2026-12-02; applies to Today. Other pages don't adapt yet. |
| Six-destination navigation (Today/My Health/Insights/Care/Access/Support) | ✅ | Built 2026-12-02. Hubs group existing pages. |

## Existing features not in the plan

| Feature | Status | Notes |
|---|---|---|
| Emotional check-ins | ✅ | `EmotionalCheckInCard`, `emotional_check_ins`. Feeds pillar 6. |
| Medication reminders | ✅ | `MedicationReminder.tsx`, `medication_reminders`. |
| GFR estimation | ✅ ⚖️ | `GFRPredictionCard`, `/api/estimate-gfr`. "Prediction" wording needs clinical review. |
| Kidney news feed | ✅ | Perplexity + RSS + PubMed. |
| Community forum / support groups / DMs | 🔴 | Tables and `community-router.ts` exist, but the router is **not mounted**; dead code. Decide: remove or finish (moderation needed). |
| Admin tools / data migration buttons | 🟡 | `AdminPage`, `AdminTools`, `DataMigrationButton`; legacy from the Supabase migration. Review whether admin routes are access-controlled. |
| Demo login / portfolio demo | 🟡 | `/api/login-demo`, `utils/portfolioDemo.ts`. Make sure demo data never mixes with real users. |

## Smallest useful next improvement

**Open-loop management** (Roadmap Phase 3, item 1). Why:

- It needs one new table and no external integrations.
- Every later module (access, advocacy, caregiver, hospitalization) creates open loops, so it's the shared backbone.
- It has low clinical risk and directly delivers the "closed-loop care navigation" differentiator.
