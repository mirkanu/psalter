# Tasks — operator-suggested features

Four features, built in the order they were asked for. Each is a self-contained commit and
can be reverted on its own.

## 1. Breadcrumbs (#169)

- [x] 1.1 Add `src/components/Breadcrumbs.tsx`: a `<nav aria-label="Breadcrumb">` with an `<ol>` of crumbs, the last a `<span aria-current="page">`, the rest links. It takes the trail as data, renders the house style (`text-sm`, `gap-1`, `›` separator, `hover:text-foreground active:bg-muted active:translate-y-px transition-all duration-75` on the links, current page in `text-foreground`), and emits a `BreadcrumbList` JSON-LD for the same path.
- [x] 1.2 Fit a 390 px phone: the middle crumb truncates, and the trail collapses to `Home / …` before anything is clipped. The `…` links to the section.
- [x] 1.3 Replace the four hand-written explore trails with the component: `src/app/explore/topics/[slug]/page.tsx:54-57`, `src/app/explore/naves/[slug]/page.tsx:51-54`, `src/app/explore/authors/[author]/page.tsx:46-49`, `src/app/explore/messianic/page.tsx:18-21`.
- [x] 1.4 Add the trail to the section pages: `src/app/psalms/page.tsx`, `src/app/tunes/page.tsx`, `src/app/explore/page.tsx` — above the existing heading, whose animated underline is left alone.
- [x] 1.5 Add the trail to `src/app/tunes/[slug]/page.tsx`, inside the existing `<header className="mb-6">` block, above the `Tune` eyebrow.
- [x] 1.6 Use `src/components/Link.tsx` for the crumb links, so the trail adds no request and prefetch stays off by default.
- [x] 1.7 Add unit tests: the last crumb is not a link, the others are; the `BreadcrumbList` matches the trail; a long trail collapses rather than overflowing.
- [x] 1.8 Verify by screenshot at 390 / 768 / 1440, and confirm the page's `<h1>` is still the page's own heading (`scripts/uat/quick-tune-header.js` and the three `psalm-*-verified.js` scripts read `document.querySelector('h1')` on a tune page).

## 2. Tab prominence and content marking (#170)

- [x] 2.1 Give the tune page's strip the segmented-control treatment: a filled, rounded container with an inset selected segment, in `src/app/tunes/_components/TunePageTabs.tsx` (strip at :102, trigger class at :54-55). The active underline is kept.
- [x] 2.2 Mark the content region: the active `TabsContent` (`:117` details, `:154` notation) gets a surface background and a border, so the region reads as a panel. Base UI unmounts hidden panels, so this is a treatment of the panel region, not a comparison between panels.
- [x] 2.3 Apply the same treatment to the psalm page's tabs: the mobile strip (`src/components/PsalmTabs.tsx:565-596`, which keeps its horizontal scroll and its `HorizontalScrollCue`) and the desktop strip (`:603+`).
- [x] 2.4 Leave the shared primitive `src/components/ui/tabs.tsx` alone; both pages override its classes and will continue to.
- [x] 2.5 Preserve the behaviour: `parseTab`'s allowlist (`:47-49`), `router.replace(..., { scroll: false })` (`:88`), and the keyboard and ARIA behaviour base-ui provides. `src/app/tunes/_components/TunePageTabs.test.tsx` must still pass.
- [x] 2.6 Verify by screenshot at 390 / 768 / 1440, on both pages, and check the two strips look the same.

## 3. Swipe to dismiss (#171)

