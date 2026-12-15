# Design — tune-mobile-affordances

## Context

Three pieces of chrome stick to the top of the tune list, and they are
positioned three different ways:

| Piece | How it is positioned |
|---|---|
| The site header | `sticky top-0`, plus `pt-[env(safe-area-inset-top)]` on top of its own 56 px (`SiteHeader.tsx`) |
| The search-and-filter bar | `sticky top-14` — a hardcoded 56 px (`TuneTable.tsx`) |
| The table's header row | `position: sticky` with `top: siteHeaderHeight + filterBarHeight`, both **measured** (`TuneTable.tsx`) |

`siteHeaderHeight` is measured from the rendered header because a notched
phone's header is 56 px **plus** the device's safe-area inset. The filter bar
never learned about that, which is the whole of #166.

The horizontal-affordance work is not tied to one component. The site has
several horizontally scrolling strips (the psalm Study page's tab strip, the
Explore tab strip, the psalm sing view's audio controls), each with its own
`overflow-x-auto` and, in two cases, a hidden scrollbar
(`[&::-webkit-scrollbar]:hidden`) — so on a phone there is nothing at all to
suggest the content continues.

The site's mobile-first rule is binding: design and verify at 390 px first,
then scale up, and re-screenshot at 390 / 768 / 1440 after any visual change.

## Goals / Non-Goals

**Goals:**

- One number for the sticky chrome's offset, measured from the rendered site
  header, used by every piece of chrome that sticks below it.
- A reusable cue for a horizontally scrolling strip, which appears exactly
  when there is something to scroll to.
- The dead `MetadataPanel` gone.

**Non-Goals:**

- Changing what any page contains, or what the tune list shows.
- Redesigning the tune list's columns, filters, or the Study page's tabs.
- Touching the desktop layout: at 768 px and 1440 px nothing changes.
- The psalm Study page's *content* — only the cue that says the tab strip
  scrolls.

## Decisions

### The offset is measured once and shared, not measured twice

`TuneTable` already measures the site header (`siteHeaderHeight`) and the
filter bar (`filterBarHeight`) in `useLayoutEffect`s, and already pins the
table's header row to `siteHeaderHeight + filterBarHeight`. The fix is to give
the filter bar the same measured header height as its sticky offset.

**Alternative considered:** make the site header's height a CSS custom property
(`--site-header-height`) set on `:root` and have every sticky consumer use
`top: var(--site-header-height)`. That is the more general answer — other
pages have the same hardcoded `top-14` assumption (the Explore anchor nav is
`sticky top-[64px]`, the psalm tabs are `sticky top-14`). It was not chosen
**for this change** because it reaches beyond the two issues, and because the
measure-and-pass approach is what this codebase already does for exactly this
problem. The trade-off is recorded in the Risks section: the hardcoded
assumption remains elsewhere.

**Alternative considered:** put the safe-area inset in the header's own
`top` instead of its padding (i.e. `top-0` and a taller header). That would
change the header's own geometry and affect every page; not worth it for one
list.

### `useLayoutEffect`, not `useEffect`

The measurements are already in `useLayoutEffect`s, and the reason is
recorded in the code: on iOS Safari, a sticky element whose offset is
corrected by a later state update can get stuck at the stale first-paint
offset indefinitely. The measurement is applied before the first paint, so the
wrong value is never shown. The new code follows the same rule.

### The cue is a component, not a per-page hack

The cue needs three behaviours, and getting them right is more work than it
looks:

1. **Only when there is more.** The strip's own `scrollWidth`/`clientWidth`
   and `scrollLeft` say so — no viewport-width guesswork, and it disappears
   the moment the strip is scrolled to its end.
2. **Not on top of the content.** The hint is a line of text in the page's
   own flow, below the strip; the fade is a gradient overlay on the trailing
   edge with `pointer-events: none`, so it never intercepts a swipe.
3. **Not present at all where everything fits.** The same measurement decides
   that.

So: one small client component (`HorizontalScrollCue`) that owns the
measurement and renders the fade and the hint, used by any strip that wants
it. It re-measures on resize and on scroll.

### The cue is opt-in per strip, not automatic

A generic "wrap every overflow-x-auto element" pass would be fragile — the
same class is used for the audio controls, the CSV table and the tune table's
own horizontal fallback, and not all of them are "read sideways". The change
adds the cue where the content IS read sideways: the tab strips.

### The dead `MetadataPanel` is deleted, not revived

`src/components/singing/MetadataPanel.tsx` is not imported anywhere, and its
props (`PsalmDetail`) do not match what the pages have. Reviving it would be
new work for a component nobody renders. It is deleted, and the issue's
description is corrected to match what was found.

## Risks / Trade-offs

- **[The hardcoded `top-14` assumption remains on other pages]** → The change
  is scoped to the two issues. The Explore anchor nav (`top-[64px]`) and the
  psalm tabs (`sticky top-14`) have the same class of problem; they are
  recorded as follow-ups rather than fixed here, because each needs its own
  verification on a notched device.
- **[A notched phone cannot be emulated in the test browser]** → The fix is
  driven by the *measured* header height, and the measurement is exercised by
  the existing code path. The verification is that the filter bar and the
  table's header row use the same number, plus screenshots at 390 / 768 /
  1440. The device itself is the operator's call after the preview.
- **[The cue adds a line of text, changing the page's height]** → It is only
  rendered when the strip actually overflows, so pages that fit are
  unchanged; and it is placed in the flow, below the strip, so it never
  overlaps an item.
- **[A fade over the trailing edge could hide an item]** → The fade is a
  gradient to transparent over the last ~24 px, and the strip is still
  scrollable to that item; the hint text names the gesture.
