# Proposal

## Why

The syllables the site sings are still chosen by an algorithm. The dictionary
segmenter got the Psalter's vocabulary wrong ("as-tray", "bless-ed-ness",
"wal-keth"), and the metrical splitter ported from open-1650 got it wrong in
its own way ("wal-keth" it fixes, but "si-nners" it does not). Neither knows
how the congregation actually sings: the precentors' own hand-setting of
Psalm 1 (`data/syllabification/hand-setting-psalm-1.txt`) divides
"si-tteth", "a-ppear", "as-sembly" and "un-god-ly", and fits CM 8.6.8.6
exactly, line for line. No splitter reproduces it.

The hand-setting also shows something the splitters cannot know: **the metre
counts a line, not a word.** The same word is sung differently in two lines of
the same psalm — "assembly" is two syllables in a line that must have eight,
and three in a line that must have six — so a word-level lookup cannot be
right, however good the word-level rules are.

So the division has to be made per line, and it has to be kept. This change
builds the store for it, the read path that uses it, and the generator that
fills it.

## What Changes

- **A permanent store of the sung syllables, one row per metrical line.**
  `psalm_line_syllables` holds, for every line of every psalm version, the
  line's words divided into their sung syllables — one entry per word, so
  that no word is lost and the elided forms ("th'") are marked as elided. The
  table is created on demand, as the deploy path does not push the schema.
- **The stored division is what the site sings and prints.** The read path
  puts the stored division on the line, and the inline staff and the printed
  lyrics both use it in place of the automatic splitter. The automatic
  splitter stays, and stays behind its switch, for a line with no stored
  division.
- **A generator that asks a model, and keeps only what it can check.**
  `scripts/llm-syllabify.ts` asks a model to divide the lines of the corpus,
  with the operator's hand-setting as the style to match and the metre's
  syllable count as the constraint. Every answer is checked against the words
  of the line — the same number of words, in the same order, with the same
  letters — and an answer that fails is refused rather than stored. A line
  whose syllables do not come to the metre's count is asked for again.
- **The hand-setting kept in the repository**, and a command that measures the
  model's division against it, so the change is measured rather than asserted.

No breaking changes. The words the site prints are unchanged; only the
boundaries inside a word, and the number of syllables in a line that is
placed under notes, may differ — and the latter only where the stored
division says the automatic one was wrong.

## Capabilities

### Modified Capabilities

- `singing/syllabification`: the stored division of a line becomes the
  division the site sings, the count under the notes follows the stored
  division rather than the automatic splitter's, and the hand-setting is kept
  as the reference the model is measured against.

## Impact

- **New table**: `psalm_line_syllables` (psalm version, stanza, line, the
  division, where it came from). Created on demand by
  `src/lib/syllables/line-syllables-schema.ts`; declared in
  `src/db/schema.ts`.
- **New modules**: `src/lib/syllables/division.ts` (the pure helpers that turn
  a stored division into text) and
  `src/lib/syllables/line-syllables-store.ts` (reading the table and putting
  the divisions on the lines).
- **New scripts**: `scripts/llm-syllabify.ts` (the generator),
  `scripts/check-against-hand-setting.ts` (the measurement),
  `scripts/show-syllabification-table.ts` (the three-way comparison).
- **New data file**: `data/syllabification/hand-setting-psalm-1.txt` — the
  operator's own setting of Psalm 1, the ground truth the model is measured
  against.
- **Changed**: `src/lib/lyrics-structured.ts` (the `Line` type carries the
  stored division), `src/lib/stanza-cycles.ts` (the inline `w:` line asks the
  stored division first), `src/components/notation/StanzaList.tsx` (the
  printed lyrics print the stored division),
  `src/db/queries/psalms.ts` and `src/db/queries/tunes.ts` (the read path
  puts the stored divisions on the lines).
- **No API change**, no change to the words themselves.
