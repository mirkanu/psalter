# Tasks

## 1. Stanza labels and selection primitives

- [x] 1.1 Create `src/lib/stanza-verse-labels.ts`: a pure module that derives each stanza's verse-range label from a `StructuredLyrics`, splitting a verse that runs past a stanza boundary into lettered parts from `a`, and labelling a stanza that carries one whole verse with that verse's number alone. Verify with unit tests covering Psalm 1's six stanzas (`v. 1a`, `vv. 1b-2`, `v. 3a`, `vv. 3b-4`, `v. 5`, `v. 6`), a stanza carrying two whole verses (`vv. 1-2`), and a verse split across three stanzas.
- [x] 1.2 Create `src/lib/stanza-selection.ts`: pure helpers to parse a `?stanzas=` value into 1-based indices, format indices back into that value, and resolve a Bible-verse range into the set of stanza indices that carry any verse in it. Verify with unit tests that a range inside one stanza resolves to that whole stanza, a range across stanzas resolves to all of them, an out-of-range or malformed range resolves to nothing, and a round trip through parse and format preserves the indices.
- [x] 1.3 Verify the label module against the live database: run a script over every `psalm_versions` row and confirm every stanza receives a label, and record the Psalm 1 and Psalm 119 section labels as the reference output.

## 2. The selection in the sing view

- [x] 2.1 Make `SingingView` read the selection from the URL (`?stanzas=`) and from the precenting set item's verse range, resolve either to a set of stanza indices, and pass only the selected stanzas down to the notation renderer and the lyrics view. Verify with a component test that a selection of two stanzas leaves the other stanzas out of the lyrics view and that no selection shows every stanza.
- [x] 2.2 Give the sing view's top bar a selection label between the psalm name and the tune name: it reads `all vv.` with no selection, the verse range of the selected stanzas with one, and it opens the Stanza Selector when tapped. Verify with a component test that the label is rendered on a psalm page with no selection and reads `all vv.`.
- [x] 2.3 Make the precenting set's stored verse range functional: the sing view of `/precent/[id]/sing/[pos]` shows only the stanzas the range covers, and the label names the verses those stanzas carry. Verify with a component test that a set item with a verse range narrows the stanzas shown and that a set item without one shows them all.

## 3. The Stanza Selector modal

- [x] 3.1 Create `src/components/singing/StanzaSelectorModal.tsx`: the modal shell, reusing the site's modal conventions (the swipe-to-dismiss grabber, the dynamic-viewport height fix, the controlled open path), titled with the psalm whose stanzas are being chosen, offering All, a typed verse range and the psalm's stanzas as labelled boxes. Verify with a component test that the title names the psalm and that each box carries its stanza's verse-range label.
- [x] 3.2 Add the verse-range field with its live interpretation: as the visitor types, the system shows which stanzas the range resolves to and offers the selection; a range that names no verse in the psalm, or that is not a range, is reported as such and offers nothing. Verify with a component test for the understood case, the no-match case and the malformed case.
- [x] 3.3 Add the drag-to-select gesture to the box list: a plain tap toggles one box, a long press followed by a drag selects the run of boxes under the finger, and a plain vertical drag scrolls the list without selecting anything. Verify with a component test that a vertical drag selects nothing, and verify the gesture on a real touch device on the preview.
- [x] 3.4 Add the skip-in-future control, persisted in `localStorage`, shown in the modal and undoable from the modal. Verify with a component test that the preference persists across a remount and that unchecking it in the reopened modal restores the selector.

## 4. Reaching the selector

- [x] 4.1 Add `src/app/api/psalms/[id]/stanzas` returning one psalm version's stanza labels. Verify with a request test that it returns the labels of the requested version and that an unknown psalm returns a not-found.
- [x] 4.2 Open the selector from the psalm listing: tapping a psalm number opens the selector for that psalm before the psalm is opened, and choosing All opens the psalm while choosing stanzas opens the psalm with them. Verify with a component test that the tile's tap opens the selector and that the psalm is not opened until the visitor chooses.
- [x] 4.3 Open the selector from the sing view's own psalm picker, and from the top bar's selection label, carrying the current selection so it can be changed. Verify with a component test that the top bar's label opens the selector with the current selection shown as selected.
- [x] 4.4 Extend `useTapImminentPrefetch` so a tile that opens the selector warms both the psalm's route payload and that psalm's stanza data on the pointer signal, and nothing at page load. Verify with a test that the listing issues no stanza-data request on load and issues one on the pointer signal.

