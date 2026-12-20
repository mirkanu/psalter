# Design — operator-suggested features

Four small features, planned together, built in the order they were asked for. This document records the decisions that are not obvious from the requirements, and the traps each one carries.

## Shared principles

**Mobile-first, and the phone is the case that matters.** Every one of these features is judged at 390 px first, then 768 and 1440. The precentor is standing in a pulpit with a phone.

**Add, never replace.** Breadcrumbs sit beside the header's nav. The swipe sits beside the button, the backdrop tap and Escape. The wireframe sits behind the image, not in place of it. Nothing that works today stops working.

**Nothing that costs a request.** The site already has a rule — prefetch is off by default, and one primitive (`src/lib/use-tap-imminent-prefetch.ts`) prefetches exactly one route at the moment of intent. Breadcrumbs are navigation *affordances*, not navigation *anticipation*: the visitor is on the page, they see the crumb, they decide. So the crumbs are ordinary links.

---

## #169 — Breadcrumbs

### The pattern already exists

Four explore sub-pages carry an identical hand-written trail:

```jsx
<div className="flex items-center gap-1 text-sm text-muted-foreground mb-4">
  <Link href="/explore" className="hover:text-foreground active:bg-muted active:translate-y-px transition-all duration-75">Explore</Link>
  <span>›</span>
  <span className="text-foreground">{name}</span>
</div>
```

`src/app/explore/topics/[slug]/page.tsx:54-57`, `src/app/explore/naves/[slug]/page.tsx:51-54`,
`src/app/explore/authors/[author]/page.tsx:46-49`, `src/app/explore/messianic/page.tsx:18-21`.

The house style is settled: `text-sm`, `gap-1`, `›` as the separator, the current page as a
non-link in `text-foreground`, and the interactive-link classes above. **The component
generalises this pattern rather than inventing a new one** — the four existing trails become
one component, and the section pages gain it. The `›` separator and the link classes stay
exactly as they are, because four pages already look like that and a visitor who has seen
one has seen all of them.

### Structure

A `<nav aria-label="Breadcrumb">` containing an `<ol>` of crumbs. The last crumb is a
`<span aria-current="page">`; the others are links. The `<nav>`/`<ol>` structure is what
makes the `BreadcrumbList` structured data honest, and it is what a screen reader navigates.

**The trail is never an `<h1>`.** Four UAT scripts read `document.querySelector('h1')` on a
tune page and assert it contains the tune name (`scripts/uat/psalm-70-leominster-verified.js:72`,
`psalm-99-ellacomb-verified.js:76`, `psalm-45-diademata-verified.js:72`,
`scripts/uat/quick-tune-header.js:74`). A second `<h1>` would break them and would be wrong
anyway.

### Fitting a phone

The longest trail is `Home / Explore / Messianic Psalms` or `Home / Tunes / Beatitudo` —
short. The cases that do not fit are a long author name
(`src/app/explore/authors/[author]/page.tsx`) and a long topic. The middle crumb is the one
that truncates: it gets `truncate` with a min-width, and the trail collapses to `Home / …`
before anything is clipped. The `…` is a real link to the section, not a dead end.

### Where it goes

- Section pages: `src/app/psalms/page.tsx:19`, `src/app/tunes/page.tsx:23`, `src/app/explore/page.tsx:105` — above the existing heading, whose animated underline (`after:` bar) is left alone.
- Detail pages: `src/app/tunes/[slug]/page.tsx:208-222` — inside the existing `<header className="mb-6">` block, above the `Tune` eyebrow.
- The four explore sub-pages: replacing the hand-written trail.

**`/psalms/[id]` does not get one.** The sing view is a fixed-height region that does not
scroll the document (`docs/research/visitor-workflows.md` §5); a trail there would sit in
the same space as the sticky chrome and the top bar, and the sing view already has its own
title bar (`src/components/singing/PsalmTopBar.tsx`).

### Structured data

`BreadcrumbList` in the page's JSON-LD. The psalm and tune pages are statically rendered, so
the JSON-LD is baked into the static output and costs nothing at request time.

---

## #170 — Page tabs

### One style, two pages — deliberately

