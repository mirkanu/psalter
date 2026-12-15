# Tasks — no-default-tune

## 1. The notice

- [x] 1.1 In `src/components/notation/NotationRenderer.tsx`, the "Meter shape unknown" banner SHALL say "No default tune" when there is no tune at all (an empty `tuneName`), and SHALL keep its current copy for a tune that exists but has no meter recorded. Verify with a test that renders the banner in both cases.
- [x] 1.2 The "No default tune" notice SHALL point the visitor at the picker. Verify by reading the copy.

## 2. The picker

- [x] 2.1 In `src/components/singing/SingingView.tsx`, open the tune picker when the psalm has no default tune and the view is not Lyrics Only. Guarded by a ref keyed on the psalm, so it opens once per psalm. Verify with a test that the picker opens for a psalm with no tune, and does not open in Lyrics Only.
- [x] 2.2 The picker SHALL NOT open for a psalm that has a tune. Verify with a test.
- [x] 2.3 `TunePickerDialog` takes an optional `explanation` and renders it at the top of the dialog. Verify with a test that the explanation is rendered when given and absent otherwise.
- [x] 2.4 The sing view passes the "no default tune" explanation when the psalm has no tune, and nothing otherwise. Verify by reading the call site.

## 3. Verify

- [x] 3.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 3.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 3.3 `openspec validate no-default-tune --strict` — valid.
- [x] 3.4 Deploy to the preview and check by hand on `/psalms/6b`: the notice says "No default tune", the picker opens with the explanation, and the "not recommended" toast still appears. Check `/psalms/6` (which has a tune) for no change. **Verified on the preview: `/psalms/6b` opens the "Select Tune" picker with the explanation at the top of the dialog and the "not recommended" toast below it, and the notice reads "No default tune — this psalm has no default tune yet…"; `/psalms/6` shows no picker and no notice.**
- [x] 3.5 Screenshot at 390 / 768 / 1440.

## 4. Ship

- [ ] 4.1 Open a PR against `master`, referencing issue #137.
- [x] 4.2 Merge, delete the branch, archive this change, and comment the outcome on issue #137. **Done 2026-12-15: PR #189 merged (squash `15c54a41`), the branch deleted, this change archived, and the outcome commented.**
- [ ] 4.3 Deploy to production **only after the operator has tested it on the preview**.
