# Proposal

## Why

The sing view offers a visitor two audio sources — the digital playback of the
tune's abcjs notation, and the SoundCloud recording — through a single toggle,
and it teaches that toggle with a one-time hint. Three things are wrong with
it, and they were all found by people using the site.

**1. The digital player plays notation the visitor is not allowed to read.**
147 tunes have digital notation. Only **73** of them have an approved melisma
decision; 14 are explicitly *not* approved, and 60 more have no decision row
at all. The site's editorial rule is explicit approval only —
`resolveStaffInlineApproved()` in `src/lib/inline-staff-gating.ts` returns true
only for `'approved'`, and a non-approved tune renders its **scanned score
sheet**, never the live notation. But the MIDI player plays the abc regardless.
So for those tunes the visitor reads the approved scan and hears the
unapproved digital version. Sam's report (#139) is exactly this: *"Farrant
etc, which do NOT have approved digital notation, should have the midi player
disabled (because midi player is based on digital notation)"*, and #123 says
the same of the piano player.

**2. The one-time hint is clipped off the side of the screen on a phone.**
The hint is a `whitespace-nowrap` popover centred on the toggle
(`absolute bottom-full left-1/2 -translate-x-1/2`). The toggle is the
**leftmost** control in the player bar, so on a 390 px phone the hint starts
off-screen. Sven reported it (#126: *"hint bubble bottom left in sing view
(popup player) is a bit off screen"*) and so did the bug list (#114: *"Audio
player hint not displayed properly on mobile"*).

**3. The hint is consumed by whichever surface the visitor happens to open
first.** The tour is one-time *and global* — `localStorage['psalter-player-toured']`
— so if the visitor opens a tune page first, the psalm sing view will never
teach them the toggle. Emily-Kate reported exactly this after using the beta
preview: *"For the player, the hint to change audio format does not appear in
psalm view? Only in tune view?"*

There is a fourth, smaller one: the "Digital / Original scan" score-source
toggle on the psalm's staff view was commented out in 2026-09 (#48), so a
visitor on the tune page can choose the scan and a visitor on the psalm page
cannot. It is hidden for a good reason in SPLIT-LEAF (where the scan is
already the only rendering) but not in the INLINE staff view, which is where
the visitor was asking for it.

## What Changes

- **The digital player is offered only when the digital notation is approved.**
  One rule, in one place, shared by the sing view and the tune page: the
  audio a visitor hears is the notation they can read.
- **The one-time hint is shown per surface**, not once globally, so the psalm
  sing view teaches its own toggle, and the tune page teaches its own.
- **The hint is inside the viewport** at 390 px, in every variant of the
  player bar.
- **The score-source toggle** (Digital / Original scan) is offered again on
  the psalm's staff view, but only where the digital notation is what is
  actually rendering — the same condition the tune page uses.

## Capabilities

### New Capabilities

- `singing/audio-sources`: which audio sources and notation sources the sing
  view offers for a given tune, and how the one-time hint teaches them.

### Modified Capabilities

None.

## Impact

- **`src/lib/audio-sources.ts`** (new) — the rule: given a tune's assets
  (abc notation, recording, approval status), which audio sources exist and
  which notation sources exist. Pure functions, unit-tested.
- **`src/components/singing/PlayMiniBar.tsx`** — the source toggle and the
  hint: which sources it offers, where the hint is anchored, and the
  one-time key becomes per-surface.
- **`src/components/singing/SingingView.tsx`** — passes the approval status
  into the player, so the rule is applied where the tune is known.
- **`src/components/singing/GearPopover.tsx`** — the score-source toggle is
  offered again, under the condition the tune page already uses.
- **`src/components/singing/LegacyAudioEmbed.tsx`** and
  **`src/components/notation/NotationRenderer.tsx`** — the Legacy view's
  embedded piano player obeys the same rule (it plays the digital notation,
  so it is withheld for an unapproved tune).
- **`src/components/TuneMiniBarSection.tsx`** and
  **`src/app/tunes/[slug]/page.tsx`** — the tune page's player is gated the
  same way, so a tune behaves the same on both pages.
- **No database change.** Approval is already recorded in
  `tune_melisma_decisions`.

## Out of scope

- **#137** (Psalm 6b says "unknown meter" instead of "no default tune", and
  the tune picker should open proactively). That is about the *absence* of a
  tune, not about which sources a tune offers.
- **#31** (the abcjs note highlight does not reach the visible staff in
  chromeless mode). That is an abcjs wiring problem inside the synth, not a
  question of what is offered.
- **#48's** underlying product question — whether the psalm page should offer
  the scan at all — is settled here by the same rule the tune page uses, but
  the decision to *hide* it in 2026-09 is not reversed wholesale: the toggle
  comes back only where it does something.

## The numbers

| | count |
|---|---|
| tunes with digital (abc) notation | 147 |
| of those, with an **approved** melisma decision | 73 |
| of those, explicitly **not approved** | 14 |
| of those, with no melisma decision row at all | 60 |
| of the unapproved ones, with a recording to fall back to | 56 |

So the change removes the digital player from the tunes whose notation the
site does not show — which is the point: the audio should match the page.
