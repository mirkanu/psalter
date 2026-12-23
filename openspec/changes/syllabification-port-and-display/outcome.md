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
| lines whose `w:` line changed | 279 |
| lines whose syllable count changed, before the metre | 167 |
| **lines whose syllable count changed, after the metre** | **1** |
| lines whose letters changed | 0 |

The 167 lines are the ones where the site's own second syllabification pass
had invented a fragment: "in- iq- u- i- ties" for a four-syllable word. The
ported splitter drops the invented fragment — "in- iq- ui- ties" — and the
letters of the line are the same either way.

The count that matters is the one **after** the metre has had its say, because
that is the count that decides which syllable sits under which note. It moves
on **one** line of 8,814: "and of iniquity", whose syllables do not add up to
its metre. The site has to make up the difference, and what it makes up
depends on the boundaries inside the words.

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

No word is dropped, added or respelled: only the boundaries inside a word
move. An elided word — "th'" — is printed as it is written, because it has no
syllable of its own in the singing and the words of a line never change.

**The printed split is not fitted to the metre.** The plan had it fitted —
the upstream splitter's headline feature, and the reason to port it — but
**2,081 of the 8,814 lines do not add up to their metre's count**, so fitting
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
- The melisma editor's own syllables. It is a development tool, it is not
  part of the sing view, and the positions it stores are counted in tokens,
  which the port does not change.
- The study page, the precenting portal's other surfaces, and the psalm
  listing.

## The open question

The hyphenation patterns. If the operator wants the upstream's boundary
quality, the classic `hyph-en-us` patterns carry a permission statement that
allows unlimited redistribution with the statement intact — but that is a
judgement for the operator, and the seam is where it would go.
