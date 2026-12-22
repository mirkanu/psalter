# Design

## D1 — The inset is a CSS custom property, not a prop

The sing view's region height is a Tailwind arbitrary value
(`h-[calc(100dvh - 104px - var(--psalter-top-inset))]`), and the same
arithmetic appears in an inline style for the case where the top bar hides.
Passing the bar's height down as a React prop would mean threading it through
`SingingView`, whose props are already long, and it would mean the sing view
knows about precenting.

A custom property solves it without either. The precenting route sets
`--psalter-precent-inset` on a wrapper, and the sing view's arithmetic
subtracts it. Every other page leaves it at `0px`, so the arithmetic is
unchanged there.

**Alternative rejected**: a prop, `precentInsetPx`. It would need the sing
view's own page to know about the precenting route's bar, and the route
already knows about the sing view.

## D2 — The wrapper is `display: contents`

The precenting route renders the bar and the sing view as siblings. The
property has to be set on something that is their common ancestor, or on each of
them. A wrapper that generated a box would change the layout: the bar and the
sing view would no longer be siblings in the flow, and the sing view's region —
which is sized from the viewport, not from its parent — would sit differently
in the document.

`display: contents` generates no box. The bar and the sing view stay siblings
in the flow exactly as before, and only the custom property is new. Custom
properties inherit through the element tree, not the box tree, so a
`display: contents` element still passes them down to its children.

## D3 — One exported constant

`PRECENTING_BAR_HEIGHT` is exported from `PrecentingBar.tsx` and used by the
bar's own inline style, by the precenting route's wrapper, and by the loading
skeleton. A number written in three places is a number that will drift: the
skeleton would still be 10 px taller than the real bar, and the region's
arithmetic would be off by the difference.

The bar's height was `h-9` (36 px) before this change; the constant is 36 and
the class is gone, so the two cannot disagree.

## D4 — The skeleton carries the property too

The precenting route's `loading.tsx` renders its own skeleton of the precenting
bar and its own height for the sing view's region. If it did not subtract the
inset, the skeleton would be 36 px taller than the page it stands in for, and
the page would shift when the real content arrived — the same jump the fix is
about, in the other direction.

## D5 — The measurement is a re-runnable script

`scripts/probe-precenting-layout.mjs` measures the region's box, the view
area's bottom, the bottom bar's top and the document's scroll height, with and
without the bar. It is the same script that produced the numbers in the
proposal, and it is the evidence that the fix works — the way
`scripts/measure-document-scroll.mjs` is the evidence for §5 of the visitor
workflows doc.
