# Nephra Product Roadmap

_Last updated: 2026-12-02. Status of each feature is in [FEATURE_INVENTORY.md](FEATURE_INVENTORY.md)._

Roadmap buckets:

- **MVP**: needed before Nephra is offered to anyone outside the team
- **Next**: high-value work after the MVP is stable
- **Long-term**: needs MVP foundations first
- **Requires professional review**: can't ship until a qualified reviewer signs off (⚖️)

## Proposed information architecture

The current bottom navigation (Home, Track, Journal, Education, Transplant) becomes six destinations. Existing pages are moved, not rewritten.

| Destination | Contains | Existing pages that move here |
|---|---|---|
| **Today** | Priority task, today's check-in, upcoming appointments, open loops, safety banner | `Dashboard` |
| **My Health** | Measurements, symptoms, labs, medications, dialysis, transplant, documents | `TrackPage`, `LogHistoryPage`, `TransplantRoadmap`, `MedicalDocuments`, medication reminders |
| **Insights** | Trends, KSLS, patterns, explainable insights, unified timeline | `KSLSCard`, trend analyzers, `SymptomPatternAnalyzer` |
| **Care** | Appointment prep, specialists, advocacy workspace, caregiver sharing | `AppointmentScheduler`, AI chat |
| **Access** | Coverage, renewals, administrative log, income documents, barriers | (new) |
| **Support** | Journal, check-ins, education, grief support, crisis resources | `JournalPage`, `EducationHub`, emotional check-ins |

Route changes keep the old paths as redirects so bookmarks still work.

## Phase 0: Foundations (MVP)

| # | Item | Acceptance criteria |
|---|---|---|
| 0.1 | **Authorization on every health-data route** | Every route touching user data returns 401 signed out and 403 for another user's ID. Integration tests cover each router. _(Done 2026-12-02.)_ |
| 0.2 | **Deterministic safety rules, server-side** | A reviewed rule set (BP, symptom keywords, crisis language) runs on the server for metrics, journal, and chat. Crisis language always shows 988 and 911. Works with AI providers off. Unit tests for every rule. ⚖️ _(Built 2026-12-02; clinical review pending.)_ |
| 0.3 | **Single AI gateway** | One module wraps all providers, holds the versioned `NEPHRA_SYSTEM_PROMPT`, validates JSON with zod, logs prompt version and model (no PHI in logs), and has a fallback when a provider fails. Retired model IDs removed. _(Done 2026-12-02.)_ |
| 0.4 | **AI evaluation harness** | The 7 synthetic eval cases in [AI_SAFETY.md](AI_SAFETY.md) run in CI against recorded responses; live runs are manual. _(Built 2026-12-02; recordings are hand-written baselines until the first live run.)_ |
| 0.5 | **Consolidate journal pipelines** | One journal API; the other two routes redirect or are removed. No data loss. |
| 0.6 | **Remove or finish dead code** | Decide on the unmounted community router and the admin/migration tools. |

## Phase 1: Today and adaptive energy (MVP)

| # | Item | Acceptance criteria |
|---|---|---|
| 1.1 | Six-destination navigation _(built 2026-12-02)_ | New nav renders; old routes redirect; keyboard and screen-reader navigable. |
| 1.2 | Energy modes (Essential / Standard / Detailed) _(built 2026-12-02)_ | Stored per user. Essential shows at most 3 items on Today. No streaks or guilt language. |
| 1.3 | Today priority view _(built 2026-12-02)_ | Shows one suggested next step, today's check-in, next appointment, and overdue open loops. |
| 1.4 | Accessibility baseline _(partly done 2026-12-02: reduced motion, contrast, targets on new UI; axe audit pending)_ | `prefers-reduced-motion` respected, 44×44px touch targets, axe checks clean on Today, Track, Journal. |

## Phase 2: Medical intelligence (Next)

| # | Item | Acceptance criteria |
|---|---|---|
| 2.1 | `AIInsight` contract | Every AI insight returns `{summary, evidence: recordId[], missingData, evidenceQuality, suggestedQuestion, safetyFlags}`; UI shows the evidence links. |
| 2.2 | Unified health timeline | One chronological view across metrics, journal, appointments, documents, medications. |
| 2.3 | Appointment preparation | Generates a summary and question list from the last N days of records, each citing evidence. User can edit and print. |
| 2.4 | Labs table and whole-body tracking | Lab values with units and reference ranges supplied by the user or their report, not invented. |
| 2.5 | User correction of insights | "This isn't right" stores a correction; corrected insights are not repeated. |

## Phase 3: Advocacy and access (Next)

| # | Item | Acceptance criteria |
|---|---|---|
| 3.1 | **Open loops** _(built 2026-12-02)_ | Create, assign due date, link to records, mark resolved with outcome. Today shows overdue loops. |
| 3.2 | Healthcare Access Navigator | Coverage records with renewal dates and reminders. No eligibility decisions. |
| 3.3 | Administrative interaction log | Log calls, letters, and portal messages with reference numbers; each can open a loop. |
| 3.4 | Correspondence drafting | Drafts letters from the user's own facts; never invents policy or deadlines; user must edit before export. |
| 3.5 | Document organizer categories | Medical, insurance, agency, financial; uses the existing S3 storage. |

## Phase 4: Caregivers (Long-term)

| # | Item | Acceptance criteria |
|---|---|---|
| 4.1 | Permission-based sharing | Patient invites a caregiver, picks categories, previews what they'll see, and can revoke at any time. Access is logged. |
| 4.2 | Caregiver task coordination | Shared tasks built on open loops. |
| 4.3 | Hospitalization navigator ⚖️ | Checklists and question lists; no clinical recommendations. |

## Requires professional review before launch

| Item | Reviewer needed |
|---|---|
| Safety thresholds and crisis messaging | Nephrologist + mental-health clinician |
| GFR "prediction" wording | Nephrologist |
| Dialysis session and complication tracker | Dialysis nurse or nephrologist |
| Income reporting organizer, after-loss financial navigation | Benefits specialist or attorney |
| Medical decision-support (proxy) workspace, advance care planning | Palliative care clinician + attorney |
| Anticipatory grief and bereavement support | Grief counselor |
| Healthcare barrier detection | Social worker |
| Privacy policy, HIPAA applicability, data retention | Privacy counsel |

## Recommended order

1. Finish Phase 0.1 (authorization sweep + tests) and 0.2 (safety rules). These protect users today.
2. Build **Open loops (3.1)** as the first new feature: small, low-risk, and everything later builds on it.
3. Then Phase 1 (navigation + energy modes), which reorganizes existing pages without rewriting them.
