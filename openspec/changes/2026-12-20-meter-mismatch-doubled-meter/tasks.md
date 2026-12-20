# Tasks

## 1. The normalisation rule

- [x] 1.1 Add a `normaliseMeter()` helper in `src/lib/meter-abbrev.ts` that
      calls `stripDoubleMeterSuffix()` and then trims, collapses inner
      whitespace and upper-cases, and verify with unit tests that
      `normaliseMeter('66 66 D')` and `normaliseMeter('66 66')` are equal,
      that `'  cm '` and `'CM'` are equal, and that `null` stays `null`
- [x] 1.2 Rewrite `isMeterMismatch()` in `src/lib/meter-mismatch.ts` to
      compare the two normalised forms, keeping it null-safe (a missing meter
      on either side is never a disagreement), and verify with unit tests
      that `('66 66 D', '66 66')`, `('76 76', '76 76 D')` and `('CM', 'cm')`
      are not mismatches while `('87 87', '66 66 88')` is

## 2. The one rule, everywhere

- [x] 2.1 Replace the inline suffix-stripping in `src/app/psalms/[id]/page.tsx`
      with the shared helper, so the tune-picker lookup and the mismatch
      comparison cannot drift, and verify the psalm page still finds *I Need
      Thee* as a tune for Psalm 143 Second Version
- [x] 2.2 Add a test for the public psalm path that a psalm version with a
      doubled meter and its plain tune render without a meter mismatch
      banner, and verify the test passes

## 3. Documentation and verification

- [x] 3.1 Record the normalisation rule in
      `docs/research/scottish-psalter-structure.md` §1a — that the ` D`
      suffix states the tune is sung twice, and that both sides of a meter
      comparison are normalised before comparison — and verify the section
      reads consistently with the table above it
- [x] 3.2 Run the suite (`npx vitest run src/` and `npx vitest run tests/`
      against the psalter database) and verify no new failures against
      `master`, and run `npx tsc --noEmit` and verify it reports no errors
- [x] 3.3 Deploy the branch to the preview and verify on
      `psalter-beta.gsdlabs.dev/psalms/143` that the meter mismatch banner is
      gone, and on `psalter-beta.gsdlabs.dev/precent` that a set item for
      Psalm 143 Second Version with *I Need Thee* is not marked as a mismatch
- [x] 3.4 Post the outcome on issue #249, stating what changed, what was
      verified and what was deliberately left out (the `fetchTunesByMeter()`
      lookup for `76 76 D` tunes), and close the issue when the change lands

## Workflow follow-up

- Archive the change after the operator has signed off on the preview.
- Sync the spec delta into `openspec/specs/psalms/meter-mismatch/`.
