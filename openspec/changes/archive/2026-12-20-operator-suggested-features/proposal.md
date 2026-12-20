# Proposal

## Why

Four small features were asked for by Emily-Kate while using the beta preview. They were filed as issues, each with its own acceptance criteria, and they have never been planned as behaviour changes — the repo's OpenSpec workflow has been used for the caching and notation work, not for these.

They are grouped here because they are one family of work: **wayfinding and affordances on the public pages**, each of them small, each of them checkable by hand on the preview, and each of them touching a surface a precentor uses every week. They are implemented in the order they were asked for.

| Issue | Feature |
|---|---|
| #169 | Breadcrumbs on the section pages |
| #170 | Make the tune page's tabs prominent, and mark the active tab's content |
| #171 | Let popup surfaces be dismissed with a swipe gesture |
| #155 | Show a wireframe placeholder while a tune score JPG loads |

## What Changes

- **Breadcrumbs on the section and detail pages** (#169). A trail that says where the visitor is and lets them step back up: `Home / Tunes`, `Home / Tunes / Beatitudo`, `Home / Explore / Messianic Psalms`. Every crumb but the last is a link; the last is the current page and is not. The site already has a de-facto two-level breadcrumb on four explore sub-pages, hand-written four times in identical markup — this generalises that pattern into one component and applies it to the section pages. It emits `BreadcrumbList` structured data, adds no network request, and does not shift the layout.
- **The tune page's tab strip becomes prominent, and its content region becomes visibly marked** (#170). The strip is currently a transparent row with a 3px active underline — easy to miss on a phone, and the content below it does not read as belonging to it. The strip reads as a tab strip at a glance, the active tab is unmistakably marked, and the content region is visually distinguished from the page around it. The psalm page's tabs are changed with it, because the two surfaces share one tab style **deliberately** — the code says so.
- **Popup surfaces can be dismissed with a swipe** (#171). The onboarding-tour bubble, the psalm picker modal and the tune picker modal gain a downward swipe dismissal, through one shared mechanism. The button, the backdrop tap and the Escape key all keep working; the swipe is an addition, never a replacement.
- **A wireframe placeholder while a tune score JPG loads** (#155). The score sheet is the slowest thing on a psalm page — 480–710 KB of JPEG on a phone — and today the page reserves *no* space for it, so the content jumps when it arrives. A wireframe holds the space and says something is coming.

## Capabilities

### New Capabilities

- `navigation/breadcrumbs`: a breadcrumb trail on the section and detail pages — a wayfinding affordance that says where the visitor is, links back up, and emits structured data.
- `layout/page-tabs`: the prominence of a tab strip and the visual marking of the panel it controls, on the tune page and the psalm page.
- `layout/surface-swipe-dismiss`: dismissal of a popup surface by a swipe gesture, alongside the dismissals that already exist.
- `layout/score-placeholder`: the space and the indication reserved for a tune score image while it is loading.

### Modified Capabilities

None. No existing requirement changes behaviour; these are four new behaviours on surfaces that currently have none.

## Impact

**Breadcrumbs (#169)**

- A new shared component, `src/components/Breadcrumbs.tsx`, replacing the hand-written trail on `src/app/explore/topics/[slug]/page.tsx:54-57`, `src/app/explore/naves/[slug]/page.tsx:51-54`, `src/app/explore/authors/[author]/page.tsx:46-49` and `src/app/explore/messianic/page.tsx:18-21`.
- Insertion points: `src/app/psalms/page.tsx`, `src/app/tunes/page.tsx`, `src/app/explore/page.tsx`, `src/app/tunes/[slug]/page.tsx` (in the existing `<header className="mb-6">` block at :208-222), and the explore sub-pages named above.
- The trail uses `src/components/Link.tsx` (the site's link wrapper, prefetch disabled by default) so it adds no network request. The psalm and tune pages are statically rendered, so the trail is baked into the static output.
- **Constraint:** the trail is a `<nav>` with an ordered list, never an `<h1>` — `scripts/uat/psalm-70-leominster-verified.js:72`, `psalm-99-ellacomb-verified.js:76`, `psalm-45-diademata-verified.js:72` and `scripts/uat/quick-tune-header.js:74` all read `document.querySelector('h1')` on a tune page and assert it is the tune name.
- `/psalms/[id]` (the sing view) is **out of scope**: it is a fixed-height, non-scrolling region with its own chrome (`docs/research/visitor-workflows.md` §5), and a trail there would fight the sticky chrome rather than help it.

**Tabs (#170)**

- `src/app/tunes/_components/TunePageTabs.tsx` — the strip classes at :102, the shared trigger class at :54-55, and the two `TabsContent` wrappers at :117 and :154.
- `src/components/PsalmTabs.tsx` — the mobile strip (:565-596) and the desktop strip (:603+).
- The shared primitive `src/components/ui/tabs.tsx` (a wrapper over `@base-ui/react/tabs`) is not changed; both pages override its classes today, and will continue to.
- Base UI's panels **unmount when hidden**, so only the active panel exists in the DOM. The "mark the content" affordance therefore has to be a treatment of the panel region, not a comparison between panels.
- The `?tab=` URL contract (`parseTab` at :47-49, `router.replace(..., { scroll: false })` at :88) and the keyboard and ARIA behaviour base-ui provides are unchanged — `src/app/tunes/_components/TunePageTabs.test.tsx` asserts them.

**Swipe dismissal (#171)**

- One shared mechanism, used by all three surfaces: `src/components/singing/OnboardingTour.tsx` (bubble at :541-581, portal at :585), `src/components/PsalmPickerModal.tsx` (:133-142) and `src/components/tune-picker/TunePickerDialog.tsx` (:87-101, :176-186).
- The two picker modals are Base UI `Dialog`s, so a dismissal must go through the controlled `open` / `onOpenChange` path — that is what runs the close animation and restores focus. Base UI's own `Drawer` has a `swipeDirection` and a `swipe` close reason, but adopting it is a migration of the surface, not a patch on it, and is not done here.
- `src/hooks/useSwipeGesture.ts` is the repo's own touch hook — hand-rolled, dependency-free, passive listeners, a 10px direction lock and a 50px commit threshold. It is **horizontal only** (`onSwipeLeft` / `onSwipeRight`), and the sing view uses it for stanza paging (`src/components/singing/SingingView.tsx:841-850`). A downward dismiss is a **new direction mode** on this hook, not a replacement of it: a vertical gesture cannot collide with horizontal stanza paging.
- Touch-only, detected in a mount effect the way `SingingView.tsx:656-659` does it, so nothing reads `window` during render.
- **Trap:** the onboarding tour itself teaches a swipe gesture over the notation (`OnboardingTour.tsx:88`, `SWIPE_STEP_MOBILE` at :66-88). A downward dismiss gesture on the tour must not page the notation underneath, and the tour's own animated hand must not read as a dismiss affordance.

**Score placeholder (#155)**

- Two render sites, both raw `<img>` with no dimensions and no load callback: `src/components/notation/NotationRenderer.tsx:2254` (the split-leaf scanned pages) and `src/components/AbcPlayer.tsx:1729` (the "Original score" scan).
- The images are 2000×1500 for 312 of the 320 tunes; eight are other shapes, so a hardcoded 4:3 box is right about 97.5% of the time and wrong for the rest. `src/lib/tune-jpg-manifest.ts` carries page counts only, so there is no per-tune dimension to read.
- `next/image` is not an option without more: `next.config.ts`'s `remotePatterns` does not include the R2 host `cdn.psalter.gsdlabs.dev`, and `src/components/AbcPlayer.tsx:1724-1727` already records why the raw `<img>` is there.
- `src/components/ui/skeleton.tsx` exists and is used only in route-level `loading.tsx` files; `src/app/tunes/[slug]/loading.tsx:8` already reserves an aspect-ish `h-48 w-full` box for the score area.
- 35 of the 172 tunes have no score image at all (issue #30, deferred) — the placeholder has to disappear in that case rather than pulse for ever.

## Out of scope

- **The sing view's chrome** — the top bar, the auto-hiding header and the fixed bottom bar are not touched. A breadcrumb is not added to `/psalms/[id]`.
- **The site's main navigation.** The header's nav is a wayfinding affordance already; breadcrumbs are added beside it, not instead of it.
- **Migrating the picker modals to Base UI's `Drawer`.** A swipe dismissal on the existing Dialog is a smaller change than a component migration.
- **Any change to the notation, the lyric alignment or the melody data.**
