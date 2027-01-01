# Visitor Workflows Research — v2.x Public Site

**Domain:** How real visitors use `psalter.cprc.co.uk`, and which trade-offs that puts on every UX, performance, caching, and prefetch decision
**Researched:** 2026-09-27
**Confidence:** HIGH for the user-jobs taxonomy (direct user description, corroborated by route inspection). HIGH for the caching-state facts (verified against source tree at the same date).

**Updated 2026-11-08 — hosting and caching state moved on; the user-jobs taxonomy did not.**
The five facts in the TL;DR and the persona analysis in §1 are still current and still binding.
The *caching state* they sit on is not: the site left Vercel/Neon and returned to a Hetzner VPS
(Cloudflare Tunnel → PM2 → a local Postgres) on 2026-09-07, and ISR was switched on for the
public psalm/tune/explore routes after this doc was written. §2 now records the verified
directives from the current source tree; the §4 default-view question was also settled since
(Phase 21, D-01) and is annotated below.

**Corrected 2026-11-08 (second pass):** §2 previously said the public content routes are
"never revalidated". That is true of `/psalms`, `/psalms/[id]/study`, `/tunes/[slug]` and
`/explore/*`, but **not** of `/psalms/[id]` or `/tunes` — T2's `unstable_cache` lowers those two
routes' effective revalidate to 86400. This doc had already recorded the contradicting
evidence (`s-maxage=86400` for `/psalms/[id]`, issue #95) without reconciling it with the
"never revalidated" wording. The two claims are now consistent; see §2 and
`docs/research/cache-tactics.md` §3.5.

**TL;DR — the five facts that matter**

1. **Nobody comes to read psalms.** Every visit is a *sing* visit. Pages exist to support the sing view, not the other way round.
2. **Traffic is tiny.** ~1 visitor/day on average, ~12 on Sundays. Any TTL-based cache (Next.js `revalidate`, CDN TTL, in-memory LRU) is functionally no-cache because the cache will evict before the second hit lands.
3. **The sing view is the only latency-critical path.** Every other route tolerates 1-second cold hits. The sing view must be warm or sub-100 ms cold — anything else makes a church service visibly pause.
4. **The precentor is the only person who uses `/precent`.** It is owner-only (Better Auth session check in `src/middleware.ts`). Optimising it for *other* visitors wastes time.
5. **The site is mobile-first.** ~90 % of visitors are on phones. All routes are designed for phone viewports first; on desktop, a banner is rendered at the top of every page saying **"This website is optimised for use on phones."** (`src/components/DesktopOptimisedBanner.tsx`, rendered in `src/app/layout.tsx`). Anything that assumes a desktop mouse — hover-to-prefetch, hover-to-reveal menus, fine click targets — is the wrong shape for the actual user.

These five facts drive every caching / prefetch / ISR / default-view choice on this site. If a future proposal contradicts one of them, the proposal is wrong, not the fact.

---

## 1. The two visitor personas

### 1.1 The "normal" singer (congregation member)

The 1-visitor/day and 12-visitor/Sunday traffic comes almost entirely from this person. They want to *sing*, not browse. **They are on a phone, in a church pew, often with one hand holding the device and the other resting on a Bible or hymnal.** Any interaction design that requires a precise tap, a hover, or a desktop-sized viewport is wrong for this user.

**They pick a psalm in one of three ways:**

| Flow | When | Route(s) | Mobile notes |
| --- | --- | --- | --- |
| **Known psalm** | Sunday services; the minister has chosen the psalms. The singer just needs to follow along. | `/psalms` list → `/psalms/[id]` (sing view). "Power users" open the global search from the top-bar magnifier (mobile: hamburger sheet). | The psalm list is a single-column scroll on phones. The search modal opens full-screen on mobile (verified in `GlobalSearchClient`). |
| **Mood / topic match** | Personal devotions; they want a psalm that fits their Bible reading or mood. | `/explore` (topics, messianic, authors) → psalm detail | `/explore` is a phone-first grid; tapping a topic card drills into the psalm list for that topic. |
| **Sequential reading** | Personal devotions; they want to sing through the psalter in order. | `/daily` | `/daily` resolves to a single psalm per day; one tap to sing. |

In **all three flows**, after the first psalm the singer uses the **modal psalm picker inside the sing view** to jump to the next psalm (Mode C navigation in `PsalmPickerModal`). This is the highest-traffic transition in the site, and the one most sensitive to latency. On phones this modal opens as a near-full-screen sheet, so prefetching on idle (not just hover) is what makes it feel instant — hover prefetch would never fire.

**Tune behaviour.** They rarely change the recommended tune. Power-user singers may swap to an alternate tune for a specific psalm (Mode A flow inside the same modal), but the modal is fundamentally a *navigate-to-next-psalm* control, not a tune selector. Most of the time the singer takes the recommended tune as-is. (The precentor is the one who overrides tunes, while building a set; the singer in the pew trusts the chosen tune.)

**Display preference.** Most singers cannot read music and use the **lyrics-only** view. The default view is now `legacy` for fresh visitors (Phase 21, D-01 — `SingingView.tsx` initialises `useState<ViewMode>('legacy')`), with `staff` remaining the localStorage fallback. The default is a deliberate trade-off: staff-inline is the long-term goal for the congregation (church-wide music-literacy push), so the layout stays available even though most singers will change it once. **This trade-off is the reason this doc exists — see §4.**

**Study view.** Infrequently, a singer will switch to the psalm study view (`/psalms/[id]/study`) to read the commentary for the psalm they are singing.

### 1.2 The precentor (Manuel)

Owner-only (Better Auth middleware, `src/middleware.ts` matcher includes `/precent` and `/precent/:path*`). The only person who hits `/precent` is Manuel, and he is on a laptop or tablet (not a phone) when he does so. The precentor flow is the **one place on the site where desktop-first design is appropriate** — precenting sets are built in advance on a larger screen, then used during the service on the same larger screen. Treat the whole `/precent` subtree as a private admin surface.

**Two workflows:**

1. **Build a precenting set** (usually 4 psalms), occasionally override the recommended tune for one of them. Done ~1 hour before a Sunday service. This is the only workflow where tune choice matters, and it is precentor-only.
2. **Lead the service.** Open the set at `/precent/[id]/sing/[pos]`, then **navigate between the set's psalms with the left/right buttons in the sing view** (Mode A flow in `PsalmPickerModal`). Every transition is a full server render of a new `/precent/[id]/sing/[pos]` page — this is the most-tapped transition during a service. The precentor is physically standing at the front of a church with this view open; latency here is the most visible latency on the entire site.

A rare third flow is **tune review** at `/tunes` — used while working toward the long-term goal of one unique tune per psalm versification (~170 versifications, currently ~70 recommended tunes). This is also precentor-only and laptop-only.

---

## 2. Critical-route inventory (with verified caching state)

| Route | Persona | Latency-critical? | Cache behaviour today |
| --- | --- | --- | --- |
| `/psalms/[id]` (sing view) | Singer on phone | **YES** — every Sunday service hits it; also the modal-picker target | `force-static` + `revalidate = false` + `generateStaticParams` (verified, `src/app/psalms/[id]/page.tsx`) — prerendered at deploy time (T1). **Effective revalidate is 86400, not `false`** — T2's `unstable_cache` lowers it; see `cache-tactics.md` §3.5. |
| `/precent/[id]/sing/[pos]` | Precentor on laptop | **YES** — every service, every psalm in the set | `force-dynamic` (verified). Auth-gated; cold path also pays the Better Auth login POST + DB write. |
| `/psalms/[id]/study` | Singer on phone (rare) | No — infrequent | `force-static` + `revalidate = false` + `generateStaticParams` (T1) |
| `/precent/[id]` (set detail) | Precentor on laptop | No — used <1× per service to *create* a set, then never revisited | `force-dynamic` |
| `/precent` (list) | Precentor on laptop | No — cheap list view | `force-dynamic` |
| `/psalms` (list) | Singer on phone | No — singer goes here once per session to start; cheap once warm | `force-static` + `revalidate = false` (T1) |
| `/explore/*` | Singer on phone (devotions) | No — low traffic | `force-static` + `revalidate = false` + `generateStaticParams` (T1) |
| `/daily*` | Singer on phone (devotions) | No — low traffic | `/daily` is `force-static`; `/daily/[day]` is `force-dynamic` (it has `generateStaticParams` *and* `force-dynamic` — the latter wins). |
| `/tunes*` | Precentor on laptop | No — rare workflow | `force-static` + `revalidate = false` + `generateStaticParams` (T1). `/tunes` (the list) also has an **effective revalidate of 86400** — T2's `unstable_cache` lowers it; see `cache-tactics.md` §3.5. `/tunes/[slug]` is genuinely `false`. |

**Verified observation (2026-11-08):** the public content routes — `/psalms`, `/psalms/[id]`,
`/psalms/[id]/study`, `/tunes`, `/tunes/[slug]`, `/explore/*` — are now `force-static` with
`revalidate = false` and `generateStaticParams`: they are **prerendered at deploy time**. The
`/precent` subtree stays `force-dynamic` because it is session-scoped. That split means **a
database change is not visible until a redeploy** — see the ISR section of `AGENTS.md`.

**Correction (2026-11-08, second pass):** an earlier version of this paragraph said these
routes are "**never revalidated**". That is true of `/psalms`, `/psalms/[id]/study`,
`/tunes/[slug]` and `/explore/*`, but **not** of `/psalms/[id]` or `/tunes` — the two routes
that consume the T2-cached read helpers in `src/db/queries/tunes.ts`. T2's
`unstable_cache(..., { revalidate: 86400 })` lowers those two routes' *effective* revalidate
to **86400**, so they rebuild at most once per 24 h on their own. Measured:
`prerender-manifest.json` gives `initialRevalidateSeconds` = 86400 for 199 routes (150 base
psalms + 13 `a` + 13 `b` + 22 psalm-119 verse-range subsections, plus `/tunes`) and `false`
for 966. `docs/research/cache-tactics.md` §3.5 has the mechanism and the evidence.

Caching below the framework still applies: in the helper functions (`db/queries/*.ts`) via
`unstable_cache`, and at the Cloudflare edge in front of the VPS. The Cloudflare Cache Rule
layer (Phase 19, Layer 3) adds `s-maxage` on the T2 route globs; `/psalms/[id]` was measured
returning `x-nextjs-cache: HIT` with `s-maxage=86400` (issue #95).

**Verified warm-path behaviour:** production TTFB on `/precent/42/sing/1` is ~77 ms warm vs ~1,560 ms cold; `/psalms/42` is ~64 ms warm vs ~1,243 ms cold (per the recent comparison captured in issue #82 thread). Both the edge layer and the in-process `unstable_cache` contribute to the warm path; the cold path is dominated by Chromium cold-launch on the precent view and the app → Postgres round trip.

---

## 3. What this means for caching, prefetch, and ISR

**Trade-offs are forced by §1's facts, not negotiable.**

- **A 24-hour TTL is functionally no-cache** (Fact 2). Edge or in-process cache misses almost every request; the only requests that hit a cache are back-to-back (warm path) and Sunday peaks (warm path). This argues **against** relying on long-TTL caches for hit-rate and **for** warming strategies (client prefetch on idle/tap, `revalidateTag` on edit, pre-warmed routes, persistent edge cache for the literal subset of routes a single user actually visits).
- **Prefetch on hover is the wrong primitive** (Fact 5). On a phone there is no hover; on the desktop banner the user is being told this is the wrong device for them. The `Link` prefetch-on-hover behaviour Next.js gives by default is wasted budget. Prefetch should fire on **idle-after-render** (the sing view is now stable, so the modal-picker target psalm is the most likely next psalm) and on **tap-imminent** (the first touch on the modal trigger). PR #79 begins this work.
- **The modal psalm picker (Mode C) and the precenting left/right buttons (Mode A)** are the two transitions that must be prefetched. Both push the user to a `/psalms/[id]` or `/precent/[id]/sing/[pos]` URL that costs 1+ second cold. A 50 ms prefetch pays for itself on the first tap.
- **The sing view is now a prerendered route** (`force-static` + `revalidate = false` + `generateStaticParams`), so it is served as static HTML from the edge without touching the database at request time. The cost of that choice is **staleness**: a psalm or tune edit does not appear until a redeploy. (Strictly, `/psalms/[id]` and `/tunes` also rebuild themselves every 24 h because T2 lowers their effective revalidate — so an edit can surface within a day without a redeploy. A redeploy is still the only way to make it appear *now*, and the only reliable way for a full re-import. See §2 and `cache-tactics.md` §3.5.) The `revalidatePath` / `revalidateTag` calls wired into `/api/precent/**` handle the paths that matter at request time, but a full re-import of the database still needs `bash scripts/deploy.sh`.
- **Lyrics-only rendering is dramatically cheaper than staff-inline** (no ABC notation payload, no staff SVG). The default-view decision affects the whole bundle, not just runtime cost. See §4.
- **The mobile-first design constraint also drives prefetch selection** (Fact 5): on phones the only prefetch signal we have is **idle-after-render** and **tap-imminent**. There is no hover. The precentor desktop view is the only place where hover-prefetch is even possible, and the left/right buttons there are already being tapped within seconds of page load — tap-imminent prefetch covers it.

### The tap-imminent primitive (issue #150, implemented 2026-12-06)

The primitive named above now exists. It lives in `src/lib/use-tap-imminent-prefetch.ts`, and it prefetches **one** route, at the moment the visitor signals intent for it, and nothing else.

- **It fires on `pointerdown`** — the earliest pointer signal there is for mouse, touch and pen alike — **and on `focus`**, so a keyboard user gets the same head start. On a phone the touch itself is the only intent signal there is, which is the whole reason this primitive is the right one and hover-prefetch is not. The focus handler only prefetches when the focus is **`:focus-visible`** (i.e. it came from the keyboard): without that check, tabbing across the 136-tile listing would issue one full-route prefetch per tile — the same origin burst as the viewport storm, only paced by the tab key.
- **It uses `router.prefetch(href, { kind: 'full' })`.** The `kind` matters. The default (`'auto'`) resolves to a partial prefetch that stops at the nearest loading boundary, and `/psalms/[id]` has one (`src/app/psalms/[id]/loading.tsx`), so the partial prefetch would warm the boundary rather than the psalm page. `full` fetches the whole route payload.
- **It cannot be done with `<Link prefetch>`.** Next 16 gates its own touchstart/mouseenter prefetch on the same `prefetchEnabled` flag as its viewport prefetch (`next/dist/client/app-dir/link.js:108` and `:350`), so there is no prop value that gives the intent path without the viewport path — and the viewport path is the storm (213 requests over 53 pages). The router API can be given one target at a time; the `Link` component cannot.
- **It is used by the psalm tile grid** (`PsalmNumberBox`, `PsalmListingGrid`) **and by the modal psalm picker in Mode C** (`PsalmPickerModal`). Modes A and B deliberately do not use it: their selection records a value and closes, so prefetching a psalm page would be a request for a page nobody is going to visit.
- **The site's `Link` wrapper is unchanged.** It still has prefetch off by default, and the tap-imminent behaviour does not live there.

Two known limits of the primitive, recorded so they are not rediscovered as surprises:

- **An abandoned press still spends a request.** `pointerdown` fires before the visitor knows whether the press will become a click, so a press that turns into a drag-off prefetches a route nobody visits. It is bounded at one request per tile, and "the visitor signalled intent" is a fair description of what happened — but the request is not guaranteed to be used.
- **A failed prefetch is invisible by construction.** Next's segment cache swallows a network failure inside `router.prefetch`, so there is nothing to catch; the navigation is unaffected either way and the payload is fetched on demand.

Measured on the beta preview — see `scripts/LATENCY-MEASUREMENT.md` for the method and the numbers.

For the concrete layer-by-layer plan, see issue #82 (*Cold-vs-warm latency — consolidated caching + prefetch strategy*) and PR #83 (`unstable_cache` machinery), PR #79 (non-blocking `Link` wrapper). This doc is the *why*; #82 is the *how*.

---

## 4. Default view mode — settled in Phase 21

**Status: decided in Phase 21 (D-01).** The default is now `legacy` for fresh visitors
(verified: `SingingView.tsx` initialises `useState<ViewMode>('legacy')`; the localStorage
fallback remains `'staff'`). This doc's original question — `lyrics-only` vs `staff` — was the
pre-Phase-21 framing and no longer describes the choice that was actually made. The original
arguments are kept below because they still explain *why* the default is a live question.
Arguments:

- **For `lyrics-only` default:** most visitors can't read music; making them click once on every fresh device to reach the view they actually use is friction. Lyrics-only renders faster and produces a smaller bundle, which matters because Fact 5 means the sing view is opened on phones over often-flaky church Wi-Fi.
- **For `staff` default:** the congregation's long-term music-literacy goal is to teach people to *see* the staff while they sing. Defaulting to lyrics-only may quietly undermine that goal by hiding staff notation from casual singers. Keeping staff as the default also keeps the sing-view layout identical for staff-literate users (no visual jump when they navigate between psalms).

This doc does not pick a side — Phase 21 (D-01) did, choosing `legacy` for fresh visitors. The original trade-off is recorded above because it still explains why the default is a live question, and issue #82 remains the canonical thread for the caching work that surrounds it.

### What a view change does to your place (issue #168, measured 2026-12-18)

**Changing the view keeps your place.** This is the answer to the question the onboarding
tour's final step could not answer, and it is the behaviour a visitor would want.

- The **inline Music Notes view is the only one that paginates** the psalm into groups of
  stanzas (`staffPaginationActive = viewMode === 'staff' && !showOriginal`,
  `src/components/singing/SingingView.tsx`). Its position is the group of stanzas the
  visitor is on, shown as `Page N / M` in the bottom bar — it counts **pages** of three
  stanzas, not stanzas (see `scottish-psalter-structure.md` §3b).
- **The other views show the whole psalm** — Lyrics Only, Legacy, and the split layouts all
  show every verse, so there is no position to display and nothing to navigate between.
- **Switching back returns the visitor to the group of stanzas they were on.** The page
  count does not depend on the view (`totalStanzaPages` is derived from the tune's stanzas,
  three to a page), so a view change never moves the position.

The view-change effect in `SingingView` resets the *audio* state — the mini-bar closes in
Lyrics Only, and the player closes on entering or leaving Legacy — and nothing else. The
position is not among the things it resets, and it must not become so: the onboarding
tour's final step now says so in as many words.

Measured on the preview at 390×844, with `node scripts/probe-view-switch-position.mjs`:

| Psalm | On arrival | After moving on | In Lyrics Only | Back in Music Notes |
|---|---|---|---|---|
| 1 | Page 1 / 2 | Page 2 / 2 | — (no position shown) | **Page 2 / 2** |
| 23 | Page 1 / 2 | Page 2 / 2 | — (no position shown) | **Page 2 / 2** |
| 119 | Page 1 / 2 | Page 2 / 2 | — (no position shown) | **Page 2 / 2** |

The probe is in the repository so the behaviour can be re-measured rather than trusted:

```sh
node scripts/probe-view-switch-position.mjs https://psalter-beta.gsdlabs.dev/psalms/1
```

---

## 4a. Choosing which stanzas to sing (2026-12-22)

**A visitor can choose which stanzas of a psalm they sing, and the choice is theirs, not the
psalter's.** This section records the behaviour and the three rules that govern it.

- **The choice is made in stanzas.** A stanza is one unit of the metre (a CM stanza is
  8.6.8.6) — see `scottish-psalter-structure.md` §3. A Bible-verse range is an *input* to
  the choice, not the choice itself: typing a range selects the whole of every stanza the
  range touches, because a verse that runs past a stanza boundary cannot be sung in half.
- **The visitor chooses verses.** The interface says "verses" throughout — the selector's
  title, the grid's heading, the boxes — because a verse is what a visitor knows and a
  stanza is the model's word (see `scottish-psalter-structure.md` §3c).
- **The choice is carried in the URL**, as `?stanzas=2,5` — the indices of the selected
  stanzas within the psalm version. It is not stored against the psalm, and it is not stored
  against the visitor. It survives a reload and can be shared; it does not follow the visitor
  to the next psalm, and choosing stanzas for one psalm never affects another.
- **A verse range may carry the choice too**, as `?verses=1-6`. It is an *input* to the
  choice, not a second kind of it: the range resolves to the stanzas it covers, and those
  stanzas are what is in force. The daily reading plan uses it — the plan knows the day's
  verses and not the day's stanzas, and the psalm's own text says which stanzas those are —
  so a day's link opens the psalm on that day's verses. `?stanzas=` outranks `?verses=`, and
  choosing in the selector replaces the range rather than sitting beside it.
- **The label in the top bar names the choice.** Between the psalm's name and the tune's
  name, the top bar shows the verses the selected stanzas carry — `all vv.` when nothing is
  selected. It is there on every psalm page, so the way back into the selector is always in
  the same place, and tapping it reopens the selector with the current choice shown.

**Three ways in.** The verse selector opens from the psalm listing (tapping a psalm number),
from the sing view's own psalm picker, and from the top bar's label. In the first two the
selector stands *between* the tap and the psalm: the psalm is not opened until the visitor
chooses. The visitor can also choose never to see it again — the "skip the verse selector
when opening a psalm" checkbox is a device-level preference in `localStorage`, not a setting
on the psalm.

**The daily plan opens the psalm on the day's verses.** Each of the 365 days carries a psalm
and a range of verses, and the plan's links carry that range: `/psalms/50?verses=1-8`. The
calendar cell, the day's own page and the homepage's "today's psalm" badge all build the
address the same way (`dailyPsalmHref` in `src/lib/daily.ts`), so a visitor reaches the same
psalm by any of the three routes. A day with no range opens its psalm whole.

**A precenting set's verse range is a selection.** `set_items.verse_range` was stored but
never used. It now resolves to the stanzas it covers, so `/precent/[id]/sing/[pos]` shows
the stanzas the precentor asked for, and the top bar names them.

The selection is applied by filtering the structured lyrics *upstream* of the notation
renderer, so the renderer is unchanged and the alignment work is unaffected.

---

## 4b. The daily plan's page has two tabs, and the page stays static (2027-01-01)

**Status: implemented (issue #326).** `/daily` offers the two ways of reading the Psalter —
the standard 365-day calendar, and the reader's own custom version — as a tab strip in the
house style, and the reader's browser remembers which tab they last used.

**The page is still `force-static`.** The tab is a preference of one browser, not a fact
about the server, and the choice is read from `localStorage` (and from `?tab=`, which wins
over it) in a layout effect, before the browser paints. Making the route dynamic to read a
search parameter would move a prerendered route to a per-request database read for a
preference that costs the server nothing. Both panels are rendered by the server; the client
shows one of them.

**The custom panel asks the reader's own plan** through `/api/custom-plan`, which answers a
reader who is not signed in with a 401. That is one small request, and only when the custom
tab is opened.

**The tab strip is the house one.** `layout/page-tabs` covers the tune and psalm pages; the
daily page's strip is the same `TabsList`, so a visitor who moves between the pages sees one
style.

---

## 5. The sing view does not scroll the document (so iOS keeps its URL bar)

**Status: decided 2026-12-18 (issue #19).** The sing view's URL bar does not collapse in
iOS Safari. That is not a defect, and it is not going to be fixed. This section says what the
behaviour is, what it costs, and what would reopen the question.

**What iOS Safari actually does.** It collapses the bottom URL bar when the **document**
scrolls. It does not collapse it when content scrolls inside a fixed-height region. The sing
view is the second kind of page: an app-like surface whose region is
`h-[calc(100dvh - 104px - var(--psalter-top-inset) - var(--psalter-precent-inset, 0px))]`
with `overflow-hidden` (`src/components/singing/SingingView.tsx`), with the notation scrolling
inside it.

**The precenting bar is chrome too (2026-12-22).** The precenting route stacks a green bar
above the sing view's top bar, and the region's height has to subtract it — it is chrome
stacked above the region, exactly as the site header and the top bar are. It is carried as
`--psalter-precent-inset`, which the precenting page sets and every other page leaves at
zero. Without it, the region's bottom ran 36 px past the viewport, under the fixed bottom
bar: the last line of the lyrics was covered, and the document itself became scrollable by
36 px — which is the thing this section says must not happen. The measurement is
re-runnable with `node scripts/probe-precenting-layout.mjs`.

**Measured**, on the preview at 390×844, with `node scripts/measure-document-scroll.mjs`:

| Page | Document scroll distance | What scrolls instead |
|---|---|---|
| `/psalms/1` — the sing view | **2 px** | the notation region (`flex-1 min-h-0 overflow-y-auto overscroll-y-none`), 121 px of overflow |
| `/psalms` — the listing | 1,505 px | the document |
| `/tunes` | 10,045 px | the document |

**The reserved top space (2026-12-20, issue #247).** The site's own reserved space at the top of
the screen is one CSS value — `--psalter-top-inset`, the device's safe-area inset — declared in
`src/app/globals.css`; the sing view's height arithmetic above subtracts it, and so does every
piece of chrome that stacks below the site header. In the iOS installed app ("Add to Home
Screen") the value is 0, because **iOS owns the status bar band**: the app declares
`statusBarStyle: 'default'`, so iOS draws an opaque band and starts the web view below it. The
site therefore paints nothing in that band, and the drawer and the modals are drawn below it too.
(The site used to lay out edge to edge under the band — `viewportFit: cover` with
`statusBarStyle: black-translucent` — which put the header's own top strip, the drawer's first
entry and a modal's grabber under the clock.) The measurement above was taken in a browser tab,
where the reserved space is 0 as well.

The sing view's document can move two pixels. That is not a scroll gesture, and the URL bar
does not respond to it. On `/psalms` and `/tunes` the reader scrolls the document, and the bar
collapses there.

**Why the layout stays.** The fixed-height region is what the sticky chrome, the fixed bottom
bar, the auto-hiding header and the left/right stanza swipe are built on. Letting the document
scroll instead means reworking all four and re-testing them — on the platform the site is
mostly used on, whose behaviour cannot be verified from a development machine, because iOS
Safari's behaviour is the thing being changed.

**The cost.** About 50 px of URL bar on an iPhone, in the page a reader is holding in their
hand during worship. That is the whole cost, and it is paid on one platform and one screen.

**What reopens the question.** A trial on a real iPhone, in use, not in theory. If the URL
bar turns out to be a real annoyance, the work that follows is a deliberate redesign — the
region gives way to a scrolling document, and the chrome, the bottom bar, the header and the
swipe are reworked with it, with a human holding the device throughout. That is a new change,
with a device in the loop; it is not an iteration on this one.

**What is not going to happen.** No attempt to collapse the URL bar by other means, and no
attempt to make the sing view's document scroll as a side effect of an unrelated fix. Both
would break the chrome the layout exists to support.

**Re-measure any time**, rather than trusting the table:

```sh
node scripts/measure-document-scroll.mjs https://psalter-beta.gsdlabs.dev/psalms/1 390 844
node scripts/measure-document-scroll.mjs https://psalter-beta.gsdlabs.dev/psalms  390 844
node scripts/measure-document-scroll.mjs https://psalter-beta.gsdlabs.dev/tunes   390 844
```

The script needs Playwright, which is not a dependency of this repository; it looks for an
install in the usual places and says so plainly if it cannot find one.

---

## 6. Cross-references

- **Issue #82** — *Cold-vs-warm latency — consolidated caching + prefetch strategy* (consolidated from former issues #80 and #81). This doc is the user-side input to that plan.
- **Issue #72** — *precent slowness* (predecessor of #82; closed as superseded).
- **Issue #19** — *iOS Safari sing view: URL bar should collapse on scroll* (closed 2026-12-18; the behaviour is the design — see §5).
- **PR #83** — `unstable_cache` machinery (Layer 1 of the #82 plan).
- **PR #79** — non-blocking `Link` wrapper (Layer 4 of the #82 plan).
- **`src/components/PsalmPickerModal.tsx`** — single component serving Mode A (precent set nav) and Mode C (sing-view jump). Mode B (alternate-tune swap) is currently unused.
- **`src/components/DesktopOptimisedBanner.tsx`** — the desktop banner that names Fact 5 in plain language.
- **`src/middleware.ts`** — Better Auth matcher for `/precent` and `/dev`.
- **`AGENTS.md`** — the canonical project guide: framework, build, deploy model and backup/recovery.
- **`docs/archive/ARCHITECTURE.md`, `STACK.md`, `FEATURES.md`, `PITFALLS.md`** — historical records of the framework, feature backlog and known sharp edges. Archived and no longer authoritative.

This doc only describes *who uses the site, how, and what that implies*. It is intentionally narrow so it can be cited from issues and PRs without dragging in unrelated decisions.
