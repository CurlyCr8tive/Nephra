# Nephra To-Do

Deferred work to come back to. Newest additions at the top of each section. When an item is done, move it to [IMPLEMENTATION_LOG.md](IMPLEMENTATION_LOG.md).

## Deferred: come back to these

### 1. Accessibility audit (WCAG 2.2 AA)
_Added 2026-12-02. Roadmap item 1.4 is only partly done (reduced motion, primary contrast, targets on new UI)._

- [ ] Run axe (or Lighthouse) on every page: Today, My Health, Insights, Care, Access, Support, Track, Journal, Education, Transplant, Documents, Open Loops, Profile, Auth
- [ ] Keyboard-only pass: every control reachable, visible focus, logical order, dialogs trap and return focus
- [ ] Screen reader pass: VoiceOver (iPhone) and TalkBack (Android) on the main flows (log readings, journal, open loops, safety dialog)
- [ ] Six-item bottom nav at 320px width: labels readable, nothing clipped
- [ ] Touch targets ≥ 44×44px on older pages (TrackPage, ProfilePage, JournalPage use smaller controls)
- [ ] Color contrast in dark mode (`--primary` in `.dark` is still 54% lightness) and on amber/sky status cards
- [ ] Form labels and error messages announced on Track, Profile, Auth
- [ ] Charts: text alternative or data table for each trend chart
- [ ] Text resize to 200% without loss of content
- [ ] Record results and fixes in IMPLEMENTATION_LOG.md

### 2. Clinical review of safety rules
_Added 2026-12-02. Rules are live but marked "pending clinical review" in code._

- [ ] Find reviewers: a nephrologist (or nephrology nurse) for the metric and symptom rules, and a mental-health clinician for the crisis-language rule and messaging
- [ ] Give them a plain-language export of `shared/safety-rules.ts`: every threshold, every text pattern, and every message shown to users
- [ ] Questions to answer:
  - Are the BP thresholds (>180/120 urgent, >160/100 high, <90/60 low) right for CKD, dialysis, and transplant patients?
  - Should GFR < 15 and low hydration be warnings, and is the hydration wording safe for people on fluid restrictions?
  - Is the urgent-symptom list missing anything kidney-specific (e.g. high potassium symptoms, fever after transplant, signs of fistula/graft infection)?
  - Is the crisis wording appropriate, and is showing 988 on negated statements ("I'm not suicidal") acceptable?
  - Which false positives are acceptable, and which false negatives are not?
- [ ] Apply their changes, bump `SAFETY_RULES_VERSION`, update `shared/safety-rules.test.ts`
- [ ] Record reviewer role (not name, unless they agree) and date in AI_SAFETY.md, and remove "pending clinical review" only after sign-off
- [ ] Also review the existing GFR "prediction" wording (`GFRPredictionCard`)
- [ ] Also review the Education → Treatments text updated 2026-12-03 (SGLT2 inhibitors, finerenone, GLP-1 medicines, CKD complications, the five kidney-failure options) in `client/src/pages/EducationHub.tsx`

## Other open items

- [ ] **Signed-in production tests** (never tried signed in): file upload on Medical Documents; open loops add/edit/close; six-section nav and energy modes on a phone.
- [ ] **Dependabot alerts:** turn on in GitHub → Settings → Code security.
- [ ] **Education "Save" buttons don't save.** They show "saved to your resources" but store nothing. Either build saving or remove the buttons.
- [ ] **Re-check education links** every few months: `server/news.test.ts` covers the news logic, not the external pages. kidney.org and kidneyfund.org reorganized their sites in 2026.
- [ ] Decide on the unmounted community router and the legacy admin/migration tools (Roadmap 0.6).
- [ ] Consolidate the three journal APIs (Roadmap 0.5).
