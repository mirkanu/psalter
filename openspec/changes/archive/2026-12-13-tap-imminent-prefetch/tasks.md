# Tasks — tap-imminent prefetch

## 1. The primitive

- [x] 1.1 Add `src/lib/use-tap-imminent-prefetch.ts` — a `'use client'` hook returning `{ onPointerDown, onFocus }` for a given href. It calls `router.prefetch(href, { kind: 'full' })` at most once per href, swallows any error, and never calls `preventDefault`.
- [x] 1.2 The `kind: 'full'` option is passed behind one contained cast, with a comment explaining that Next types it as an internal string enum it does not re-export publicly, and that the runtime value of `PrefetchKind.FULL` is the string `'full'`. No deep import into `next/dist/`.
- [x] 1.3 Unit-test the hook: it prefetches on `pointerdown`, prefetches on `focus`, prefetches once per href, and survives a throwing router.

## 2. The psalm tile grid

- [x] 2.1 `PsalmNumberBox` gains an optional `prefetchHref` prop. In the link form the prefetch target is the link's own href; in the button form it is `prefetchHref`, which may be absent.
- [x] 2.2 `PsalmNumberBox` becomes a client component (it now uses a hook). Confirm it is only used inside client trees and that no server-component import breaks.
- [x] 2.3 `PsalmListingGrid` gains an optional `selectionHref?: (psalm: PsalmRow) => string | null`. When the grid renders a button (a selection grid), the prefetch target is `selectionHref?.(psalm)`; when it renders a link, it is the link's own href.
- [x] 2.4 A plain navigation grid prefetches on intent without any new prop.
- [x] 2.5 Update `src/components/PsalmNumberBox.test.tsx` — mock `next/navigation`, and assert that pressing a tile prefetches exactly the tile's route and that a selection grid with no `selectionHref` prefetches nothing.

## 3. The modal psalm picker

- [x] 3.1 `PsalmPickerModal` Mode C passes `selectionHref={(p) => `/psalms/${p.slug}`}` to `PsalmListingGrid`.
- [x] 3.2 Modes A and B pass no `selectionHref`, so a selection that does not navigate prefetches nothing. Verify by test, not by inspection.
- [x] 3.3 The modal's Mode C navigation still closes the dialog and navigates to the same URL it did before. No behaviour change beyond the prefetch.

## 4. Measurement

- [x] 4.1 Extend `scripts/probe-nav-transitions.mjs` so the listing → psalm tap holds the pointer for a realistic interval between `pointerdown` and `click` (the default `delay: 0` gives the prefetch no time to land and makes the comparison meaningless).
- [x] 4.2 The harness must be able to run both arms — prefetch on and prefetch off — at the same hold, alternating round by round to cancel drift, discarding a warm-up pass, n ≥ 9 per arm, comparing medians.
- [x] 4.3 Measure on the beta preview: the listing load issues **0** route-payload requests, and the listing → psalm tap returns to **≤ 93 ms** (the pre-#149 baseline) against the prefetch-off arm at the same hold.
- [x] 4.4 Record the numbers, the arm definitions and the drill in `scripts/LATENCY-MEASUREMENT.md`.

## 5. Documentation

- [x] 5.1 `docs/research/visitor-workflows.md` — record that the tap-imminent primitive now exists, which transitions use it, and the measured effect. It is the binding source for this behaviour.
- [x] 5.2 `AGENTS.md` — note the primitive and where it lives, so the next session does not re-derive it.

## 6. Review and ship

- [x] 6.1 `openspec validate --strict` passes for this change.
- [x] 6.2 Review the change against the spec in `specs/navigation/tap-imminent-prefetch/spec.md`, requirement by requirement.
- [x] 6.3 Open a PR against `master` referencing issue #150, with the measurements in the body.
- [x] 6.4 Merge, delete the branch, and sync the local checkout with `master`.
      (PR #172 merged as 364a977.)
