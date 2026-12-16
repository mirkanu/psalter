# Proposal

## Why

When a congregation sings along in the sing view, the digital (piano)
player plays the tune — and nothing on the page says which note is
playing. The visitor has the words under the staff, and a tune in their
ears, and no way to tell whether the note they are about to sing is the
note that is sounding.

The highlight machinery already exists and already works — but only in the
one place where the player and the notation are the same object. The
sing view has **two** abcjs renderings of the same tune:

- the **visible** staff, rendered by `AbcPlayer` from the unified ABC
  (with the words under the notes), and
- a **hidden** one, rendered by `AbcAudioControls` inside the mini bar,
  which is the only source the synth plays from.

The synth plays the hidden one and throws its timing events away, so the
visible staff never learns which note is sounding. Issue #31.

## What Changes

- **The visible staff learns which note is playing.** The staff publishes
  the rendering it drew; the player marks the note that is sounding on it.
- **The marking is the one the player already uses** — the same blue
  note-head the study view's own player has always drawn.
- **Where there is no live staff, nothing changes.** The split-leaf views
  show a scan of the printed page, and a scan cannot have a note marked
  on it. The marking appears in the views that draw live notation, and
  nowhere else.
- **The Key control keeps its meaning.** It transposes the sound, not the
  notation — as it has always done. The psalter is an engraved book: the
  scans and the digital staff show the tune as printed, and a control
  that moved the notation in one view and not another would be worse
  than one that moves neither. Because transposition preserves the order
  of the notes, the marking still points at the note being played.

## Capabilities

### New Capabilities

- `singing/note-highlight`: which note is playing is marked on the
  visible staff while the digital player plays.

### Modified Capabilities

None.

## Impact

- **`src/components/singing/notation-playback-context.tsx`** — new: the
  channel between the visible staff and the player.
- **`src/components/AbcPlayer.tsx`** — publishes the rendering it drew.
- **`src/components/singing/AbcAudioControls.tsx`** — marks the note
  that is sounding on that rendering.
- **`src/lib/abc-highlight.ts`** — new: the marking, shared by both
  players so the two can never drift apart.
- **`src/components/singing/SingingView.tsx`** — provides the channel.