## 5. The tour, and the counter's name

- [x] 5.1 Add the stanza step to the initial onboarding tour, between the psalm-switcher step and the tune step, pointing at the top bar's selection label, and add the single-step tour of its own for a visitor who has already taken the initial tour. Verify with a test that the initial tour's steps include the stanza step in that position, and that the one-off step fires once for a returning visitor.
- [x] 5.2 Rename the inline staff's counter from `Stanza x/y` to `Page x/y` in the bottom bar, in both of the renderer's pagination groups and in the floating page indicator's accessibility label. Verify with a test that the counter reads `Page x/y` and that no counter still reads as a count of stanzas.
- [x] 5.3 Update `docs/research/visitor-workflows.md` and `docs/research/scottish-psalter-structure.md` to describe the page counter and the stanza selection, and add a section to `docs/research/scottish-psalter-structure.md` recording the stanza-labelling rule and its worked examples. Verify that the documents' wording matches the shipped behaviour.

## 6. Verification on the preview

- [x] 6.1 Run the full test suite and the type check, and confirm the failures are the same failures `master` reports. Verify by running `npm test` and `node scripts/repro-typecheck.mjs` and comparing against `master`.
- [x] 6.2 Deploy to the preview and check the sing view, the selector and the listing at 390, 768 and 1440 px, including the drag gesture on a touch device. Verify with screenshots at all three widths and a driven touch gesture.
- [x] 6.3 Open a pull request against `master` describing what changed, what was measured and what was verified, and close the branch once the pull request lands.

## 7. The outcome

The change is merged (`master` at `9aeb555d`). The pull requests are #285 (the
change) and #286 (the drag gesture on a touch screen, which the preview caught
and the unit tests could not).

**What was verified, and where.**

| Claim | Evidence |
|---|---|
| Every stanza of every psalm version is labelled | `npm run check:stanza-labels` — 182 versions, 0 failures |
| The sing view shows only the selected stanzas | `tests/components/stanza-selection.test.tsx`; the preview probe reports two stanzas of Psalm 1's six rendered for `?stanzas=2,5` |
| The top bar's label reads `all vv.` with no selection | the same component test; the preview probe reports `all vv.` |
| The precenting set's verse range selects stanzas | the same component test |
| The selector opens from the listing, before the psalm | `src/components/PsalmListingGrid.stanza-selector.test.tsx`; the preview probe reports the selector's title and that the psalm had not been opened |
| The selector's verse-range field resolves and offers its selection | `tests/components/stanza-selector-modal.test.tsx`; `scripts/probe-stanza-range.mjs` reports `Selects 4 stanzas: v. 1a, vv. 1b-2, v. 3a, vv. 3b-4` for `1-3` |
| A range that names no verse, and text that is not a range, are reported | the same component test and probe |
| The drag selects a run; a plain vertical drag does not | `scripts/probe-stanza-drag.mjs`, driving real touch events through CDP: the long-press drag selected stanzas 1, 2 and 3; the plain vertical drag selected none |
| The counter reads `Page x/y` | `tests/components/page-counter.test.tsx`; the preview probe reports `Page 1 / 2` |
| The skip preference persists and opens the psalm directly | `tests/components/stanza-selector-modal.test.tsx`; `scripts/probe-stanza-skip.mjs` |
| The sing view's psalm picker opens the selector | `scripts/probe-stanza-sing-view.mjs` — `Select Stanzas for Psalm 2`, with Psalm 1 still open |
| The test suite and the type check are no worse than `master` | the failure sets were diffed against `master` and are identical |

**Screenshots** are in `/tmp/stanza-shots/` — the selector at 390, 768 and
1440 px, the drag gesture, the range interpretation, and the sing view with
and without a selection.

**What is left to the operator.** The change is on the preview
(`https://psalter-beta.gsdlabs.dev`), not on production. Production needs the
operator's explicit word, after they have tested it on the preview.
