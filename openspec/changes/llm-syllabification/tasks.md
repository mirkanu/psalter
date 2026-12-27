# Tasks

Tracker items: none yet — the work was asked for in the session of 2026-12-27,
after the syllabification port (#308, #309) was found wanting. Every task below
carries the item it implements once one is opened.

## 1. The permanent store

- [ ] 1.1 Declare `psalm_line_syllables` in `src/db/schema.ts`: the psalm
  version, the stanza, the line, the division, where it came from, and the
  model that proposed it. Verify: `npx tsc --noEmit` passes, and the table's
  shape is the one the reader expects.
- [ ] 1.2 Write `src/lib/syllables/line-syllables-schema.ts`: the statement
  that creates the table on demand, with the unique index on
  (version, stanza, line). Verify: the statement is idempotent, and running it
  twice leaves one table.
- [ ] 1.3 Write `src/lib/syllables/division.ts`: the pure helpers — the
  syllable count of a division, the division as an abc `w:` line, the division
  as a reader reads it, and the letters of a division. Verify: unit tests
  cover a division with an elided word, and a division whose count is checked.

## 2. The read path

- [ ] 2.1 Add `wordSyllables` to the `Line` type, and write
  `src/lib/syllables/line-syllables-store.ts`: read the table for a set of
  versions, and put the divisions on the lines. Verify: unit tests cover a
  line with a division and a line without.
- [ ] 2.2 Make the inline staff use the stored division
  (`src/lib/stanza-cycles.ts`), and the printed lyrics use it
  (`src/components/notation/StanzaList.tsx`). Verify: the printed lyrics and
  the syllables under the notes are the same division of the same words.
- [ ] 2.3 Put the stored divisions on the psalm detail and the tune detail
  (`src/db/queries/psalms.ts`, `src/db/queries/tunes.ts`). Verify: the psalm
  page and the tune page sing a psalm the same way.

## 3. The generator

- [ ] 3.1 Write `scripts/llm-syllabify.ts`: read the corpus, ask a model for
  each line's division with the metre's count for the line, check every
  answer against the words of the line, and write a file of the answers.
  Verify: the script runs over two psalms, writes a file, and writes nothing
  to the database.
- [ ] 3.2 Ask again, with the model thinking, for every line whose syllables
  do not come to the metre's count. Verify: the number of lines that come to
  the count is reported, and the cost of the run is reported in tokens and in
  provider charges.
- [ ] 3.3 Write the answers to the table (`--import`), and check each answer
  again against the words of the line in the database. Verify: a dry run
  reports what it would write and writes nothing; a real run writes only the
  rows the file holds.

## 4. The measurement

- [ ] 4.1 Keep the operator's hand-setting of Psalm 1 in
  `data/syllabification/hand-setting-psalm-1.txt`. Verify: the file is the
  setting as it was written, line for line.
- [ ] 4.2 Write `scripts/check-against-hand-setting.ts`: how many of Psalm
  1's lines the division matches, and how many come to the metre's count,
  beside how many of the hand-setting's own lines come to it. Verify: the
  command writes nothing.
- [ ] 4.3 Write `scripts/show-syllabification-table.ts`: the v1, v2 and LLM
  divisions side by side for a psalm, with the metre's count marked. Verify:
  the table is produced for Psalms 1 and 2, and the tally at the foot of it is
  the tally of the table.

## 5. The corpus

- [ ] 5.1 Ask the operator's approval for the cost of the run over the whole
  corpus, with the estimate from a measured run over two psalms. Verify: the
  estimate is stated in the session report before the run starts.
- [ ] 5.2 Run the generator over the whole corpus, into a file, and report
  what it cost against the estimate. Verify: the report gives the estimate
  and the actual, and says where the figure came from.
- [ ] 5.3 Write the corpus to the table, and report how many lines were
  refused, how many do not come to the metre's count, and how many lines the
  model divided differently from the hand-setting. Verify: the counts are in
  the session report.
- [ ] 5.4 Write the division of the lines that differ from the hand-setting
  into the report, so that the operator can set them by hand. Verify: the
  report lists every such line with both divisions.