`src/app/tunes/_components/TunePageTabs.tsx:51-55` carries a comment saying the trigger
class matches `/psalms/[slug]`'s desktop tabs on purpose. The two surfaces are one style
applied twice. Changing only the tune page would break that intent and leave the site with
two different tab strips — so **both change**, and they change together.

### What "more prominent" means

Today the strip is a transparent row with a 3px active underline
(`TunePageTabs.tsx:102`: `flex flex-wrap h-auto gap-0 mb-6 bg-transparent p-0 border-b border-border`).
On a phone, two short words on a transparent row with a thin underline do not read as tabs.

The treatment: a segmented control — a filled, rounded container with an inset selected
segment — which is what a tab strip looks like on a phone, with the selected segment
carrying the foreground colour and the container carrying the muted surface. The active
underline is kept as well, because it is the one signal the current design already gets
right and it reads well on the desktop strip.

The psalm page's mobile strip is a horizontally scrollable row with a `HorizontalScrollCue`
(`src/components/PsalmTabs.tsx:565-596`); it keeps scrolling — it has to, there are more
tabs than fit — but gains the same selected-segment treatment. The desktop strip (`:603+`)
gains the same treatment as the tune page's.

### Marking the content

Base UI's panels **unmount when hidden** (`keepMounted` defaults to false), so only the
active panel exists in the DOM. There is no second panel to compare against, and the
"mark the active content" affordance cannot be a difference between two panels.

It is therefore a treatment of the panel region itself: the active panel gets a surface
background and a border, so the region below the strip reads as a distinct panel rather
than as more page. `TabsContent` already accepts a class name
(`src/app/tunes/_components/TunePageTabs.tsx:117`, `:154`), so this is a class change.

### What must not change

- `parseTab`'s allowlist (`TunePageTabs.tsx:47-49`) — anything that is not `notation` falls back to `details`.
- `router.replace(..., { scroll: false })` (`:88`) — the URL follows the tab without losing the reader's position.
- The keyboard and ARIA behaviour base-ui provides (`role="tab"`, `aria-selected`, roving focus) — the strip stays a real tab strip to a screen reader.
- `src/app/tunes/_components/TunePageTabs.test.tsx` asserts the URL contract; it must keep passing.

---

## #171 — Swipe to dismiss

### One mechanism, three surfaces

The operator's decision: the onboarding-tour bubble, the psalm picker modal and the tune
picker modal, through one shared mechanism rather than three gestures.

### Direction: down

A sheet is dismissed downward, and that is the convention on both platforms. It also
happens to be the direction that **cannot collide** with the site:

- The sing view's existing swipe is **horizontal** — stanza paging (`src/components/singing/SingingView.tsx:841-850`).
- The notation renderer uses the same hook for **horizontal** page and half paging (`src/components/notation/NotationRenderer.tsx:677-682`, `:2202-2206`).

A vertical dismiss therefore cannot page a stanza underneath it.

### The hook grows a direction, it does not change

`src/hooks/useSwipeGesture.ts` is the repo's own hand-rolled hook: passive listeners, a
10px direction lock, a 50px commit threshold, a `DIR_LOCK_RATIO` of 1.5 so a diagonal is
resolved to one axis. It is horizontal only.

The change is a **vertical mode** on the same hook, reusing the same lock and threshold
machinery: an `onSwipeDown` callback and an `axis` option (`'horizontal' | 'vertical' |
'both'`). The existing horizontal behaviour is untouched, and the hook's tests
(`src/hooks/useSwipeGesture.test.ts`) keep passing alongside new vertical cases.

### The two modals and the bespoke tour

The two picker modals are **Base UI** `Dialog`s (`src/components/ui/dialog.tsx` — Base UI,
not Radix). Their dismissal must go through the controlled `open` / `onOpenChange` path,
because that is what runs Base UI's close animation and restores focus to the trigger. The
swipe therefore calls the same `setOpen(false)` the close button calls.

Base UI ships a `Drawer` with `swipeDirection` and a `swipe` close reason. **It is not
used here**: adopting it means migrating the surface, not adding a gesture to it, and the
cost of that migration is not what this issue is about.

The onboarding tour is bespoke (`src/components/singing/OnboardingTour.tsx`): a portal, a
spotlight mask, and a bubble with `role="dialog"`, `aria-live="polite"` and a "Skip tour"
button. The swipe calls the same dismissal the "Skip tour" button calls.

