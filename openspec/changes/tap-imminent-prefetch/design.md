# Design — tap-imminent prefetch

## The problem, restated precisely

PR #149 turned off site-wide link prefetch. That removed a storm — the psalm listing issued **213** route-payload requests covering **53** pages, all at once, all at the origin — and it cost the most common transition in the site: the listing → psalm tap went from **93 ms** to **140 ms**.

The 93 ms was never a real baseline. It was an accident of the storm: with all 136 tiles prefetched, the clicked tile was already in the browser's segment cache, so the tap found its payload and navigated without waiting. Turn the storm off and the payload is fetched at the moment the tap commits.

The two behaviours are the same knob at opposite settings, and both are wrong:

| | prefetch on load | prefetch on tap |
|---|---|---|
| requests when the listing renders | 213 | 0 |
| time from tap to psalm rendered | 93 ms | 140 ms |

`docs/research/visitor-workflows.md` §"Prefetch on hover is the wrong primitive" (Fact 5) already names the third option, and names it for exactly this reason: on a phone there is no hover, so the only intent signal available is the touch itself. The doc says prefetch should fire on **tap-imminent** (the first touch on the target) and on idle-after-render for the sing view.

What was missing was the primitive.

## Why not just turn `prefetch` back on for the tiles

Because that is the storm, verbatim. But it is worth being precise about *why*, because Next.js 16's implementation makes the obvious workaround fail.

Next 16's `Link` has two prefetch paths, both in `node_modules/next/dist/client/components/`:

- **On viewport.** `mountLinkInstance` registers the link in the `prefetchable` map and attaches an `IntersectionObserver` (`links.js:132-140`, `observeVisibility`). When the link intersects, `onLinkVisibilityChanged` schedules a prefetch task at `PrefetchPriority.Default` (`links.js:203-220`). This is the storm: 136 tiles, each of which becomes visible.
- **On intent.** `onMouseEnter` and `onTouchStart` on the anchor call `onNavigationIntent` (`next/dist/client/app-dir/link.js:325-354`), which reschedules the same task at `PrefetchPriority.Intent`.

The trap is that the intent path is gated on the *same* flag as the viewport path:

```js
// link.js:108
const prefetchEnabled = prefetchProp !== false;
// link.js:350
if (!prefetchEnabled) { return; }
```

So there is no `prefetch` prop value that gives intent-prefetch without viewport-prefetch. `prefetch={false}` (what our `Link` wrapper passes by default) disables both; `prefetch={true}` or `prefetch={null}` enables both. The two cannot be separated through the `Link` component.

Our `Link` wrapper therefore has to stay as it is — `prefetch={false}` by default — and the tap-imminent behaviour has to come from the router API directly.

## The mechanism

`router.prefetch(href, options)` from `next/navigation`.

```js
// next/dist/client/components/app-router-instance.js:291-330
prefetch: (href, options) => {
  const prefetchKind = options?.kind ?? PrefetchKind.AUTO;
  switch (prefetchKind) {
    case PrefetchKind.AUTO:  fetchStrategy = FetchStrategy.PPR; break;
    case PrefetchKind.FULL:  fetchStrategy = FetchStrategy.Full; break;
  }
  prefetch(href, actionQueue.state.nextUrl, actionQueue.state.tree, fetchStrategy, options?.onInvalidate ?? null);
}
```

`kind: 'full'` is required, and it is not the default. The default (`'auto'`) resolves to `FetchStrategy.PPR`, which for a route that does not support per-segment prefetching is downgraded to `FetchStrategy.LoadingBoundary` (`segment-cache/scheduler.js:465-466`) — that is, it prefetches only up to the nearest loading boundary, which for `/psalms/[slug]` is the page segment we actually want. `FetchStrategy.Full` fetches the whole route payload, which is what warms the navigation.

