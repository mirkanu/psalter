# Design

## Context

The site is installed on iPhones from the home screen ("Add to Home Screen")
and run in standalone display mode. `src/app/layout.tsx` declares:

```ts
export const viewport: Viewport = { viewportFit: 'cover' }
export const metadata: Metadata = {
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'CPRC Psalter' },
}
```

`viewport-fit: cover` plus `black-translucent` means the web view is laid out
edge to edge, under the iOS status bar, and the site — not the OS — owns the
band at the top of the screen. The site reserves that band today with a single
declaration in `src/components/SiteHeader.tsx`:

```
'sticky top-0 z-50 ... pt-[env(safe-area-inset-top)]'
```

Three problems follow from that being the whole mechanism.

1. **The reserved amount is the environment's opinion.** `env(safe-area-inset-top)`
   is 0 wherever the environment does not report one, and the reserved space
   is then whatever the environment says. The site's own guarantee is
   therefore only as good as the platform's report, and the report is exactly
   what differs between an iOS Safari tab and an iOS home-screen app.
2. **The value is not shared.** `PsalmTopBar` sticks at `top-14` — a
   hardcoded 56px — while the header it sits under is 56px *plus* the inset.
   In standalone on a notched phone the top bar is therefore pinned 47px
   higher than the header's bottom edge, and the header (z-50) covers it.
   `SingingView` subtracts a third expression again
   (`calc(100dvh - 104px - env(safe-area-inset-top))`), and the two loading
   placeholders a fourth.
3. **There is no breathing room.** Even where the inset is reported
   correctly, the header's content begins immediately below the status bar,
   which is what the operator's screenshot shows.

`src/lib/device.ts` already has `isStandaloneDisplayMode()`, and
`SiteHeader` has a second, private copy of the same check — two
implementations of one question.

## Goals / Non-Goals

**Goals:**

- One reserved-top value, defined once, used by every piece of chrome that
  depends on it.
- In standalone mode, a guaranteed band: at least an iOS status bar's height
  plus a gap.
- The reserved space present at first paint, with no jump afterwards.
- The browser-tab case unchanged.

**Non-Goals:**

- Changing the sing view's scrolling model, its sticky chrome, or the
  document-scroll behaviour. Those are settled by
  `layout/sing-view-scroll` and `layout/sticky-chrome`, and this change must
  not disturb them.
- Changing the bottom safe-area handling.
- Changing the site's colour scheme in standalone mode.
- Deciding the *look* of the status bar band. Whether the band's background is
  the site's own is a visual decision the operator makes on a real device;
  see "Open Questions".

## Decisions

**Decision 1 — the reserved top space is a CSS custom property, defined in
`globals.css`.**

```css
:root {
  --psalter-top-inset: env(safe-area-inset-top, 0px);
  --psalter-top-gap: 0px;
}
html[data-standalone='true'] {
  --psalter-top-inset: max(env(safe-area-inset-top, 0px), 47px);
  --psalter-top-gap: 8px;
}
```

*Rationale:* the value is needed by a header's padding, two sticky offsets
and a height calculation, in CSS and in Tailwind arbitrary values alike. A
custom property is the one mechanism all of those can read. A TS constant
would have to be re-declared in every stylesheet that needs it, and would
drift.

*Alternative considered:* keep `env(safe-area-inset-top)` and add the
standalone rule at each use site. Rejected — that is the drift that produced
the three different expressions in the first place.

**Decision 2 — the standalone state is marked on `<html>` by a script that
runs before the first paint.**

A small inline script at the top of `<body>` sets
`document.documentElement.dataset.standalone = 'true'` when
`navigator.standalone` is true or `(display-mode: standalone)` matches. It
runs during HTML parsing, before the header is painted, so the reserved space
is right from the first frame — no flash, no shift.

*Alternative considered:* a CSS media query, `@media (display-mode: standalone)`.
Rejected as the sole mechanism: iOS support for the `display-mode` media
query has only been complete since iOS 16.4, and the site is installed on
older phones. It is kept as a *belt-and-braces* rule alongside the attribute,
because it costs one line and covers the case where the script is blocked.

*Alternative considered:* detect standalone in React and set state. Rejected —
the first paint would be wrong, then corrected, which is exactly the jump the
requirement forbids.

**Decision 3 — the guaranteed band is `max(env(safe-area-inset-top), 47px)`,
plus an 8px gap.**

47px is the iOS status bar height in portrait on a notched iPhone. On a
device that reports its inset (every current iPhone), `max()` keeps the
reported value and nothing changes beyond the 8px gap; on a device that
reports nothing, the band is still a status bar's height. The 8px gap is
the "breathing room" the operator asked for, and it is one number in one
place if it needs to be tuned.

*Alternative considered:* a fixed 59px (the Pro-model status bar). Rejected —
it over-reserves on every other phone.

*Alternative considered:* measure the status bar at runtime. Rejected — there
is no reliable runtime measure of it; `window.screen.height` and
`window.innerHeight` do not distinguish the status band.

**Decision 4 — every consumer reads the custom property.**

- `SiteHeader`: `padding-top: calc(var(--psalter-top-inset) + var(--psalter-top-gap))`
  in place of `pt-[env(safe-area-inset-top)]`.
- `PsalmTopBar`: `top-[calc(3.5rem+var(--psalter-top-inset)+var(--psalter-top-gap))]`
  in place of `top-14`. This also fixes the existing overlap in standalone.
- `SingingView`: the region height and the hide-the-chrome margin use the
  same two properties instead of `env(safe-area-inset-top)`.
- The two loading placeholders: the same.

*Alternative considered:* measure the header's height at runtime and derive
everything from it. Rejected for the sing view, whose region height must be
correct at first paint; the measured value arrives after paint.

**Decision 5 — the standalone check has one implementation.**

`src/lib/device.ts`'s `isStandaloneDisplayMode()` becomes the only
implementation, and `SiteHeader`'s private `useIsStandalone()` uses it.

## Risks / Trade-offs

[Risk] The guaranteed band over-reserves on an iPhone SE, whose status bar is
20px → 47px of band instead of 20px. The cost is 27px of extra space at the
top of the installed app on the oldest supported device. Mitigation: the
value is one CSS property and is easy to tune once the operator has checked
it on the device they use.

[Risk] The sing view's region height is expressed in a Tailwind arbitrary
value and a couple of inline styles; changing it could break the
"the sing view does not scroll the document" invariant → The existing
Playwright measurement (`node scripts/measure-document-scroll.mjs <url> 390
844`) is the check, and it is part of the tasks.

[Risk] `max()` with `env()` is not supported by very old browsers → The
fallback chain is written so that an unsupported `max()` inside the
standalone rule leaves the base `:root` value in force, which is the current
behaviour, not a broken one.

[Risk] A layout shift if the standalone marker is applied late → The marker
is set by a parsing-time script; the Playwright check measures the header's
padding before any interaction to confirm it is already applied.

## Open Questions

- Whether the *background* of the status bar band should remain the site's
  own (translucent, `black-translucent`) or should be the OS's (an opaque
  bar, `black`). The content clear of the band is this change's business;
  the colour of the band is the operator's call on a real device. The
  metadata value is a one-line change if the operator prefers the opaque bar
  on the preview.
