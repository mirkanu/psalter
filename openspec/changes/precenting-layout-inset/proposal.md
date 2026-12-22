# Proposal

## Why

In precenting mode the bottom line of the lyrics is covered by the fixed bottom
bar. The cause is mechanical, and it was measured on the preview at 390×844
before this change was written:

The sing view's region is a fixed height — `h-[calc(100dvh - 104px -
var(--psalter-top-inset))]` on a phone — and the notation scrolls inside it.
The height subtracts the chrome stacked *above* the region: the site header
(56 px) and the top bar (48 px). The precenting route stacks a **third** piece
of chrome above that: the green precenting bar, 36 px tall. Its height was
never subtracted.

The measurement:

| | `main` top | `main` bottom | view area bottom | document scroll height |
|---|---|---|---|---|
| without the bar | 106 | 846 | 802 | 846 |
| with the bar | 142 | 882 | 838 | 882 |

With the bar in place the region's bottom is 882 px on an 844 px screen, and
the bottom bar's top is at 799 px — so the last 39 px of the lyrics sit under
it. The document's own scroll height also grew by the same 36 px, which breaks
the sing view's own rule that its document does not scroll
(`docs/research/visitor-workflows.md` §5): iOS Safari collapses its URL bar
when the document scrolls, and this made it do that on the precenting route.

## What Changes

- A CSS custom property `--psalter-precent-inset` (default `0px`) carries the
  height of the precenting bar. The precenting route sets it; every other page
  leaves it at zero, so no other page's geometry changes.
- The sing view's region height — both the Tailwind arbitrary values and the
  inline styles used when the top bar hides — subtract the inset.
- The precenting route's loading skeleton uses the same arithmetic, so the
  skeleton's geometry is the page's geometry.
- The bar's height becomes one exported constant, `PRECENTING_BAR_HEIGHT`, used
  by the bar, the skeleton and the layout arithmetic, so the three cannot drift
  apart.

No behaviour changes beyond the layout. Nothing is stored, and no route changes.

## Capabilities

### Modified Capabilities

- `layout/sing-view-scroll`: the sing view's region subtracts every piece of
  chrome stacked above it, including the precenting bar.

## Impact

- **Changed**: `src/app/globals.css` (the property), `src/components/singing/SingingView.tsx`
  (the height arithmetic), `src/app/precent/[id]/sing/[pos]/page.tsx` (the wrapper
  that sets the property), `src/app/precent/[id]/sing/[pos]/loading.tsx` (the
  skeleton), `src/components/precent/PrecentingBar.tsx` (the exported height).
- **No schema change**, **no data change**, **no route change**.
- The sing view's region is shorter by 36 px on the precenting route only.
