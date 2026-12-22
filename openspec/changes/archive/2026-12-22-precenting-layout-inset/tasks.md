# Tasks

Covers tracker issue **#289** — *In precenting mode the bottom line of the
lyrics is covered by the bottom bar*.

## 1. The inset

- [x] 1.1 (#289) Add `--psalter-precent-inset` to `:root` in `src/app/globals.css`, defaulting to `0px`, and document what it is for. Verify by reading the stylesheet: no other page's geometry depends on it.
- [x] 1.2 (#289) Export `PRECENTING_BAR_HEIGHT` from `src/components/precent/PrecentingBar.tsx` and set the bar's height from it. Verify with a component test that the bar's rendered height is the constant.
- [x] 1.3 (#289) Subtract the inset from the sing view's region height in `src/components/singing/SingingView.tsx` — the Tailwind arbitrary values and the inline styles used when the top bar hides. Verify with a component test that the region's class list and style both name the inset.
- [x] 1.4 (#289) Set the inset on the precenting route (`src/app/precent/[id]/sing/[pos]/page.tsx`) through a `display: contents` wrapper, so the layout is unchanged and only the property is new. Verify with a probe that the bar and the sing view are still siblings in the flow.
- [x] 1.5 (#289) Apply the same arithmetic to the precenting route's loading skeleton (`src/app/precent/[id]/sing/[pos]/loading.tsx`). Verify by reading it against the page it stands in for.
- [x] 1.6 (#289) Put the region's geometry in `src/lib/sing-view-region.ts` — the two class strings and the style object — so the three cases (the height, the hidden-chrome height, the hidden-chrome margin) are one place and are unit-tested. Verify with unit tests that the height subtracts the precenting bar and the margin does not.

## 2. Verification

- [x] 2.1 (#289) Measure the precenting route's geometry on the preview at 390×844 with `scripts/probe-precenting-layout.mjs`: the region's bottom is above the bottom bar's top, and the document's scroll height does not exceed the viewport's — with the chrome showing **and** with it hidden.
- [x] 2.2 (#289) Check the type check and the full test suite against the `master` baseline: no new failures.
