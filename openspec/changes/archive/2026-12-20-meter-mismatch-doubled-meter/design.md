# Design

## Context

The comparison happens in one shared predicate, `isMeterMismatch()` in
`src/lib/meter-mismatch.ts`, whose only job is to decide whether a psalm
version's meter and a tune's meter disagree. It is called from two places:
`NotationRenderer` (the public psalm page and the sing view) and
`SetItemRow` (the precentor portal). Both pass the *raw* strings.

The data behind them, verified against the local database copy:

| side | meter | rows |
|---|---|---|
| `psalm_versions` | `66 66 D` | 1 (Psalm 143 Second Version) |
| `psalm_versions` | `CM`, `SM`, `LM (long meter, 88 88)`, `66 66 88`, `87 87`, `10 10 10 10 10` | the rest |
| `tunes` | `66 66` | 1 (*I Need Thee*, the primary tune of Psalm 143 Second Version) |
| `tunes` | `76 76 D` | 3 |

`docs/research/scottish-psalter-structure.md` §1a is the canonical account:
`66 66 D` is the doubled form of the 6.6.6.6 metre, and the printed psalter's
metrical index lists Psalm 143 Second Version as `6.6.6.6.D`. A doubled psalm
version is sung to *two repetitions of the same, non-doubled tune* — so
`66 66 D` and `66 66` describe one agreement, not two different metres.

The suffix rule already exists in the codebase: `stripDoubleMeterSuffix()` in
`src/lib/meter-abbrev.ts` was added on 2026-08-17 for exactly this reason,
but only the *tune-picker lookup* uses it (`src/app/psalms/[id]/page.tsx`),
which is why the picker found *I Need Thee* while the banner still called it
a mismatch.

## Goals / Non-Goals

**Goals:**

- One normalisation rule for the doubled suffix, applied to both sides of
  the comparison, in the shared predicate.
- No change to what a genuine disagreement looks like.
- No change to the data.

**Non-Goals:**

- Changing `psalm_versions.meter` or `tunes.meter`. The ` D` is meaningful
  information (it says the psalm is doubled), and it is the printed
  psalter's own notation.
- Reworking `fetchTunesByMeter()`, the database lookup for the tune picker.
  A psalm version whose meter is `76 76` would still find no tune, because
  the three tunes carrying `76 76 D` do not match that string. No psalm
  version carries `76 76` today, so nothing is broken; widening the lookup
  is a separate question about which tunes the picker should offer, and it
  is a product decision rather than a bug fix.
- Changing `abbreviateMeter()`, which is a display-code helper and already
  folds the doubled label into `CMD`.

## Decisions

**Decision 1 — normalise inside `isMeterMismatch()`, not at the call sites.**

The predicate is the single place that decides "do these disagree", and it
is already documented as shared so the two surfaces cannot drift. Two call
sites that each remembered to strip the suffix would be exactly the drift
the shared predicate exists to prevent.

*Alternative considered:* normalise where the meters are read (the psalm page
and the portal). Rejected — two places to remember, and the sing view and the
portal would still have to agree.

**Decision 2 — normalise both sides, not just the psalm side.**

`tunes.meter` carries `76 76 D` on three rows, so a one-sided rule would
leave the mirror-image false positive in place. The suffix is stripped from
whichever side carries it, and the two normalised forms are then compared.

*Alternative considered:* compare the raw strings *or* the normalised strings
and treat either a match as agreement. Rejected — it is the same rule with
an extra case; normalisation is clearer and easier to test.

**Decision 3 — reuse `stripDoubleMeterSuffix()` rather than writing a second
implementation.**

The helper already exists, is documented, and is what the tune-picker lookup
uses. The suffix rule therefore has exactly one definition in the codebase.

*Alternative considered:* a new `normaliseMeter()` helper that also trims,
collapses whitespace, and upper-cases. This is worth doing, but it must
*call* `stripDoubleMeterSuffix()` rather than re-implement the suffix, so the
two cannot drift. The extra tidying (whitespace, case) is folded into the
same normalisation step so the comparison is not sensitive to formatting.

**Decision 4 — the change is code-only; the database is left alone.**

The production rows are correct. `psalm_versions.meter = '66 66 D'` for
Psalm 143 Second Version and `tunes.meter = '66 66'` for *I Need Thee* are
the right facts, and the reference doc backs both.

*Alternative considered:* "fixing" the psalm row to `66 66`. Rejected — it
discards the doubled information, and it would put the database out of step
with the printed psalter's metrical index.

## Risks / Trade-offs

[Risk] A pairing that differs *only* by the doubled suffix is no longer
warned about → That is the fix, not a regression: per the reference doc,
the suffix states that the same tune is sung twice, so the pairing agrees.
Genuinely different metres (`87 87` against `66 66 88`) are unaffected.

[Risk] The two surfaces could still disagree if one of them stops using the
shared predicate → The predicate is the only comparison; both callers already
use it, and the change adds a unit test that pins the behaviour of the
predicate itself rather than of either caller.

[Risk] The banner text still shows the raw meters, so a reader could see
`psalm is 66 66 D, tune is 66 66` and wonder → The banner only renders when
the meters genuinely differ, and its text is unchanged for those cases.
