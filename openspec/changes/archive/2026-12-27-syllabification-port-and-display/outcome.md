# Outcome

What the change did, what it was measured against, and what was left out.

The figures below come from
[`data/syllabification/comparison-2026-12-23.json`](../../../data/syllabification/comparison-2026-12-23.json),
which `npm run check:syllabification` writes over the whole corpus — 182
psalm versions, 8,814 lines, 6,827 distinct words — and which writes nothing
to the database.

## The splitter

The metrical syllabifier from [Dieuwe de Boer's open-1650](https://github.com/kadencartwright/open-1650)
(MIT) is ported to `src/lib/syllables/metrical-syllables.ts`, with the MIT
notice kept with it. Only the **code** was taken: none of the upstream corpus
— its underlay layer is CC0-*intended* but not formally dedicated, its records
are marked `awaiting-verification`, and its text is the Free Church's received
text, not ours.

The port's boundary sources, in order: this site's own word list, the marked
fragments (the upstream's and our own), the dictionary's own boundaries, the
nearest syllables merged when the metre asks for fewer, and the upstream's
vowel-group heuristic last. That order is not the upstream's: without the
hyphenation patterns (see below) the upstream's heuristic is worse than the
dictionary's on many words, and the comparison report is what showed it.

## The permanent record

`data/syllabification/legacy-word-splits.json` holds the split of every
distinct word in the corpus, as the splitter named above produced it. The
comparison confirms it: **the record agrees with the legacy splitter on every
one of the 8,814 lines**. The old splitter also stays, behind one switch
(`SYLLABIFIER_STRATEGY` in `src/lib/lyrics.ts`), and the legacy strategy keeps
the renderer's second syllabification pass, so the rollback is exact — the
legacy rendering is byte for byte what it was.

## What changed under the notes

| | figure |
|---|---|
| lines whose `w:` line changed | 112 |
| **lines whose syllable count changed** | **0** |
| lines whose letters changed | 0 |
| lines whose syllable count under the notes changed, after the metre | 0 |

Not one line of the corpus draws a different number of syllables — neither
before the metre nor after it — and the letters of every line are the same.
`src/lib/syllables/count-preservation.test.ts` asserts all three over the
whole corpus.

**What the port changes, and what it keeps.** Where the port knows a word
better than the site's own splitter — this site's word list, or the marked
fragments from the upstream — the port's boundaries are used; where it does
not, the site's own rendering is kept. So "shepherd" is now "shep-herd" (the
marked fragment), "everlasting" is "ever-last-ing", and a word the port has
no better answer for is drawn exactly as it is today.

Every one of the changes is an improvement:

- "ever- las- ting" → "ever- last- ing"
- "ci- ty" → "cit- y"
- "han- dy-- works" → "han- dy- works"
- "she- pherd" → "shep- herd" — the split the worked reference in
  `docs/research/lyric-to-note-alignment.md` §8 has always said

## What changed in the lyrics

The printed split, when the visitor turns the control on:

| | figure |
|---|---|
| lines whose printed split changed | 55 |
| lines whose printed syllable count changed | 0 |
| lines whose words changed | 0 |

No word is dropped or added: only the boundaries inside a word move. An
elided word — "th'" — is printed as it is written, because it has no syllable
of its own in the singing and the words of a line never change. A line whose
syllables were set by hand by the precentors is printed as they set it.

**One known respelling, and it is the site's own.** Thirteen `-eth` forms are
in this site's word list with a spelling that drops a letter — "liveth" is
`live` + `eth` — and the printed split shows that spelling, because the notes
show it too. It is pre-existing (the notes have always drawn it that way) and
the word list is the congregation's own record, so it is left alone here and
noted instead: it is a change for the word list, not for the splitter.

**The printed split is not fitted to the metre.** The plan had it fitted —
the upstream splitter's headline feature, and the reason to port it — but
**2,219 of the 8,814 lines do not add up to their metre's count**, so fitting
them means dividing a word that is not divided in the singing: "thanks"
became "tha-nks" and "Praise" became "prai-se". The printed split is the
syllables the site actually sings, which is what a visitor asking for it
wants to see.

## The licence position

- The ported code is MIT, and the notice travels with it
  (`src/lib/syllables/metrical-syllables.ts`, and §10 of
  `docs/research/lyric-to-note-alignment.md`).
- `syllable` (MIT) is the one new dependency: it counts a word's syllables.
- `hyphenation.en-us` is **not** used. It ships **no licence statement at
  all**, so it is not added. The port keeps the hyphenation step behind a
  seam (`setHyphenationSource`), and the vowel-group heuristic stands in
  until a licensed pattern source is agreed. This is a decision for the
  operator, not a build decision.
- `hypher` is not added either: it exists only to apply those patterns.
- No upstream corpus data was copied.

## What was left out

- The upstream's syllable→note allocation. Our alignment stays with the de
  Boer slur algorithm and the metre-shape machinery.
- The upstream's underlay data, and its historical pronunciation decisions:
  the ported tables are a starting point, not an editorial ruling.
- The melisma editor's own syllables, and the **solfège scan path's** syllables
  (`src/lib/abc-melisma.ts`). Those syllables feed the melisma positions the
  precentors approved, and changing them would move a syllable onto a
  different note. A tune drawn from its solfège scan therefore keeps the
  site's own splitter; every other tune, and the printed lyrics, use the
  ported one.
- The site's own fitting step, which makes up the syllables a line is short
  of its metre — it does so from the letters the line has, and on one line of
  8,814 that means a different number of syllables under the notes. It is a
  separate concern, and the change reports the line rather than hiding it.
- The study page, the precenting portal's other surfaces, and the psalm
  listing.

## The open question

The hyphenation patterns. If the operator wants the upstream's boundary
quality, the classic `hyph-en-us` patterns carry a permission statement that
allows unlimited redistribution with the statement intact — but that is a
judgement for the operator, and the seam is where it would go.
