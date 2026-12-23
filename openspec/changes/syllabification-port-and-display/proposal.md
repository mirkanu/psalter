# Proposal

## Why

The syllables the site prints are split by `nlp-syllables`, a dictionary
segmenter, plus a hand-written override table (`PSALM_SYLLABLE_OVERRIDES` in
`src/lib/lyrics.ts`). The override table exists precisely because the
segmenter is wrong about the Psalter's vocabulary — the praise-words, the
`-eth` verb forms, the archaic elisions — and every entry in it is a defect
that had to be found by eye.

Dieuwe de Boer's [open-1650](https://github.com/kadencartwright/open-1650)
takes a different approach: it splits a word into a **given number** of
sung syllables, choosing the boundaries itself, and it fits a whole line to
the metre's syllable count rather than splitting each word in isolation. The
implementation is MIT-licensed and small enough to port. It is the better
tool for this job, and it is also the only version of the job we have seen
that treats the metre as the constraint.

Two things follow from that. The site can adopt a better splitter, and it can
show the visitor how a word is sung in the views that currently print the
words whole.

## What Changes

- **A ported splitter.** The open-1650 metrical syllabifier (MIT, © 2026 Kaden
  Cartwright) is ported into `src/lib/` as TypeScript, with the MIT notice
  kept with the ported code. Only the *code* is taken; none of the upstream
  corpus — text, underlays or tune data — is copied, because our text is our
  own and the upstream underlay layer is CC0-intended but not formally
  dedicated.
- **One splitter, two ways of asking it.** Where the split places syllables
  under notes, the splitter is asked for the number of syllables the notes
  require, so the count — and therefore the alignment — cannot move. Where
  the split is only printed, it is asked to fit the line to the metre's
  syllable count, which is what it is good at.
- **A permanent backup of the current syllabification.** Before anything
  changes, the split the site produces today for every word in the corpus is
  written down in a committed file, and the current implementation is kept
  behind a switch. Any line's previous split can be reproduced from the file
  alone, without the old library.
- **A comparison command.** One command reports how the new split differs
  from the old one, over every psalm line, so the change is measured rather
  than asserted.
- **A settings-menu toggle.** The sing view's bottom-right settings menu gains
  a control that prints the syllable split in the lyrics of every view except
  the inline staff, which already prints the syllables under the notes. The
  choice is remembered on the device and is off by default, so nothing changes
  for a visitor who does not ask for it.

No breaking changes. No schema change. The words the site prints are
unchanged; only the boundaries inside a word are.

## Capabilities

### New Capabilities

- `singing/syllabification`: the splitter the site uses for the words it
  sings, the constraint that its use may not move the syllable count of a
  line that is placed under notes, the permanent record of the previous
  syllabification, and the command that compares the two.
- `singing/syllabified-lyrics`: the settings-menu control that turns the
  syllable split on in the lyrics, where it applies, what it does to the
  words, and the layout it must not disturb.

### Modified Capabilities

None.

## Impact

- **New modules**: `src/lib/syllables/metrical-syllables.ts` (the ported
  splitter), `src/lib/syllables/legacy.ts` (the current splitter, moved and
  kept), and `src/lib/syllables/compare.ts` (the comparison).
- **New dependency**: `syllable` (MIT) for the syllable count. The upstream
  splitter's other two dependencies are deliberately **not** added — see
  `design.md`, D2.
- **Changed**: `src/lib/lyrics.ts` (the strategy switch and the two ways of
  asking the splitter), `src/lib/stanza-cycles.ts` (the inline `w:` lines ask
  for the count the notes need),
  `src/components/notation/StanzaList.tsx` (prints the split when it is
  asked to), `src/components/notation/NotationRenderer.tsx` (carries the
  choice down), `src/components/singing/SingingView.tsx` and
  `src/components/singing/GearPopover.tsx` (the control and its memory).
- **New data file**: `data/syllabification/legacy-word-splits.json` — the
  permanent record of the syllabification in use before this change.
- **No schema change**, no API change, no change to the words themselves.
