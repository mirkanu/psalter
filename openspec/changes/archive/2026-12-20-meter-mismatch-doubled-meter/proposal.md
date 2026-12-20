# Proposal

## Why

`/psalms/143` shows a red "Meter mismatch" banner even though the psalm and
its tune agree. Psalm 143 Second Version carries the meter `66 66 D` — the
doubled form of the 6.6.6.6 metre — while its primary tune (*I Need Thee*)
carries `66 66`. The comparison is made on the raw strings, so the trailing
` D` reads as a disagreement and the site warns a precentor against a pairing
that is correct. The same false warning appears in the precentor portal.

## What Changes

- The shared meter-comparison predicate normalises both sides before
  comparing: the doubled-meter suffix (` D`) is stripped from either side, so
  a doubled psalm version and its plain tune are recognised as agreeing.
- The comparison stays null-safe: a missing meter on either side is still
  silence, never a warning.
- A genuine disagreement (different metre shapes) still raises the banner,
  unchanged, on the public psalm page and in the precentor portal.
- The tune-picker lookup, which already strips the suffix for its own
  purposes, uses the same normalisation so there is one rule, not two.

## Capabilities

### New Capabilities

- `psalms/meter-mismatch`: how the site decides whether a psalm version's
  meter and a tune's meter disagree, how it normalises the two forms of the
  same metre, and what it shows when they truly differ.

### Modified Capabilities

- None. No existing spec covers the mismatch comparison; this change
  introduces the behaviour rather than altering a stated requirement.

## Impact

- `src/lib/meter-mismatch.ts` — the shared predicate, and its unit test.
- `src/lib/meter-abbrev.ts` — `stripDoubleMeterSuffix()`, the existing
  normalisation helper, which becomes the single definition of the suffix
  rule.
- `src/app/psalms/[id]/page.tsx` — the psalm page's own meter lookup, which
  currently strips the suffix inline; it will use the shared helper.
- `src/components/notation/NotationRenderer.tsx` and
  `src/components/precent/SetItemRow.tsx` — unchanged callers; they pick up
  the corrected behaviour from the shared predicate.
- No schema change, no data change, no dependency change. The production
  database already holds the correct meters; the bug is in the comparison.
