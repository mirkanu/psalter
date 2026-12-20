# Proposal

## Why

In the iOS "Add to Home Screen" (standalone) build, the site's chrome sits at
the very top of the phone, hard against the iOS status bar — the CPRC Psalter
logo row crowds the clock (issue #247). The site lays out under the status
bar on purpose (`viewportFit: "cover"` with
`appleWebApp.statusBarStyle: "black-translucent"`), so it is the site's own
job to reserve that space, and today it reserves it only as far as
`env(safe-area-inset-top)` reports. The reserved amount is also not used
everywhere it is needed: the sing view's top bar sticks at a hardcoded 56px
and the sing view's own height subtracts a different expression, so the
chrome that depends on the top inset can disagree with it.

## What Changes

- The site's top inset becomes one value, defined in one place, and every
  piece of chrome that stacks under the site header uses it: the header's own
  padding, the sing view's top bar's sticky offset, the sing view's region
  height, and the loading placeholders.
- In standalone mode the reserved band is guaranteed to be at least an iOS
  status bar's height plus a small gap, so the site's content is clear of the
  clock even where the environment reports no inset.
- The standalone state is decided before the first paint, so the reserved
  space is there from the start and nothing jumps.
- A browser tab is unchanged: the reserved space there is still exactly the
  safe-area inset, which is zero on every device that has no inset.

## Capabilities

### New Capabilities

- `layout/standalone-top-inset`: how much space the site reserves at the top
  of the screen, how that differs when the site is running as an installed
  app on an iPhone, and how the chrome that stacks below the site header
  shares that one value.

### Modified Capabilities

- None. No existing spec states how the top inset is reserved; the sticky
  chrome spec already requires the chrome to stack from one measured value,
  and this change keeps that promise rather than changing it.

## Impact

- `src/app/globals.css` — the top-inset custom properties.
- `src/app/layout.tsx` — the standalone marker, set before the first paint,
  and the viewport metadata.
- `src/components/SiteHeader.tsx` — the header's top padding.
- `src/components/singing/PsalmTopBar.tsx` — the sticky offset that must
  clear the taller header.
- `src/components/singing/SingingView.tsx` — the sing view's region height and
  its hide-the-chrome margin.
- `src/app/psalms/[id]/loading.tsx` and
  `src/app/precent/[id]/sing/[pos]/loading.tsx` — the loading placeholders.
- `src/lib/device.ts` — the standalone detection, shared with the marker.
- No data change, no dependency change. Production is untouched until the
  operator has checked the preview on a real iPhone.