### The traps

1. **The tour teaches a swipe.** `SWIPE_STEP_MOBILE` / `SWIPE_STEP_DESKTOP`
   (`OnboardingTour.tsx:66-88`) animate a hand over the notation to teach the stanza swipe.
   A downward dismiss gesture must not page the notation underneath, and the animated hand
   must not read as a dismiss affordance. The direction lock does most of this work — the
   tour's gesture is horizontal, the dismiss gesture is vertical — but the bubble's own
   hit area has to be checked.
2. **Scroll inside a scrollable panel.** The psalm picker lists psalms in three modes; the
   list scrolls. A scroll gesture inside it must scroll the list, not dismiss the modal.
   This is the reason the gesture needs `touch-action` handling: during the drag the
   gesture must own the vertical axis, but a gesture that starts inside a scrollable region
   must be left to the scroller.
3. **Escape and the buttons must keep working.** Every one of the three surfaces keeps its
   current dismissals; the swipe is added beside them.
4. **Touch-only, detected after mount.** `'ontouchstart' in window || navigator.maxTouchPoints > 0`
   in an effect, as `SingingView.tsx:656-659` does it, so nothing reads `window` during
   render and the server render is identical for everyone.
5. **Reduced motion.** The codebase already honours `prefers-reduced-motion` in a dozen
   places. The dismiss gesture follows the surface rather than the finger when reduced
   motion is asked for.

---

## #155 — Score placeholder

### The problem is twice over

The score sheet is the heaviest thing the site loads — 480–710 KB of JPEG on a phone — and
the page reserves **no space for it**: the `<img>` has no `width`/`height`, no aspect ratio
and no `loading` hint, so the content jumps when it arrives. A placeholder fixes the
symptom; the aspect box fixes the cause.

### Where the images are rendered

Two places, both raw `<img>`:

- `src/components/notation/NotationRenderer.tsx:2254` — the split-leaf scanned pages.
- `src/components/AbcPlayer.tsx:1729` — the "Original score" scan.

(`src/components/TuneScoreGallery.tsx` also renders one, but it is dead code — nothing
imports it. It is not touched.)

### Why not `next/image`

`next.config.ts`'s `remotePatterns` does not include the R2 host
`cdn.psalter.gsdlabs.dev`, so `<Image>` cannot be used for these without a configuration
change; and `src/components/AbcPlayer.tsx:1724-1727` already records the reason the raw
`<img>` is there — the intrinsic dimensions are not known at build time. The placeholder is
built around the raw `<img>`, not the other way round.

### The aspect box, and the eight tunes that are not 4:3

312 of the 320 local images are exactly 2000×1500; eight are other shapes (1170×930,
2000×2667, and so on). `src/lib/tune-jpg-manifest.ts` carries page counts only, so there is
no per-tune dimension to read.

The box is therefore `aspect-[4/3]` by default — right for about 97.5% of the tunes — and
the image is positioned to fill it, with `object-contain` so the eight odd ones are letterboxed
rather than cropped or stretched. A per-tune dimension manifest is the better answer and is
**not** done here: it needs a manifest regeneration and a deployment, and the visual
difference is eight tunes.

### The wireframe

`src/components/ui/skeleton.tsx` exists but is used only in route-level `loading.tsx`
files. A wireframe is not a pulsing grey block: it is a bordered box with the shape of a
page — a wide band at the top, a few ruled lines, a caption saying what is coming. It
reads as "a scanned page is on its way", which is what it is.

It is drawn behind the image and removed when the image's `onLoad` fires. The image keeps
its own `alt` text, its own border and its own controls.

### The 35 tunes with no image

35 of the 172 tunes have no score image (issue #30, deferred for human input). For those
there is no request, so `onLoad` never fires and a naive placeholder would pulse for ever.
The absence of an image is known from the props before rendering, so the wireframe is only
shown when there is an image to wait for.

---

## Order of work

Each feature is a separate, self-contained commit and can be reverted on its own. They are
built in the order they were asked for: breadcrumbs (#169), tabs (#170), swipe dismissal
(#171), then the score placeholder (#155) — the last because it is the only one that needs
a browser check to be convincing.
