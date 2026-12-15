# Proposal

## Why

Two things on a phone are broken, and both were found by people using the
beta preview on the device the site is actually read on.

**1. The tune list's header row sticks in the wrong place (#166).** The tune
list has three pieces of sticky chrome: the site header, the search-and-filter
bar, and the table's header row. The site header is `sticky top-0` and adds
`env(safe-area-inset-top)` on top of its own 56 px, so on a notched iPhone it
is **taller** than 56 px. The table's header row already measures the site
header's live height and pins itself below it. The search-and-filter bar does
not: it is stuck at a hardcoded `top-14` (56 px). So on a notched phone the
two disagree — the filter bar sticks *underneath* the site header, where the
header's own z-index paints over it, and the table's header row pins lower
than the filter bar that is supposed to be above it, leaving a gap of the
safe-area inset through which the table rows show. That is Emily-Kate's
report: *"Tune list: header row bad sticky on mobile (desktop?)"*.

**2. Nothing on the phone says "this is read sideways" (#167).** Where a strip
is meant to be read horizontally on a phone, the visitor gets no cue: the
psalm Study page's tab strip cuts "Messianic" off mid-word at 390 px and
nothing says the strip scrolls. Emily-Kate's report was *"On single tune:
Metadata not clear that it should be read horizontally"*.

The issue's original description blamed the tune page's metadata block and
`src/components/singing/MetadataPanel.tsx`. Both were checked and neither
holds: `MetadataPanel` has no `overflow-x-auto` treatment and is not used
anywhere (it is dead code), and the tune page's metadata is a label/value grid
that wraps — measured at 390, 640, 700, 740 and 768 px, nothing on
`/tunes/[slug]`, `/psalms/[id]` or `/psalms/[id]/study` overflows
horizontally. The fix is therefore stated as a **rule** rather than as a
patch to one block: a strip that is meant to be read horizontally on a phone
SHALL say so.

## What Changes

- **The site's sticky chrome shares one measured offset.** The search-and-filter
  bar on the tune list sticks at the site's **measured** header height instead
  of a hardcoded 56 px, so on a notched phone it sits directly below the site
  header, and the table's header row sits directly below the filter bar. No
  overlap, no gap.
- **A horizontal strip says that it scrolls.** On a phone, a tab strip (or any
  row) that overflows horizontally gets an edge fade and a "swipe for more"
  hint, so the content beyond the edge reads as "more to come" rather than
  "missing". The hint appears only when there is something to scroll to, and
  disappears when everything fits.
- **The dead `MetadataPanel` goes**, and the metadata rows on the tune page
  are given the same treatment if they ever overflow.

No breaking changes.

## Capabilities

### New Capabilities

- `layout/sticky-chrome`: how the site's sticky chrome (site header, filter
  bar, table header row) is positioned, and the rule that they share one
  measured offset so they cannot overlap or leave a gap.
- `layout/horizontal-scroll-affordance`: the rule that content which is meant
  to be read horizontally on a phone says so, and when that cue appears.

### Modified Capabilities

None.

## Impact

- **`src/components/TuneTable.tsx`** — the search-and-filter bar's sticky
  offset becomes the measured site-header height (it already measures that
  height for the table header row), and the two now agree by construction.
- **`src/app/psalms/[id]/study/page.tsx`** and
  **`src/components/PsalmTabs.tsx`** — the tab strip that overflows on a phone
  gets the scroll affordance.
- **A new small component** for the affordance (edge fade + "swipe for more"),
  reusable by any horizontally scrolling strip.
- **`src/components/singing/MetadataPanel.tsx`** — deleted; it is not used
  anywhere.
- **No database change. No new dependency.**
