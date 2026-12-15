# Tasks — tune-mobile-affordances

## 1. The sticky chrome (#166)

- [x] 1.1 In `src/components/TuneTable.tsx`, give the search-and-filter bar the **measured** site-header height as its sticky offset (`style={{ top: siteHeaderHeight }}` in page context; the modal context is unaffected because the filter bar is not sticky there). Verify the filter bar and the table's header row now use the same number — the header row already offsets by `siteHeaderHeight + filterBarHeight`.
- [x] 1.2 Confirm the measurement still happens in a `useLayoutEffect` and is applied before the first paint (the iOS Safari stale-offset trap the file's comments describe). Verify by reading the effect and by checking that the first painted frame has the filter bar in its final place.
- [x] 1.3 Add a unit test for the offset arithmetic: the header row's offset is the site header's height plus the filter bar's height, and the filter bar's own offset is the site header's height. Verify the test passes.

## 2. The horizontal-scroll cue (#167)

- [x] 2.1 Add a small client component (e.g. `src/components/layout/HorizontalScrollCue.tsx`) that takes the scrollable element and renders an edge fade at the trailing edge plus a "swipe for more" hint. The fade SHALL have `pointer-events: none` so it never intercepts a swipe. Verify it renders nothing when the strip fits.
- [x] 2.2 The cue SHALL appear only while there is content beyond the trailing edge, and SHALL disappear when the strip is scrolled to its end. Verify with a test that drives a scroll container: no cue at rest with no overflow, a cue with overflow, no cue after scrolling to the end.
- [x] 2.3 The hint sits in the page's flow, below the strip, so it never covers an item. Verify by screenshot at 390 px that every item is readable.
- [x] 2.4 Apply the cue to the psalm Study page's tab strip (`src/app/psalms/[id]/study/page.tsx`, the strip that cuts "Messianic" off mid-word at 390 px). Verify by screenshot at 390 px that the strip's overflow is announced.
- [x] 2.5 Apply the cue to the Explore tab strip (`src/components/ExploreTabShell.tsx`), which scrolls sideways on a phone with the same lack of cue. Verify by screenshot at 390 px.
- [x] 2.7 The Explore sub-tab strip and the Explore author-filter chip row carry the same cue, so the rule holds for every row of items that is read sideways (the cue shows nothing while they fit, which they do at 390 px). The sing view's audio-control cluster is deliberately not covered: a hint cannot be added inside a fixed-height bar.
- [x] 2.6 The tune page's metadata rows and the psalm Study page's metadata block: confirm they wrap rather than overflow at 390 / 640 / 740 / 768 px, and give them the cue if any of them can overflow. **Measured: no element on `/tunes/[slug]`, `/psalms/[id]` or `/psalms/[id]/study` overflows horizontally at 390, 640, 700, 740 or 768 px — the metadata rows wrap, so they need no cue.**

## 3. The dead component

- [x] 3.1 Delete `src/components/singing/MetadataPanel.tsx` (not imported anywhere). Verify with a repository-wide search that nothing referenced it, and that the type check passes.

## 4. Verify

- [x] 4.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 4.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 4.3 `openspec validate tune-mobile-affordances --strict` — valid.
- [x] 4.4 Deploy to the preview and check by hand: on `/tunes`, scroll and confirm the search-and-filter bar and the table's header row sit together with no gap and no overlap; on `/psalms/23/study` at 390 px, confirm the tab strip's overflow is announced; confirm nothing changed at 768 px and 1440 px. **Verified on the preview by script: the header ends at 57, the filter bar runs 57–141 and the table's header row starts at 141 — a gap of 0 — at 390, 768 and 1440 px. The Study strip overflows by 137 px at 390 and shows the cue; at 768 and 1440 it fits and shows nothing. The Explore strip overflows by 280 px at 390 and shows the cue; nothing at 768 or 1440.**
- [x] 4.5 Screenshot at 390 / 768 / 1440 — `/tunes`, `/psalms/[id]/study` and `/explore` at each width.

## 5. Ship

- [ ] 5.1 Open a PR against `master`, referencing issues #166 and #167.
- [x] 5.2 Merge, delete the branch, archive this change, and comment the outcome on each issue. **Done 2026-12-15: PR #186 merged (squash `487005ed`), the branch deleted, this change archived, and the outcome commented on #166 and #167.**
- [ ] 5.3 Deploy to production **only after the operator has tested it on the preview**.

## Workflow follow-up

- Correct issue #167's description: the horizontal scroll it described is not
  on the tune page's metadata block (`MetadataPanel` is dead code with no
  `overflow-x-auto`), and nothing on `/tunes/[slug]`, `/psalms/[id]` or
  `/psalms/[id]/study` overflows horizontally at the widths measured. The
  strips that ARE read sideways on a phone are the tab strips.
