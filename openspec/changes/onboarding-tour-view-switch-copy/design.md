# Design

## Context

**The question.** Emily-Kate, after using the beta preview: *"How does this work when use repeats from different view?"* The issue transcribes the report and reads "use repeats" as the verse repeats — that is, the visitor's position — and notes that this reading needs confirming with her before the copy is written. This change proceeds on that reading and says so explicitly, so a different reading is a copy edit.

**What the sing view does.** The sing view has six views: Legacy, Music Notes (inline staff), the split staff layout, the solfège layouts, and Lyrics Only. The inline Music Notes view is the only one that paginates: `staffPaginationActive = viewMode === 'staff' && !showOriginal` (`src/components/singing/SingingView.tsx`), and the pagination state lives in `SingingView` as `stanzaPage`, which is passed to `NotationRenderer` as a controlled prop. The number of pages is derived from the tune's stanzas (`CYCLES_PER_PAGE = 3`), not from the view, so the page count does not change when the view changes.

The view-change effect in `SingingView` (`prevViewModeRef`) resets the *audio* state when the view changes — the mini-bar closes in Lyrics Only, and the player closes on entering or leaving Legacy. It does not touch `stanzaPage`. The only thing that can move the position is `NotationRenderer`'s clamp, which fires when the page count shrinks — and the page count does not depend on the view.

**Measured** on the preview at 390×844, with `scripts/probe-view-switch-position.mjs` (2026-12-18):

| Psalm | On arrival | After moving on | In Lyrics Only | Back in Music Notes |
|---|---|---|---|---|
| 1 | Stanza 1 / 2 | Stanza 2 / 2 | — (no position shown) | **Stanza 2 / 2** |
| 23 | Stanza 1 / 2 | Stanza 2 / 2 | — (no position shown) | **Stanza 2 / 2** |
| 119 | Stanza 1 / 2 | Stanza 2 / 2 | — (no position shown) | **Stanza 2 / 2** |

**The tour's copy today** (`INITIAL_STEPS`, target `view-controls`):

> Open settings to access the study guide or **(new feature!) change views to Music Notes or Lyrics Only**

The highlighted phrase is rendered in orange — a deliberate choice (Phase 21, D-04) to draw the eye to the new feature, and the reason the copy is a `{ pre, highlight }` pair rather than a plain string.

## Goals / Non-Goals

**Goals:**

- Answer the question in the tour, in one sentence a visitor can act on.
- Keep the existing orange highlight exactly as it is.
- Write the behaviour down where a developer will find it, so the tour's sentence has something to point at.
- Make the answer testable, so it cannot quietly go missing.

**Non-Goals:**

- Changing what the sing view does. The behaviour is right; it was only unstated.
- Changing the tour's structure, its steps, its trigger conditions or its localStorage flags.
- Confirming the copy with Emily-Kate — a human step, and the reading being answered is stated so it can be corrected in one place.

## Decisions

**Keep the `{ pre, highlight }` shape and add an optional trailing part.** The copy type becomes `string | { pre, highlight, post? }`, and the bubble renders `post` after the highlighted phrase. The tour's final step is the only one with a structured copy, so the change touches one step and one render site.

*Alternative considered:* replace the final step's copy with a plain string. Simpler, and it would cost the orange highlight — a deliberate design decision made for a reason (the gear icon is small and the highlight is what makes a first-time visitor look at it). Not worth losing over one sentence.

*Alternative considered:* put the answer on a new fifth step. A new step is a new spotlight, a new bubble, and another thing to dismiss — for a sentence that belongs with the step already pointing at the control that does the thing.

**Say it as "you keep your place", not as a specification.** The visitor's word for where they are in a psalm is *place*. The sentence is: *"You keep your place — you come back to the same stanza."*

*Alternative considered:* "Your position is preserved across view changes." True, and it is how the rest of this repository talks. It is not how a person in a church talks. The specification keeps the precise words; the tour keeps the plain ones.

**State the whole-psalm case in the spec, not in the tour.** The tour says one sentence. The spec says that the views which show the whole psalm show every verse and display no position, and that the paginating view returns the visitor to the group of stanzas they were on. The tour's sentence is a consequence of that, and stays short because it is a bubble.

**Keep the probe script.** The behaviour is four lines of state that are easy to break — the view-change effect already resets three other pieces of state, and a future change to that effect could reset the position too. A probe that re-measures it turns "we believe the position is kept" into "the position was kept, here is the run".

## Risks / Trade-offs

[The reading of Emily-Kate's question is wrong] → The copy is one string in one file, and the reading is stated in the proposal, the spec and the issue comment, so a different reading is a copy edit. The operator is asked to confirm it with her; if she meant something else, the tour's sentence changes and nothing else does.

[A future change to the view-change effect resets the position] → The probe script fails loudly in that case if it is run, and the spec states the requirement the change would violate. The tour's sentence would then be wrong, which is the strongest possible signal to fix it.

[The copy is too long for the bubble] → The final step's bubble already carries a longer sentence than the other three steps, and the bubble's width is capped at `min(320px, 90vw)`. The added sentence is short, and it is verified in a browser at 390 px on the preview.

## Migration Plan

None. No stored state changes, no flags, nothing to migrate.

## Open Questions

None that block this change. Whether Emily-Kate meant the position or something else is a question for the operator, and its answer is a copy edit.
