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

## 4. The frost

- [x] 4.1 Move the frost onto a pseudo-element behind the content
      (`.psalter-frost` in `src/app/globals.css`), and apply it to the site
      header, the sing view's top bar, the sing view's bottom bar, the
      recording bar and the explore page's sticky bars; verify the header is
      still frosted over the content scrolling under it and that its own
      content is no longer inside a backdrop-filtered element
- [x] 4.2 Make sure the class does not set `position` — an unlayered rule
      beats Tailwind's `sticky`/`fixed` utilities, and the sing view's top bar
      stopped sticking until it was fixed; verify the top bar's computed
      position is `sticky` and it sits directly below the site header

- [x] 4.3 Paint the band solid where the device reports one — the frost
      behind it showed the blurred page through the header's own
      translucency, which is the "shaded strip" — and verify the band's
      height is the device's inset and that it is zero where iOS owns the
      band
- [x] 4.4 Add a build id chip to the header off the canonical host: an iOS
      home-screen app caches its web app, so the app on a phone can be weeks
      behind the preview and the symptom has no visible cause; verify the
      chip shows the running build id on the preview and is absent on the
      canonical host
- [x] 4.7 Remove the build id chip once the cause was found and the fix
      confirmed — the footer already carries the build for a logged-in
      admin, on production too; verify the chip is gone from the header and
      that the admin footer indicator is untouched

- [x] 4.5 Remove the frost from the surfaces at the top of the viewport —
      the site header and the sing view's top bar — because iOS samples the
      backdrop at the scroll boundary and renders a soft smear of the page's
      top edge there; verify both surfaces are opaque and the sing view's
      top bar still sits directly below the header

- [x] 4.6 Stop iOS 26's blur at the top of an installed app with a fixed,
      full-width edge strip that has a background (clipped to text, so it
      paints nothing) — the box WebKit's edge sampling looks for; verify the
      strip is in the document, is shown only in an installed app on iOS, and
      takes no taps

## 5. Verification

- [x] 5.1 Update `scripts/check-standalone-top-inset.mjs` for the new
      arrangement — the site must reserve no band, and the chrome below the
      header must stack correctly — and verify the check passes against the
      preview
- [x] 5.2 Run the suite (`npx vitest run src/` and `npx vitest run tests/`
      against the psalter database) and verify no new failures against
      `master`, and run `npx tsc --noEmit` and verify it reports no errors
- [x] 5.3 Deploy the branch to the preview and verify that
      `psalter-beta.gsdlabs.dev` behaves as it does today in a browser tab
- [x] 5.4 Hand the preview to the operator with the one thing only they can
      do: remove the home-screen app, add it again, and confirm that the
      header has no shaded strip at the top, that the menu's first entry is
      visible, and that a modal's grabber and close button are visible
- [x] 5.5 Post the outcome on issue #247 — what changed, what was verified,
      and the one open question (the band colour) — and close the issue when
      the change lands in production

## Workflow follow-up

- Archive the change after the operator has signed off on the preview.
- Sync the spec delta into `openspec/specs/layout/standalone-top-inset/`.
