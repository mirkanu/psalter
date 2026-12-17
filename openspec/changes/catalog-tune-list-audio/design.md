# Design

## Where the rule already lives

`src/lib/audio-sources.ts` owns the rule:

```ts
export function resolveAudioSources(opts: {
  hasAbc: boolean
  melismaStatus: string | null | undefined
  hasRecording: boolean
}): AudioSourceResolution
```

The digital source needs digital notation **and** an approved melisma
decision; the recording source needs a recording; a switch is offered only
when there is more than one source. `resolveStaffInlineApproved` decides
the approval, so the notation rule and the audio rule cannot drift apart.

Three surfaces already call it:

| Surface | Calls it |
|---|---|
| the sing view's mini bar | `PlayMiniBar` → `resolveAudioSources` |
| the tune page's player | `src/app/tunes/[slug]/page.tsx` → `audioSources` |
| the precent sing view | the same `PlayMiniBar` |

The tunes list does not. `TuneRowInlinePlayer` asks two questions of its
own — "does this tune have ABC?" (`hasTuneAbc`) and "does it have a
recording?" (`tuneRecordingUrl`) — and offers the ABC player on the first
answer alone. That is the whole defect.

## Why the list was left behind

The approval rule arrived with the `singing/audio-sources` change (the sing
view and the tune page). The list's inline player was written earlier, for
a different purpose — a switch between a recording and the synth — and kept
its own question. Nothing in the change touched it, and nothing in the list
made the omission visible: the list's rows did not carry the melisma
decision, so the rule could not have been applied there without a query
change.

## The change

1. **`fetchAllTunes` carries the decision.** The alternate-tune query
   (`fetchTunesByMeter`) already fetches the latest non-null melisma
   decision per tune and puts it on the row; `fetchAllTunes` — the query
   behind the tunes list — now does the same, with the same semantics (the
   latest decision by `createdAt`, ignoring rows whose status is NULL).

2. **The row carries it.** `TuneRow` gains `melismaStatus`.

3. **The list applies the rule.** `TuneRowInlinePlayer` calls
   `resolveAudioSources` with the tune's ABC, its decision and its
   recording. The ABC tab is offered only when the digital source is on
   offer; the recording tab only when a recording is; the switch between
   them only when there are two. `hasAnyTuneMedia` — which decides whether
   the row's music button appears at all — becomes "does this tune have
   anything to play".

## What a visitor sees

| | Today | After |
|---|---|---|
| Webb (no decision, no recording) | an ABC player in the list, nothing on its tune page | nothing in the list, nothing on its tune page |
| Crimond (approved, recording) | a recording and an ABC player, switchable | the same |
| a tune with a recording but no approval | the recording, plus an ABC player | the recording, and no switch |

The scan is still what the site shows for a tune whose notation is not
approved — on the tune page's Notation tab and in the sing view. Nothing
about the notation changes; only the audio the list offers.

## The other way round

If the church wants a tune's digital notation published — Webb's, say —
the route is a melisma decision for it (`approved`), which is editorial work
tracked in issue #28, not a change to this rule. Sixty of the sixty-nine
tunes in this position have no decision row at all.
