# Tasks

Tracker items: **#308** — port the open-1650 syllabifier and keep a permanent
backup of the current syllabification. **#309** — show syllabified lyrics in
the sing view. Every task below carries the item it implements.

## 1. The permanent record of the current syllabification (#308)

- [x] 1.1 Write `scripts/snapshot-legacy-syllabification.ts`: it reads every
  distinct word in the corpus from `psalm_versions.lyrics_structured`, splits
  each with the current splitter, and writes
  `data/syllabification/legacy-word-splits.json` — the word, its split, the
  splitter it was taken from and the date. Verify: the file is written, the
  word count is reported, and ten words spot-checked against
  `syllabifyForAbc` match.
- [x] 1.2 Write the reader that rebuilds a line's legacy split from that
  record alone, with no dependency on `nlp-syllables` and none on the current
  implementation, and verify it reproduces the same split as the current
  splitter for every line of Psalm 23 and Psalm 148 (a common-metre psalm and
  a non-common-metre one) — a test asserts the two agree word for word.
- [x] 1.3 Commit the record before any splitter code lands, and verify the
  file is in the repository and that `git log` shows it was committed on its
  own, ahead of the port.

## 2. The ported splitter (#308)

- [x] 2.1 Add `syllable` (MIT) to `package.json` and verify the install
  succeeds and the licence of the package is recorded in the attribution note
  written in 2.4. `hypher` and `hyphenation.en-us` are deliberately **not**
  added — the latter ships no licence statement (design.md, D2).
- [x] 2.2 Port the upstream splitter to `src/lib/syllables/metrical-syllables.ts`
  as TypeScript: `bareWord`, `metricalSyllableCount`, `splitMetricalWord`,
  `groupMetricalTokens`, `fitMetricalLine`, the boundary candidates, and the
  upstream's tables (`forcedCounts`, `markedFragmentPatterns`,
  `metricalPreferences`). Keep the MIT notice and the upstream attribution in
  the file's header, and leave the hyphenation-pattern step behind a seam
  that returns nothing until a licensed pattern source is agreed. Verify:
  unit tests cover the marked fragments, the elided forms (`th'`, `'s`), the
  `-eth` verb forms and a word that cannot be split.
- [x] 2.3 Port the current splitter to `src/lib/syllables/legacy.ts`, unchanged
  in behaviour, and verify the existing `src/lib/lyrics.test.ts` cases still
  pass against it.
- [x] 2.4 Record the attribution and the licences in a new section of
  `docs/research/lyric-to-note-alignment.md` — the upstream project, its
  copyright, the MIT terms, the licence of each dependency, and the rule that
  no upstream corpus data was taken. Verify: the section names every
  dependency and its licence, and states that the underlay data was not
  copied.

## 3. The comparison (#308)

- [x] 3.1 Add `npm run check:syllabification`: it prints, for every psalm
  line in the corpus, the current split and the recorded legacy split, and it
  lists separately the lines whose **syllable count** differs. Verify: the
  command runs against the local database, its report is captured, and no row
  in the database is added, changed or removed.
- [x] 3.2 Add the comparison's output as a checked-in report under
  `data/syllabification/`, generated from the corpus at a stated date.
  Verify: the report is in the repository and names the date it was taken and
  the splitter it compares against.

## 4. Adopting the splitter (#308)

- [x] 4.1 Add the strategy switch in `src/lib/lyrics.ts` — one named constant
  choosing between the legacy splitter and the ported one — and make the
  inline path ask the splitter for the syllable count the line already has,
  so the count cannot move. Verify: with the switch on the legacy splitter,
  the comparison reports no change anywhere and the existing syllable tests
  pass.
- [x] 4.2 Check the ported splitter against the worked reference in
  `docs/research/lyric-to-note-alignment.md` §8 (Psalm 23, Crimond, nle by
  nle and note by note): the syllables and their notes are unchanged, and any
  difference in the boundaries inside a word is recorded in the change's
  outcome notes.
