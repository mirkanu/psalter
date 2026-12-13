# Proposal

## Why

Turning off site-wide link prefetch (PR #149) removed a prefetch storm — the psalm listing used to issue 213 RSC requests covering 53 pages on load — but it left the most common navigation slower than it was. The click from the psalm listing into a psalm is now **140 ms against a 93 ms baseline**, measured on the beta preview.

That baseline number was an accident of the storm: because all 136 tiles were prefetched, the clicked tile happened to be in the browser's router cache already. With prefetch off, the payload is fetched on demand when the tap lands.

The fix is a different primitive, and `docs/research/visitor-workflows.md` §"Prefetch on hover is the wrong primitive" already names it: **tap-imminent** prefetch — prefetch the one target the visitor has signalled intent for, rather than 136 targets on idle. On a phone there is no hover, so tap-imminent is the only signal available; the doc is explicit that the modal psalm picker (Mode C) and the precenting left/right buttons (Mode A) are the two transitions that must be prefetched.

## What Changes

- The psalm tile grid prefetches the tile being touched, on `pointerdown`, before the navigation commits. One request, fired when the visitor has signalled intent — not 136 requests fired because the page rendered.
- The modal psalm picker (Mode C) prefetches the tile under the finger in the same way. It currently navigates via `router.push` from `PsalmListingGrid`, so it has no prefetch at all today, and it is the transition the docs call the most latency-sensitive in the site.
- The tap-imminent prefetch is implemented as a reusable primitive, not as logic in the grid, so the precenting left/right buttons (Mode A) can use it too.

No user-visible behaviour changes other than latency. The prefetch is invisible: it warms the router cache for a target the visitor has already chosen.

## Capabilities

### New Capabilities
- `navigation/tap-imminent-prefetch`: the site prefetches the navigation target a visitor has signalled intent for, at the moment of the signal, rather than prefetching many targets speculatively or not at all.

### Modified Capabilities

None. `openspec/specs/` has no existing capabilities beyond the one this change and the deploy change introduce.

## Impact

- **`src/components/PsalmNumberBox.tsx`** — the tile component; gains the pointerdown prefetch on the link form.
- **`src/components/PsalmListingGrid.tsx`** — passes the prefetch target down; already holds a `useRouter`.
- **`src/components/PsalmPickerModal.tsx`** — the Mode C path; benefits from the same primitive through `PsalmListingGrid`.
- **A new component or hook** — the reusable tap-imminent prefetch primitive.
- **`docs/research/visitor-workflows.md`** — the doc that specifies this behaviour should record that the primitive now exists and which transitions use it.
- **No change to the data, the routes, or the caching posture.** The change adds requests the visitor asked for; it does not restore the storm.

## Out of scope

- **The precenting left/right navigation.** PR #149 opted those links back into the site-wide `Link` prefetch, and they are not changed here. The primitive is shaped so that they could use it if that ever stops being true.
- **The site's `Link` wrapper** (`src/components/Link.tsx`). It keeps prefetch disabled by default, and this change does not re-enable it or make it the place the tap-imminent behaviour lives.
- **Idle-after-render prefetch.** `docs/research/visitor-workflows.md` reserves that for the sing view, where there is exactly one likely target. The listing has 136.
