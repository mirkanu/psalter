# Proposal

## Why

In the iOS "Add to Home Screen" (standalone) build, the site's chrome is
drawn at the very top of the phone, under the iOS status bar (issue #247).
The site laid out edge to edge under the band on purpose — `viewportFit:
"cover"` with `appleWebApp.statusBarStyle: "black-translucent"` — so it
owned the band, and owning it had three consequences the operator saw on
their phone: the header's top strip was shaded (the blurred page showing
through a 95%-opaque header), the mobile menu's first entry was hidden
behind the clock, and a modal's grabber and close button were hidden too.

The first attempt at this change reserved the band inside the site instead —
a guaranteed status-bar's height plus a gap, so the site's content sat clear
of the clock. That fixed the overlap but left the band painted by the site:
the operator's verdict was that the header was "10% or so shaded" and should
be "zero". **iOS owns that band.** With an opaque status bar the web view
starts below it, the site paints nothing there, and every overlay starts
below it too — one change, three symptoms gone.

## What Changes

- The iOS installed app uses an opaque status bar, so iOS draws the band and
  the web view starts below it. The site paints nothing in that band.
- The space the site reserves at the top is the device's safe-area inset and
  nothing else — no guaranteed band, no gap.
- That one reserved value is read by every piece of chrome that stacks below
  the site header: the header's own padding, the sing view's top bar's
  sticky offset, the sing view's region height, the loading placeholders,
  the listing and tune filter bars, the psalm tabs and the desktop banner.
- The overlays — the mobile navigation menu, the psalm picker, the tune
  picker — carry the safe-area inset themselves, so their first entry and
  their header controls are never under the clock even on a device where
  iOS still lays the web view out edge to edge.
- A browser tab is unchanged.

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