`PrefetchKind` is Next's internal string enum and is not re-exported from any public entry point (`next/navigation` does not export it; `node_modules/next` has no `exports` map, so a deep import would work). Rather than depend on Next's internals, the implementation passes the literal `'full'` behind one commented, contained cast. The runtime value of `PrefetchKind.FULL` is the string `'full'` — `node_modules/next/dist/client/components/router-reducer/router-reducer-types.js:53-56`.

### Which signal

`pointerdown`.

It is the earliest pointer signal that is available for every input device (mouse, touch, pen), and it fires before `touchstart` for touch input. The prefetch needs a head start: the gap between a finger going down and the click committing is typically 50–150 ms, and the route-payload fetch on this site measures ~20–50 ms warm. The prefetch therefore has time to land inside the gap.

`focus` is included as a second intent signal, because a keyboard user has no pointer signal at all and `pointerdown` never fires for them.

Neither handler calls `preventDefault`. The prefetch warms a cache; the `Link`'s own click handler still runs and still performs the navigation. A prefetch that fails, times out or is rejected is swallowed — the navigation proceeds and fetches on demand, exactly as it does today.

### One request per target

The prefetch is issued once per href per mounted element. A `useRef` holds the last href that was prefetched, so a press-release-press on the same tile does not fetch the payload twice, and the segment cache's own cache-key dedupe handles the rest.

### The button form

The psalm tile renders in two shapes:

