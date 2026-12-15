# Design — singing/audio-sources

## The problem, restated

The sing view has one audio surface — the player bar — and one set of rules
for what it shows. Those rules are scattered across four components
(`PlayMiniBar`, `SingingView`, `GearPopover`, the tune page) and they do not
agree with each other or with the site's editorial rules.

## The rule

New module `src/lib/audio-sources.ts`:

```ts
export type AudioSource = 'digital' | 'recording'

export function resolveAudioSources(opts: {
  hasAbc: boolean
  melismaStatus: string | null | undefined
  hasRecording: boolean
}): {
  sources: AudioSource[]
  canSwitch: boolean
  defaultSource: AudioSource | null
}
```

- The **digital** source needs `hasAbc` **and** an approved melisma status.
  Approval is `status === 'approved'` and nothing else — the same rule
  `resolveStaffInlineApproved()` already applies to whether the live notation
  is shown at all.
- The **recording** source needs a recording URL.
- `canSwitch` is true only when there are two sources.
- `defaultSource` is the visitor's remembered choice when that source exists,
  otherwise the only source, otherwise null.

The approval half of this is not new policy: the site already refuses to
*show* unapproved digital notation. This change makes the audio obey the same
rule, so that what a visitor hears and what a visitor reads are the same thing.

## Why split-leaf does not withhold the piano

The spec's headline is "the audio matches the notation the visitor is
reading", and on the sing view there is a layout where the notation the
visitor reads is the scan — split-leaf, which ALWAYS renders the scanned
pages (`forceStaffJpgFallback` in NotationRenderer.tsx), even for an approved
tune. Should the piano be withheld there too?

**No.** The two cases are different in kind:

- **Unapproved** is an *editorial* refusal: the site's precentors have not
  checked the digital version's melismas, so the digital playback is of
  something the site does not stand behind. The visitor reading the scan and
  hearing the digital version would be hearing something the site has
  declined to show.
- **Split-leaf** is a *layout* choice: the digital split-leaf is disabled
  because the two-column score-and-lyrics layout does not work with live
  abcjs. The scan and the digital notation are the same approved music, and
  the digital notation is rendered in the inline staff layout — the visitor can
  see exactly what they hear by switching layout.

Withholding the piano in split-leaf would also make the source switch's
availability depend on the layout: the same visitor, on the same tune, would
get the piano in one layout and the recording in the other, with the switch
appearing and disappearing as they moved. That is a worse answer than the one
the rule gives.

## Why the hint is off-screen

The toggle is the leftmost control in the bar:

```tsx
<div className="relative">
  <button … data-audio-source-toggle>…</button>
  {showScToggle && showTour && (
    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 z-50">
      <div className="… whitespace-nowrap">Tap here to change audio format</div>
```

The popover is centred on the toggle and does not wrap. On a 390 px phone the
toggle sits about 12 px from the left edge, so a ~200 px popover centred on
it starts at roughly −90 px: off the screen, clipped.

**The fix** anchors the popover to the *bar* rather than to the toggle, and
lets it align to the bar's own edge — the same approach the rest of the mobile
chrome takes. The copy becomes a short, two-line thing that can wrap, so its
width is bounded by the bar rather than by its text.

## Why the hint disappears after visiting a tune page

```ts
useEffect(() => {
  if (!hasSc) return
  try {
    if (!window.localStorage.getItem('psalter-player-toured')) setShowTour(true)
  } catch { /* ignore */ }
}, [hasSc])
```

One global key, `psalter-player-toured`. The tune page mounts the bar
immediately; the psalm sing view mounts it only when the visitor presses
play. So the tune page takes the hint, and the sing view — which is where
most singing happens — never teaches it.

**The fix** makes the key per surface: `psalter-player-toured:tune` and
`psalter-player-toured:sing`. The legacy global key is still honoured on
read — **on the tune surface only**, the surface where it was historically
shown. The sing surface starts fresh, because the whole point of the fix is
that a visitor who met the hint on the tune page still meets it in the sing
view.

The rule lives in the same module as the rest of the rule, so it can be
tested without a browser:

```ts
export function tourKeyFor(surface: TourSurface): string
export function shouldShowTour(storage: TourStorage, surface: TourSurface, canSwitch: boolean): boolean
```

`shouldShowTour` returns false when there is no switch to teach, false when
this surface has already seen it, and true otherwise. A storage that throws
(private mode) returns true — the hint is shown rather than the player
breaking.

## The score-source toggle (#48)

`GearPopover` commented the toggle out on 2026-09-05 because in split-leaf
the scan is already the only rendering, so a "Digital" option would do
nothing. The tune page kept its own version of the toggle, gated by
`computeScanToggleVisible()` — which requires that live abcjs is what renders
and that a scan exists.

The tune page's helper, `computeScanToggleVisible()`, cannot be reused
verbatim on the psalm page: it returns false unless `tunePageMode` is true,
because the tune page has no gear popover at all. The psalm page therefore
uses the equivalent condition expressed in its own terms — the inline staff
view, with the approval gate satisfied and a scan on file:

```ts
const showScoreSourceRow =
  isMusicNotes && isStaff && !isSplit && staffInlineApproved && originalScanAvailable
```

`!isSplit` is the load-bearing term: split-leaf always renders the scan
(`forceStaffJpgFallback`), so a "Digital" option there would do nothing.

**What the inline view does when the scan is shown.** The inline staff
interleaves the `w:` lyric lines inside the abcjs SVG, so a flat scan cannot
be interleaved with them. `AbcPlayer` already handles this: with
`showOriginal` on, the SVG is replaced by the scanned image and the lyrics
render below it (`renderLyricsBelow`). The lyric-to-note pairing is set
aside, not broken — which is what a visitor asking for the original sheet
wants.

## What this does not change

- **The Legacy view** has its own always-on MIDI embed and hides the popup
  player. The embed is NOT untouched: it plays the digital notation, so it
  obeys the same approval rule and renders nothing for an unapproved tune.
  The SoundCloud embed that Legacy shows above it is unaffected — a
  recording is a recording, not the digital notation.
- **The synth's note highlight** (#31) is a separate problem inside the
  abcjs wiring.
- **Which tune is playing** is untouched. This is about what the visitor may
  choose, not what the site chooses for them.

## Risks

- **74 tunes lose the digital player.** That is the point of the change, but
  it is a visible difference, and for a tune whose recording does not exist
  either, the audio goes away entirely. The rule says "no audio control is
  offered" in that case, which is a better answer than a player that plays
  notation the site does not show.
- **The remembered source may no longer exist.** A visitor whose last choice
  was the digital playback of a tune that is no longer approved must fall
  back to the recording. `resolveAudioSources` handles that: the remembered
  choice is used only when it is among the available sources.
- **The key's meaning changes.** `psalter.audioLastSelected` used to be
  written on every psalm page load with the site's default ('midi'), so it
  recorded what the visitor last HEARD rather than what they CHOSE. With the
  rule above, that would turn a fallback into a standing preference — the
  piano would never come back on an approved tune. The key now means "the
  source the visitor explicitly chose", and it is written only when the
  visitor switches (or when the legacy key is migrated). A visitor who has
  chosen nothing has no stored preference, and each tune plays its own
  default.
- **The notice must not nag.** A visitor who prefers the piano meets a
  fallback on every tune whose notation is not approved. The notice is
  therefore gated on a `sessionStorage` flag: once per browser session, not
  once per tune.
- **Approval is per decision row, and a tune can have several.** The
  existing `fetchTuneMelismaStatus()` already resolves one status per tune;
  the change reuses it rather than re-deriving it.
