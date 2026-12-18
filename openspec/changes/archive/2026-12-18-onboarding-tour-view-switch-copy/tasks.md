# Tasks

## 1. Establish the behaviour

- [x] 1.1 Add `scripts/probe-view-switch-position.mjs`, which reads the sing view's stanza position on arrival, after the visitor moves on, in a view that shows the whole psalm, and after switching back — verify it runs against the preview and prints the four positions.
- [x] 1.2 Run the probe over several psalms and confirm the position is the same before the switch and after switching back, and that the whole-psalm view shows no position at all.

## 2. Say it in the tour

- [x] 2.1 Extend the tour step's copy shape with an optional trailing part, and render it after the highlighted phrase — verify the existing steps' copy is unchanged and the highlighted phrase keeps its orange treatment.
- [x] 2.2 Write the final step's new sentence so it answers the question in one sentence a visitor can act on, and keep the step pointing at the settings button and naming the views — verify the step still targets `view-controls` and still highlights the view-switch phrase.
- [x] 2.3 Add a test that the final step says the place is kept, so the answer cannot go missing silently — verify the test fails when the sentence is removed and passes with it.

## 3. Write the behaviour down

- [x] 3.1 Record the behaviour, its evidence and the probe in `docs/research/visitor-workflows.md`, next to the view-mode section — verify the text names which views paginate, that the place is kept, and that the whole-psalm views show every verse.
- [x] 3.2 Add one line to `AGENTS.md`'s sing view rules, so a developer changing the view-switch effect knows the position is part of the contract — verify the line names the behaviour.

## 4. Verify

- [x] 4.1 Re-run the probe against the preview after the change and confirm the behaviour is unchanged — the position is still kept.
- [x] 4.2 Check the tour's final step in a browser at 390 px on the preview: the new sentence is readable, not clipped, and the highlighted phrase is still highlighted — verify with a screenshot.
- [x] 4.3 Run the test suite for the tour and the singing components, and confirm `openspec validate onboarding-tour-view-switch-copy --strict` passes.

## Workflow follow-up

- Merge to `master` through a pull request, then deploy the preview (`psalter-preview deploy`) for the operator's sign-off. Production stays alone until the operator says so.
- Confirm the copy with Emily-Kate — the operator's step. The reading this answers ("the verse repeats" read as the visitor's place in the psalm) is stated in the proposal, the spec and the issue comment, so a different reading is a copy edit.