- a `<Link href={/psalms/${slug}}>` when the grid is a plain navigation grid;
- a `<button onClick={…}>` when the grid reports a selection upward (`PsalmListingGrid`'s `onSelect`).

The button form is used by all three modes of the modal picker, and only one of them navigates:

| Mode | Selection does | Navigates? | Prefetch? |
|---|---|---|---|
| A — add to a precenting set | records a psalm and a verse range | no | **no** |
| B — pick a tune | records a tune | no | **no** |
| C — jump to the psalm | navigates to `/psalms/{slug}` | yes | yes |

Prefetching in Modes A and B would be a request for a page nobody visits. So `PsalmListingGrid` grows one optional prop that says what the selection will lead to, and the modal passes it in Mode C only.

```ts
/** Where the grid's selection leads, when it leads anywhere. null = it does not navigate. */
selectionHref?: (psalm: PsalmRow) => string | null
```

`PsalmNumberBox` then computes its prefetch target as: the link's own href in the link form, or `selectionHref(psalm)` in the button form.

## The primitive

`src/lib/use-tap-imminent-prefetch.ts` — one hook, `'use client'`:

```ts
export function useTapImminentPrefetch(href: string | null | undefined): {
  onPointerDown: () => void
  onFocus: () => void
}
```

One unit, used by the listing grid's tiles and by the modal picker's tiles. The precenting left/right navigation already gets its prefetch from the site-wide `Link` wrapper (PR #149 opted those links back in) and is not touched by this change, but the primitive is shaped so that it could be.

## Measurement

The existing harness is `scripts/probe-nav-transitions.mjs`, which reports listing-load route-payload requests, the listing → psalm tap, and the psalm → next-psalm nav.

Two things about it need changing for this work:

1. **The tap needs a realistic hold.** `locator.click()` with the default `delay: 0` puts `pointerdown` and `pointerup` microseconds apart, which is faster than any human finger and gives the prefetch no time to land. The harness must use a delay that matches a real tap (a `pointerdown` → `click` gap of ~100–150 ms) for both arms, or the comparison is meaningless.
2. **Both arms must use the same delay.** The 140 ms figure was measured with the old harness; the comparison that matters is prefetch-on vs prefetch-off at the same hold.

The acceptance target, in the issue's own terms: the listing → psalm tap returns to **≤ 93 ms** — the pre-#149 baseline — with the listing load still issuing **0** route-payload requests.

The methodology already established for this repo applies: prebuild both slots, alternate between arms round by round to cancel drift, discard a warm-up pass, n ≥ 9 per arm, compare medians.

### How the two arms are actually separated

Two methods are available, and the honest one is the second.

**One build, network interception.** `probe-nav-transitions.mjs --arm off` aborts the prefetch's route-payload request at the network layer while the pointer is down, and releases it the instant the click commits. It keeps both arms on one build, one server and one session, which is attractive. But an **aborted** request is not the same state as **no** request: it leaves a failed entry in the client router cache, where a build without the prefetch leaves no entry at all. It is a fair proxy, not the real thing.

**Two builds, one server.** `scripts/probe-tap-prefetch-arms.mjs` alternates between two preview slots — one built with the tap-imminent prefetch, one built without it — round by round, swapping which slot the preview unit serves. Both arms then run on the same box, the same server process, the same browser and the same page, and the only difference is whether the build contains the primitive. This is the measurement of record; the interception arm remains in the harness as a cheap cross-check.

The harness also counts the route-payload requests **per signal**: `rscDuringHold` (what the prefetch issued during the hold, before the click commits) and `rscDuringTap` (the prefetch plus whatever the navigation itself needed). A warm prefetch shows as one request during the hold and no extra during the navigation.

## Alternatives rejected

- **Re-enable `prefetch` on the tiles.** The storm. Next 16 offers no way to have the intent path without the viewport path (§ above).
- **`prefetch={null}` (Next 16's new default).** Cheaper per link than `prefetch={true}` (PPR rather than full), but it is still viewport-driven, and it still fires for 136 tiles. It is a smaller storm, not the absence of one.
- **Prefetch on `mouseenter`/`touchstart` via the `Link`'s own props.** Gated on `prefetchEnabled`, so it re-enables the viewport path (see above).
- **Prefetch the whole listing's targets on idle after render.** That is the storm again, just deferred. `docs/research/visitor-workflows.md` reserves idle-after-render for the *sing* view, where there is exactly one likely target.
- **Hand-rolled `fetch` of the RSC payload.** It would populate the HTTP cache but not Next's segment cache, so the navigation would still issue its own request. It would be a second fetch dressed up as a first.
- **Prefetch on `mousedown`/`touchstart` instead of `pointerdown`.** `pointerdown` covers mouse, touch and pen with one handler, and fires no later than the alternatives.

## Risks

- **The prefetch competes with the navigation it is meant to help.** Next's segment cache keys prefetch tasks by cache key and the navigation reads the same cache, so an in-flight prefetch is reused rather than duplicated. This is verified by measurement, not assumed.
- **A prefetch that never gets used is a wasted request.** Bounded at one request per tap, which is one request the visitor asked for by tapping. It is not always a request for a page that gets visited: `pointerdown` fires before the visitor knows whether the press will become a click, so a press that turns into a drag-off prefetches a route nobody goes to.
- **Keyboard focus is a weaker signal than a tap.** Tabbing across the 136-tile listing would issue one full-route prefetch per tile — the same origin burst as the viewport storm PR #149 removed, only paced by the tab key. The focus handler therefore prefetches only on `:focus-visible`, i.e. only when the focus came from the keyboard.
- **The `Link` wrapper's contract.** It stays as it is: prefetch off by default, opt in explicitly. This change does not alter it, and it does not become the place the tap-imminent behaviour lives.

## Files

| File | Change |
|---|---|
| `src/lib/use-tap-imminent-prefetch.ts` | new — the primitive |
| `src/components/PsalmNumberBox.tsx` | new `prefetchHref` prop; the pointer/focus handlers |
| `src/components/PsalmListingGrid.tsx` | new `selectionHref` prop; passes the prefetch target down |
| `src/components/PsalmPickerModal.tsx` | Mode C passes `selectionHref` |
| `src/components/PsalmNumberBox.test.tsx` | mock `next/navigation`; assert the prefetch fires |
| `docs/research/visitor-workflows.md` | record that the primitive now exists and who uses it |
| `scripts/probe-nav-transitions.mjs` | a realistic tap hold, and the two arms |