- [x] 4.3 Turn the switch to the ported splitter for the inline path.
  Verify: the comparison reports **no** line whose syllable count changed, the
  Psalm 23 / Crimond check in 4.2 still passes, and the full test suite is no
  worse than `master`.
  *Changed while the work was done:* the count the splitter is asked for is
  the number of syllables the site draws under the notes today — the legacy
  splitter applied twice, which is what the renderer does — and not the
  legacy splitter's first pass. The legacy's second pass invents fragments
  ("in- iq- u- i- ties" for a four-syllable word), and the count under the
  notes has to be the count the site draws.

## 5. The control in the settings menu (#309)

- [x] 5.1 Add the **Syllables** row to `GearPopover` — `Off | On`, in the
  style of the existing Score row — hidden in the inline staff view, wired to
  `SingingView`, and remembered in `localStorage` under
  `psalter-lyrics-syllables`, off by default. Verify: a component test shows
  the row with the current state, the row is absent in the inline staff view,
  and the choice survives a remount.
- [x] 5.2 Make `StanzaList` print the split when it is asked to: the
  syllables the site sings, in the form a reader reads them, with the words
  kept apart and no word lost. Verify: a component test shows the same words,
  in the same order, with the same verse numbers and the same common-metre
  indentation, with and without the split.
  *Changed while the work was done:* the split is **not** fitted to the
  metre. 2,081 of the 8,814 lines do not add up to their metre's count, and
  fitting them means dividing a word that is not divided in the singing
  ("thanks" became "tha-nks"). The printed split is the syllables the site
  sings, and a line whose syllables were set by hand is printed as the
  precentors set it.
- [x] 5.3 Carry the choice from `SingingView` through `NotationRenderer` to
  the lyrics of every sing view except the inline ones. Verify: a test shows
  the Lyrics view, the Legacy view and the split-leaf views splitting the
  words, and the inline staff's `w:` lines unchanged.

## 6. Verification on the preview (#308, #309)

- [x] 6.1 Run the full test suite and the type check, and confirm the
  failures are the same failures `master` reports. Verify with `npm test` and
  `node scripts/repro-typecheck.mjs`, diffed against `master`.
  *Done:* the failure sets are identical — 15 files, 24 tests, all of them
  pre-existing on `master` — and the type check reports the same two
  pre-existing errors.
- [x] 6.2 Run the measure-lyrics Playwright script at 390, 768 and 1440
  pixels in all four view modes, with the split on and with it off. Verify:
  `block.mid === parent.mid` holds for `.lyrics-block` and `.lyrics-subtitle`
  in every case.
  *Done:* `scripts/probe-lyrics-syllables.mjs` measures the sing view on the
  preview at all three widths, in all four view modes, with the split on and
  off: the centring holds in every case.
- [x] 6.3 Deploy to the preview and read the sing view in a browser at the
  three widths, with the control on and off, in the Lyrics view, the Legacy
  view and a split-leaf view. Verify: screenshots at all three widths, and
  the words confirmed unchanged.
  *Done:* the preview carries the branch, and the screenshots are in
  `/home/gsd/.cache/scratch/syllables-shots/` — 24 of them (three widths ×
  four view modes × the split on and off). The words are unchanged; only the
  boundaries inside a word move.
- [x] 6.4 Open a pull request against `master` describing what changed, what
  was measured, what was verified and what was deliberately left out, and
  close the branch once the pull request lands.

## 7. The outcome

- [x] 7.1 Write the change's outcome notes: the comparison report's headline
  numbers, the lines whose split changed, the lines whose count changed (and
  why there are none), the licence position, and what was left out. Verify:
  the notes are in the change directory and cite the report they came from.
- [x] 7.2 Update `docs/roadmap.md` to record this workstream and its state,
  and to note the open question about the hyphenation patterns. Verify: the
  roadmap names the change and its archived-or-pending state.

## Workflow follow-up

- The change is reviewed with `/review` and with `openspec-verify-change`
  before it is archived, and the spec deltas are synced with
  `openspec-sync-specs`.
- The change is deployed to the preview and **the operator tests it in a
  browser** before anything goes to production. A green test suite and a
  successful preview deploy are not sign-off.
- Production deployment needs the operator's explicit word in that session.
