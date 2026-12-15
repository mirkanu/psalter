# Tasks — no-default-tune

## 1. The notice

- [ ] 1.1 In `src/components/notation/NotationRenderer.tsx`, the "Meter shape unknown" banner SHALL say "No default tune" when there is no tune at all (an empty `tuneName`), and SHALL keep its current copy for a tune that exists but has no meter recorded. Verify with a test that renders the banner in both cases.
- [ ] 1.2 The "No default tune" notice SHALL point the visitor at the picker. Verify by reading the copy.

## 2. The picker

- [ ] 2.1 In `src/components/singing/SingingView.tsx`, open the tune picker when the psalm has no default tune and the view is not Lyrics Only. Guarded by a ref keyed on the psalm, so it opens once per psalm. Verify with a test that the picker opens for a psalm with no tune, and does not open in Lyrics Only.
- [ ] 2.2 The picker SHALL NOT open for a psalm that has a tune. Verify with a test.
- [ ] 2.3 `TunePickerDialog` takes an optional `explanation` and renders it at the top of the dialog. Verify with a test that the explanation is rendered when given and absent otherwise.
- [ ] 2.4 The sing view passes the "no default tune" explanation when the psalm has no tune, and nothing otherwise. Verify by reading the call site.

## 3. Verify

- [ ] 3.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [ ] 3.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 3.3 `openspec validate no-default-tune --strict` — valid.
- [ ] 3.4 Deploy to the preview and check by hand on `/psalms/6b`: the notice says "No default tune", the picker opens with the explanation, and the "not recommended" toast still appears. Check `/psalms/6` (which has a tune) for no change.
- [ ] 3.5 Screenshot at 390 / 768 / 1440.

## 4. Ship

- [ ] 4.1 Open a PR against `master`, referencing issue #137.
- [ ] 4.2 Merge, delete the branch, archive this change, and comment the outcome on issue #137.
- [ ] 4.3 Deploy to production **only after the operator has tested it on the preview**.
