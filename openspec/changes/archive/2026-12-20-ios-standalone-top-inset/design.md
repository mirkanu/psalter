# Design

## Context

The site is installed on iPhones from the home screen ("Add to Home Screen")
and run in standalone display mode. `src/app/layout.tsx` declared:

```ts
export const viewport: Viewport = { viewportFit: 'cover' }
export const metadata: Metadata = {
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'CPRC Psalter' },
}
```

`viewport-fit: cover` plus `black-translucent` means the web view is laid out
edge to edge, under the iOS status bar, and the site — not the OS — owns the
band at the top of the screen. Owning it had three visible consequences, all
reported by the operator on their phone (issue #247):

1. **The header's top strip was shaded.** The header is
   `bg-background/95 backdrop-blur`; the empty band above its content showed
   the blurred page behind it, so the top of the header read as a darker
   strip.
2. **The mobile menu's first entry was hidden.** The navigation drawer is a
   fixed sheet spanning the viewport's full height, so its first link sat
   under the clock.
3. **The modals were shaded at the top.** The psalm picker is anchored at
   `top-[5dvh]`, so its grabber and close button were under the clock.

The first attempt at this change kept the arrangement and reserved the band
inside the site instead: a guaranteed status bar's height (47px) plus an 8px
gap, applied through a CSS custom property, marked on `<html>` before the
first paint by an inline script. That fixed symptom 2 and 3 (the content was
pushed clear of the clock) and left symptom 1 — the operator's verdict was
that the header was "10% or so shaded" and should be "zero".

## Goals / Non-Goals

**Goals:**

- The site paints nothing in the status bar band; iOS draws it.
- The overlays are never drawn under the band.
- The chrome that stacks below the site header shares one reserved value.
- The browser-tab case unchanged.

**Non-Goals:**

- Changing the sing view's scrolling model, its sticky chrome, or the
  document-scroll behaviour. Those are settled by
  `layout/sing-view-scroll` and `layout/sticky-chrome`, and this change must
  not disturb them.
- Changing the bottom safe-area handling.
- The colour of the status bar the OS draws. `'default'` follows the
  system's light/dark appearance; `'black'` would be a black band in both.
  One line, and the operator's call — see "Open Questions".

## Decisions

**Decision 1 — the status bar is opaque: `statusBarStyle: 'default'`.**

This is the whole fix. With an opaque status bar iOS draws the band and
starts the web view below it, so:

- the site paints nothing in the band (symptom 1: zero),
- the drawer and the modals are drawn below the band (symptoms 2 and 3),
- `env(safe-area-inset-top)` is 0 in portrait, so the site reserves nothing
  of its own.

`'default'` rather than `'black'` because the site's theme follows the
system appearance, and so does an iOS `'default'` status bar — the seam is
invisible in both light and dark mode. `'black'` would put a hard black band
above the cream header.

*Alternative considered:* keep `'black-translucent'` and reserve the band
inside the site. **This is what the first attempt did, and the operator
rejected it** — the band was still the site's own, and it looked shaded.

*Alternative considered:* keep `'black-translucent'` and reserve nothing, so
the site simply runs under the clock. Rejected — that is the original
complaint.

**Decision 2 — the site's reserved top space is the device's inset, and
nothing else.**

`--psalter-top-inset: env(safe-area-inset-top, 0px)` — no guaranteed band,
no gap. The guaranteed band and the inline marker script are gone: the
mechanism they existed for no longer applies.

The *value* stays, and stays in one place, because the chrome that stacks
below the site header reads it: the header's padding, the sing view's top
bar's sticky offset, the sing view's region height, the loading
placeholders, the listing and tune filter bars, the psalm tabs and the
desktop banner. Those were reading three different expressions of the inset;
now they read one.

**Decision 3 — the overlays carry the inset themselves.**

The drawer and the two pickers add `env(safe-area-inset-top)` to their own
offsets: the drawer's first link (`pt-6` → `pt-[calc(1.5rem+env(...))]`)
and the pickers' anchor (`top-[5dvh]` → `top-[calc(5dvh+env(...))]`).

With an opaque status bar the inset is 0, so this changes nothing in the
fixed case. It is insurance for the case where iOS still lays the web view
out edge to edge — a home-screen app added *before* this change keeps the
old status bar style until it is removed and re-added — and for any browser
that reports an inset.

**Decision 4 — the frost goes on a pseudo-element, not on the surface that
holds the content.**

On iOS, `backdrop-filter` on an element also softens that element's own
content: the site header's logo and icons came out blurred while the page
below them stayed crisp (the operator's report). The frosted layer is now a
`::before` behind the content — the blur belongs to the layer behind, not to
the content's own surface.

The composite is unchanged: the blurred page behind, with the surface's own
colour over it at the same opacity (`--psalter-frost-tint`).

*Alternative considered:* drop the frost altogether (an opaque bar). Rejected
— the frosted look is worth keeping, and the pseudo-element keeps it.

*Careful:* the class is unlayered CSS, so it beats Tailwind's layered
utilities. It must therefore NOT set `position` — doing that silently
overrode `sticky` on the sing view's top bar (it stopped sticking, and the
notation region moved up under it). Each surface carries its own position.

**Decision 5 — nothing at the top of the viewport is frosted.**

The operator's observation settled it: pulling the page down a little made
the softness at the very top disappear. That is the scroll boundary moving
— iOS samples the backdrop at the boundary, and a frosted surface there
renders a soft smear of the page's top edge. The site header and the sing
view's top bar are therefore plain, opaque surfaces; the frost stays on the
surfaces further down (the sing view's bottom bar, the recording bar), where
there is no boundary to smear.

*Alternative considered:* keep the frost and leave a band of the page's own
background below the header. Rejected — the smear is a property of the
backdrop sampling, not of the band's height.

**Decision 6 — a fixed edge strip stops iOS 26's blur.**

The behaviour was found by searching, not by guessing: **iOS 26 and later
draw a progressive blur over the top of an installed web app** — about 40pt
past the status bar, at rest — and no meta tag turns it off. WebKit bug
325807 describes the status-bar area being covered in standalone and
fullscreen display modes "regardless of the
`apple-mobile-web-app-status-bar-style` value or its absence". The same
behaviour was hit and fixed in gravesisme/planestro#558 in November 2026,
confirmed on an iPhone; its commit message records the mechanism: *"WebKit
leaves it out, filling the status bar with a colour instead, when the box it
finds 4px under the middle of the top edge is position fixed or sticky,
nearly as wide as the page and has a background."*

The strip is that box: `position: fixed`, `inset: 0 0 auto`, full width,
`height: max(env(safe-area-inset-top, 0px), 11px)` — more than 10px deep, as
WebKit's sampling requires — with `background: var(--background)` and
`background-clip: text`, so it paints nothing (there is no text to clip it
to) and takes no taps (`pointer-events: none`). It is shown only in an
installed app, and only on iOS (`@supports (-webkit-touch-callout: none)`).

*Alternative considered:* make the site header itself the qualifying box (it
is sticky, full width and has a background). It did not stop the blur —
which is why the strip sits above the header in the hit-test order: the
sampling never looks beneath the element it hits.

Sources: WebKit bug 325807; gravesisme/planestro#558 and its fix
(#574); Joe Bell's "Status bar & theme colour" reference for WebKit's
`LocalFrameView::fixedContainerEdges` sampling rules.

**Decision 7 — where the device reports a band, the band is painted solid.**

The frost on the header covers the whole header, including the padding area
at the top. Where iOS does not hand the band to the OS (a home-screen app
added before the status bar style changed keeps the old arrangement), that
area shows the blurred page through the header's own translucency — the
"shaded strip". The band is therefore painted solid, above the frost; where
iOS owns the band the inset is 0 and the element has no height at all.

**Decision 8 — the build id was shown in the header while this was being
diagnosed, and removed once it was not needed.**

An iOS home-screen app caches its web app, so the app on a phone can be
weeks behind the preview while the preview serves something new, and the
symptom ("the top of the page looks wrong") has no visible cause. A build id
chip in the header — the Next.js BUILD_ID, already on `<html
data-build-id>` — made that visible at a glance while the cause was being
found. The operator's ruling, once it was fixed: the chip comes out, since
the footer already carries the build for a logged-in admin, on production
too.

**Decision 9 — the standalone check has one implementation.**

`src/lib/device.ts`'s `isStandaloneDisplayMode()` is the only check;
`SiteHeader` uses it, as it did before.

## Risks / Trade-offs

[Risk] A home-screen app added before this change keeps the old status bar
style → The operator must remove it and re-add it (iOS reads the status bar
style when the web app starts, and a cached home-screen app may keep the
old one). Decision 3 covers the symptoms in the meantime.

[Risk] An opaque status bar in the system dark appearance is dark, while the
site may be in its light theme (the site's theme toggle can be set to
light independently of the system) → A visible seam above a cream header. It
is the site's own theme that decides; the operator's phone is the judge.

[Risk] The sing view's region height is expressed in a Tailwind arbitrary
value and a couple of inline styles; changing it could break the "the sing
view does not scroll the document" invariant → The existing Playwright
measurement (`node scripts/measure-document-scroll.mjs <url> 390 844`) is
the check, and it is part of the tasks.

## Open Questions

- Whether the operator prefers `'black'` (a black band in both appearances)
  to `'default'` (a band that follows the system). One line in
  `src/app/layout.tsx`.