- [x] 3.1 Add a vertical mode to `src/hooks/useSwipeGesture.ts`: an `onSwipeDown` callback and an axis option, reusing the existing 10px direction lock, the 50px commit threshold and the 1.5 axis ratio. The horizontal behaviour is untouched and `src/hooks/useSwipeGesture.test.ts` keeps passing.
- [x] 3.2 Add the guard that a scroll gesture inside a scrollable panel does not dismiss: a gesture that starts inside a scrolling region is left to the scroller, and the drag owns the vertical axis only once it has locked.
- [x] 3.3 Make the dismissal touch-only, detected in a mount effect as `SingingView.tsx:656-659` does it.
- [x] 3.4 Apply the gesture to the psalm picker modal (`src/components/PsalmPickerModal.tsx:133-142`) and the tune picker modal (`src/components/tune-picker/TunePickerDialog.tsx:87-101`, `:176-186`), dismissing through the controlled `open` / `onOpenChange` path so Base UI runs its close animation and restores focus.
- [x] 3.5 Apply the gesture to the onboarding tour's bubble (`src/components/singing/OnboardingTour.tsx:541-581`), dismissing through the same path as its "Skip tour" button.
- [x] 3.6 Check the trap: the tour teaches a horizontal swipe over the notation (`OnboardingTour.tsx:66-88`) and the sing view pages stanzas horizontally (`SingingView.tsx:841-850`). A downward dismiss must not page the notation underneath, and the tour's animated hand must not read as a dismiss affordance.
- [x] 3.7 Confirm every existing dismissal still works on all three surfaces: the close button, the backdrop tap, Escape. `src/components/singing/OnboardingTour.test.tsx`, `src/components/PsalmPickerModal.test.tsx` and `src/components/tune-picker/TunePickerDialog.test.tsx` must still pass.
- [x] 3.8 Honour `prefers-reduced-motion`: the gesture follows the surface rather than the finger when reduced motion is asked for.
- [x] 3.9 Verify on iOS Safari, the site's primary platform: a deliberate downward swipe dismisses; a short, slow, upward or sideways swipe does not; scrolling the list inside the psalm picker scrolls the list. (Operator, 2026-12-20: the modal was closable after PR #242, and the swipe dismissal was tested and approved on the phone.)
- [x] 3.10 Make the dismissal visible (operator, 2026-12-20): the surface follows the finger while it is dragged, springs back when the gesture is let go early, and slides away before it closes. Reduced motion still closes without the slide.
- [x] 3.11 Mark the surfaces that can be swiped away (operator, 2026-12-20): the platform's grabber — a short centred bar — on touch devices only, above the title and clear of the ✕ in the corner.

## 4. Score image placeholder (#155)

- [x] 4.1 Add a wireframe component: a bordered box shaped like a scanned page — a wide band at the top, ruled lines, a caption — built on the house surface tokens rather than a pulsing grey block.
- [x] 4.2 Give the score image an aspect box (`aspect-[4/3]`) that reserves its space before the image arrives, and position the image to fill it with `object-contain`, so the eight tunes whose images are not 4:3 are letterboxed rather than cropped.
- [x] 4.3 Apply it to `src/components/notation/NotationRenderer.tsx:2254` (the split-leaf scanned pages).
- [x] 4.4 Apply it to `src/components/AbcPlayer.tsx:1729` (the "Original score" scan).
- [x] 4.5 Show the wireframe only when there is an image to wait for: for the 35 tunes with no score image (issue #30) there is no request, so `onLoad` never fires and nothing may pulse for ever.
- [x] 4.6 Leave the image request untouched — same URL, same fetch, no `next/image` (the R2 host is not in `next.config.ts`'s `remotePatterns`), same `alt` text, same controls over the image.
- [x] 4.7 Verify in a browser that the page does not reflow when the image arrives, at 390 / 768 / 1440, on a psalm page and on the tune page's Notation tab.

## 5. Ship

- [x] 5.1 Run the test suite and the type check (`npm test`, `node scripts/repro-typecheck.mjs`).
- [x] 5.2 Merge to `master` via PR (PR #240).
- [x] 5.3 Deploy to the preview (`psalter-preview deploy` on the gsd-dev box) and ask the operator to test all four on `psalter-beta.gsdlabs.dev` (deployed; build `-wo95eupRFNh49yNcqhMb`).
- [ ] 5.4 Production deploy only after the operator has tested the preview and said so. (The operator approved the preview on 2026-12-20 and asked for this change to be closed out; the production deploy is deliberately still not done, and stays as a separate, operator-approved step. It is not part of this change's behaviour, so the change is archived with this task left open.)
- [x] 5.5 Update `docs/roadmap.md`: Workstream 3 done, and the issues closed with what changed and what was verified.
