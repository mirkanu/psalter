# Proposal

## Why

The onboarding tour's last step points at the settings button and tells the visitor they can change views — but it does not say what happens to their place in the psalm when they do. Emily-Kate asked exactly that, after using the beta preview:

> In tour final step: How does this work when use repeats from different view?

The question has no answer to point at, because the behaviour was never written down. It is in the code, it is consistent, and it is exactly what a visitor would want to know: **the position is kept**. On the way back to Music Notes, the visitor is on the same stanza they left.

So the root cause is not a missing sentence in a tour. It is that the sing view's view-change behaviour is undocumented, and the tour's copy is a consequence of that.

## What Changes

- The behaviour becomes explicit: changing the view keeps the visitor's place. The views that show the whole psalm (Lyrics, Legacy, the split layouts) show every verse, so there is no position to keep; the inline Music Notes view is the one that paginates, and the position it had is the position it comes back to.
- The tour's final step says so, in one sentence a visitor can act on, without losing the existing orange highlight on the view switch.
- The behaviour is written down where it can be found — the research doc and `AGENTS.md` — and is kept honest by a probe script that re-measures it.
- The tour's copy is covered by a test, so the answer cannot quietly go missing again.

## Capabilities

### New Capabilities

- `singing/view-change`: what changing the sing view's view does to the visitor's place in the psalm, and what the onboarding tour says about it.

### Modified Capabilities

None.

## Impact

- **`src/components/singing/OnboardingTour.tsx`** — the step list gains the new sentence, and the step's copy gains an optional trailing part so the existing highlighted phrase keeps its orange treatment.
- **`src/components/singing/OnboardingTour.test.tsx`** — a test that the final step says the place is kept.
- **`docs/research/visitor-workflows.md`** — the behaviour, its evidence and its wording.
- **`AGENTS.md`** — one line under the sing view's critical rules.
- **`scripts/probe-view-switch-position.mjs`** — the probe that establishes the behaviour, so it can be re-measured rather than believed.
- **No behaviour change.** The tour says something true; the sing view behaves exactly as it did.

## Out of scope

- **Confirming the copy with Emily-Kate.** The issue asks for that confirmation, and it is a human step: only the operator can put the sentence in front of her. This change provides the sentence, the evidence behind it, and a way to change it in one place if her question turns out to have meant something else — the reading it answers is stated explicitly in the issue's comment, so a different reading is a copy edit, not a rework.
