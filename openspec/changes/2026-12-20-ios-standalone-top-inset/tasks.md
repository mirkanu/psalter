# Tasks

## 1. Who owns the band

- [x] 1.1 Make the iOS status bar opaque in `src/app/layout.tsx`
      (`statusBarStyle: 'default'` instead of `'black-translucent'`), so iOS
      draws the band and the web view starts below it; verify the metadata
      reads as an opaque bar and that `viewportFit: 'cover'` is kept for the
      bottom inset
- [x] 1.2 Remove the reserved band the site carried — the guaranteed 47px
      plus the 8px gap, the `data-standalone` rule and the inline marker
      script — so the site paints nothing in the band; verify
      `src/app/globals.css` declares only the device's safe-area inset and
      that `src/lib/standalone-marker.ts` is gone
- [x] 1.3 Add a regression guard (`src/app/status-bar-band.test.ts`) that
      asserts the status bar is opaque, that no band is reserved by the
      site, and that the header and the chrome below it read the one shared
      value; verify the test passes

## 2. The chrome that depends on the value

- [x] 2.1 Give the site header its top padding from the shared value
      (`--psalter-top-inset`), and verify the header's rendered padding-top
      in a browser tab is unchanged
- [x] 2.2 Move the sing view's top bar's sticky offset from the hardcoded
      `top-14` to the shared offset, and verify the top bar's top edge is at
      or below the header's bottom edge
- [x] 2.3 Move the sing view's region height and its hide-the-chrome margin
      onto the shared value, and verify with
      `node scripts/measure-document-scroll.mjs <url> 390 844` that the sing
      view still does not scroll the document
- [x] 2.4 Move the two loading placeholders
      (`src/app/psalms/[id]/loading.tsx` and
      `src/app/precent/[id]/sing/[pos]/loading.tsx`) onto the shared value,
      and verify neither still refers to `env(safe-area-inset-top)`
- [x] 2.5 Move the remaining chrome that stacks below the header — the psalm
      listing's filter bar, the tune grid's filter bar, the psalm tabs and
      the desktop-optimised banner — onto the shared offset; verify none of
      them still hardcodes `top-14`

## 3. The overlays

- [x] 3.1 Give the mobile navigation menu the safe-area inset, so its first
      entry is never under the clock, and verify the drawer's first link is
      clear of the top of the screen
- [x] 3.2 Give the psalm picker and the tune picker the safe-area inset, so
      a modal's grabber and close button are never under the clock, and
      verify both modals open with their header controls visible

## 4. Verification

- [x] 4.1 Update `scripts/check-standalone-top-inset.mjs` for the new
      arrangement — the site must reserve no band, and the chrome below the
      header must stack correctly — and verify the check passes against the
      preview
- [x] 4.2 Run the suite (`npx vitest run src/` and `npx vitest run tests/`
      against the psalter database) and verify no new failures against
      `master`, and run `npx tsc --noEmit` and verify it reports no errors
- [x] 4.3 Deploy the branch to the preview and verify that
      `psalter-beta.gsdlabs.dev` behaves as it does today in a browser tab
- [x] 4.4 Hand the preview to the operator with the one thing only they can
      do: remove the home-screen app, add it again, and confirm that the
      header has no shaded strip at the top, that the menu's first entry is
      visible, and that a modal's grabber and close button are visible
- [x] 4.5 Post the outcome on issue #247 — what changed, what was verified,
      and the one open question (the band colour) — and close the issue when
      the change lands in production

## Workflow follow-up

- Archive the change after the operator has signed off on the preview.
- Sync the spec delta into `openspec/specs/layout/standalone-top-inset/`.
