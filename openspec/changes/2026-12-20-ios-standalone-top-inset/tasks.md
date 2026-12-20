# Tasks

## 1. The reserved top value

- [x] 1.1 Define `--psalter-top-inset` and `--psalter-top-gap` in
      `src/app/globals.css` — the base value the device's safe-area inset and
      no gap, and a standalone rule that guarantees at least a 47px band plus
      an 8px gap — and verify a unit test asserts both properties are
      declared in the stylesheet
- [x] 1.2 Add the standalone marker: a small module that produces the inline
      script which sets `data-standalone="true"` on `<html>` when
      `navigator.standalone` is true or `(display-mode: standalone)` matches,
      and place it at the top of `<body>` in `src/app/layout.tsx` so it runs
      before the header is painted; verify a unit test asserts the script
      contains both standalone checks and the dataset assignment
- [x] 1.3 Make `src/lib/device.ts` the single implementation of the
      standalone check and have `SiteHeader`'s private `useIsStandalone()` use
      it; verify the existing `SiteHeader` tests still pass

## 2. The chrome that depends on the value

- [x] 2.1 Give the site header its top padding from
      `calc(var(--psalter-top-inset) + var(--psalter-top-gap))` in place of
      `pt-[env(safe-area-inset-top)]`, and verify the header's rendered
      padding-top in a browser tab is unchanged
- [x] 2.2 Move the sing view's top bar's sticky offset from the hardcoded
      `top-14` to an offset that clears the header's full height (the plain
      56px plus the reserved top value), and verify the top bar's top edge is
      at or below the header's bottom edge
- [x] 2.3 Move the sing view's region height and its hide-the-chrome margin
      from `env(safe-area-inset-top)` to the reserved top value, and verify
      with `node scripts/measure-document-scroll.mjs <url> 390 844` that the
      sing view still does not scroll the document
- [x] 2.4 Move the two loading placeholders
      (`src/app/psalms/[id]/loading.tsx` and
      `src/app/precent/[id]/sing/[pos]/loading.tsx`) onto the same reserved
      value, and verify neither still refers to `env(safe-area-inset-top)`

## 3. Verification

- [x] 3.1 Add a check that emulates the installed app — iOS Safari's own
      `navigator.standalone` flag, defined before the page's scripts run, so
      the site's inline marker script takes its real path — and asserts that
      the header's padding-top is at least 47px plus the gap and that the
      sing view's top bar is clear of the header; verify the check runs and
      passes against the preview
- [x] 3.2 Run `npm test` and verify the whole suite passes, and run
      `node scripts/repro-typecheck.mjs` and verify it reports no errors
- [x] 3.3 Deploy the branch to the preview and verify that
      `psalter-beta.gsdlabs.dev` behaves as it does today in a browser tab,
      and that the standalone check passes against the preview
- [x] 3.4 Hand the preview to the operator with the one thing only they can
      do: add the app to the home screen on their iPhone and confirm that the
      header's content sits clear of the clock
- [x] 3.5 Post the outcome on issue #247 — what changed, what was verified,
      and the open question about the status bar band's colour — and close the
      issue when the change lands

## Workflow follow-up

- Archive the change after the operator has signed off on the preview.
- Sync the spec delta into `openspec/specs/layout/standalone-top-inset/`.
