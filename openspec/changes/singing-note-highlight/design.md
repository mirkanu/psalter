# Design

## The problem, precisely

In the sing view there are **two** abcjs renderings of the same tune:

| | who draws it | what it is |
|---|---|---|
| the visible staff | `AbcPlayer` (`src/components/AbcPlayer.tsx`) | the unified ABC — the tune's own notes, re-flowed per phrase, with the words under the notes |
| the hidden render | `AbcAudioControls` (`src/components/singing/AbcAudioControls.tsx`) | the tune's own ABC, drawn off-screen at 1×1 px, because the synth needs a `visualObj` to play from |

The synth plays the hidden render. Its timing events name elements in *that*
render, and `AbcAudioControls` throws them away (its `eventCallback` only
looks for the end of the tune). The visible staff therefore never learns
which note is sounding.

`AbcPlayer` already has the whole machinery for this: it drives
`abcjs.TimingCallbacks` with its own `visualObj`, and its `highlightEvent`
adds the class `abcjs-current-note` to the elements the event names
(`src/app/globals.css:213` paints them blue). It works on the study page,
where `AbcPlayer` is both the notation and the player. In the sing view
`AbcPlayer` is the notation and `AbcAudioControls` is the player, and the two
are apart.

## Why the obvious fixes are not the fixes

**Publish the visible `visualObj` upward and let the audio use it.** Then the
timing events would name the visible elements directly, and the marking would
be exact. But the audio would then be played from the *unified* ABC rather
than from the tune's own ABC, and the sound the congregation hears would
change — including for the tunes whose unified build differs from their
source. A bug fix for a missing highlight is not a licence to change what
is sung. Rejected.

**Share one transpose state between the two components.** The two components
transpose independently today: `AbcPlayer` transposes the *notation*
(`visualTranspose`), `AbcAudioControls` transposes the *sound*
(`midiTranspose`). Measured in abcjs 6.6.3 (`setUpAudio` on a render built
with `visualTranspose: 0` and with `visualTranspose: 2`): the audio pitches
are identical — 60, 62, 64, 65, 67, 69, 71, 72 in both cases. `visualTranspose`
is a drawing instruction only, and the Key control reaches the sound once,
through `midiTranspose`. So the current behaviour is correct, and the two
states are not a bug. Sharing them would move the notation, which the
psalter should not do: the scans and the digital staff show the tune as
printed. Rejected — and recorded in the spec so it is not "fixed" later.

## The bridge: the index of the note in the tune

The two renders draw the *same notes in the same order*. That is not a
coincidence: the unified ABC is built from the tune's own ABC by
`splitOnPhraseBreaks` (`src/lib/abc-phrases.ts`) plus lyric lines, and it
re-flows the music without changing its order. Measured for Crimond: the
tune's own ABC renders **34** note heads, and the staff on screen in the sing
view renders **34** note heads — the same tune, the same count.

So the sounding note can be identified by its position in the note sequence,
and the position carried across.

- The hidden render is drawn with `add_classes: true` (it is off-screen; the
  classes cost nothing), which gives every note head the class
  `abcjs-note`. A map from element to position in the note sequence is built
  once per render.
- A timing event names elements. Looking an element up in that map gives the
  position of the note that is sounding.
- The visible staff holds its own note heads in the same order. The position
  marks that note head.

### The guard

A position is only meaningful if the two sequences are the same length. If
the staff on screen shows a different number of notes than the sound has —
a different arrangement, a staff built from another source — the positions do
not correspond, and marking one would mark the wrong note. The site
compares the counts and marks nothing when they differ. This is the rule
"only a staff that corresponds to the sound is marked", and it is a
first-class part of the contract, not a fallback.

### Rests

An event that names a rest names no note. The mark is left where it is — the
note just played stays marked through the rest — rather than blinking out
between notes.

## The channel

A React context, provided by `SingingView`, which is the only place that
holds both the staff and the player:

```
SingingView
├── NotationRendererClient → … → AbcPlayer        (the visible staff)
└── PlayMiniBarClient → … → AbcAudioControls        (the player)
```

`src/components/singing/playback-highlight-context.tsx` holds three things:
the note heads the staff registered, the position currently sounding, and
the count the player has. It applies the mark **imperatively** — adding and
removing the class on the elements themselves — rather than through state,
so that marking a note does not re-render the staff. A note head's identity
and position never change without the staff re-rendering, so the class can
be applied directly and cheaply.

The mark uses the class `abcjs-current-note`, the class the site's own
player already uses, so the CSS is unchanged and the two players cannot
drift apart. `src/lib/abc-highlight.ts` holds the shared vocabulary (the
class name, how to collect note heads, how to build the position map, how to
apply and clear the mark), and both the study page's own player and the new
channel use it.

## Where it does not apply

- **The legacy sing view** shows no staff, so there is nothing to mark.
- **The split-leaf views** show a scan of the printed page. A scan cannot
  carry a mark, and the site does not draw one over it.
- **The study and tune pages** keep their own player, which already marks
  its own staff. The new channel is inert there: `AbcAudioControls` is not
  the player on those pages, and where it is (the tune listing rows) there is
  no staff on screen to mark.
- **The tune listing rows** play a tune in a table row, with no staff. The
  channel is absent there and the components behave exactly as before.
