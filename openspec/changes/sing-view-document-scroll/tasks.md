# Tasks

## 1. Measure

- [x] 1.1 Add `scripts/measure-document-scroll.mjs`, which reports a page's viewport, the document's maximum scroll distance, and the elements that scroll their own content; verify it runs against the preview and prints one JSON line per URL.
- [x] 1.2 Measure the sing view, the psalm listing and the tune list at 390×844 and record the numbers; verify the sing view's document scroll distance is negligible and that the listing and the tune list scroll by thousands of pixels.

## 2. Write the behaviour down

- [x] 2.1 Add a section to `docs/research/visitor-workflows.md` recording the sing view's viewport behaviour, the measurement, the iOS Safari consequence and the decision — and renumber the sections after it. Verify the section names the sing view, the listing and the tune list, and carries the numbers from task 1.2.
- [x] 2.2 Name the one thing that reopens the question — a trial on a real iPhone, and what follows if the URL bar is judged a real annoyance — in the same section. Verify the text names both the trial and what a redesign would involve.
- [x] 2.3 Add one line to `AGENTS.md`'s mobile-first section pointing at the recorded behaviour, so the next agent reads it rather than re-investigating it. Verify the line names the document and the behaviour.

## 3. Verify

- [x] 3.1 Re-run the measurement script and confirm the numbers in the doc still match it — the script's output and the doc's table agree.
- [x] 3.2 Confirm the sing view's chrome and gestures are untouched by this change: no file under `src/` is modified, and the preview still renders the sing view with its sticky chrome, its bottom bar and its notation region.
- [x] 3.3 Validate the OpenSpec change — `openspec validate sing-view-document-scroll --strict` passes, and the spec delta's requirements each carry at least one scenario.

## Workflow follow-up

- Merge to `master` through a pull request, then deploy the preview (`psalter-preview deploy`) for the operator's sign-off. Production stays alone until the operator says so.
- Close issue #19 with the decision and the measurement, and name the real-iPhone trial as the operator's next step.
