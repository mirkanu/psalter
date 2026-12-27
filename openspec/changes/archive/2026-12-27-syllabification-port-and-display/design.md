# Design

## Context

The site's words are split in one place: `syllabifyForAbc()` in
`src/lib/lyrics.ts`. It asks `nlp-syllables` for a word's syllables, with a
hand-written override table (`PSALM_SYLLABLE_OVERRIDES`, ~90 entries) for the
words the segmenter gets wrong. The output feeds two places:

- `src/lib/stanza-cycles.ts` → the `w:` lines that abcjs prints **under the
  notes** in the inline staff. Here the token count is load-bearing: one
  token is one note, and `padWLineToNoteCount` / `forceMatchMeterShape`
  reconcile a mismatch by padding or truncating.
- `src/lib/build-embedded-wline.ts` and the melisma editor, which show the
  same syllables as text.

The open-1650 splitter (`scripts/lib/metrical-syllables.mjs`, MIT) works the
other way round: it is *given* a number of syllables and works out where the
boundaries inside the word fall, and it fits a whole line to the metre's
syllable count rather than splitting each word in isolation. Its own tables
(`forcedCounts`, `markedFragmentPatterns`, `metricalPreferences`) encode
early-modern pronunciation decisions for the Psalter's vocabulary.

Licence facts, checked live on 2026-12-23:

| Thing | Licence |
|---|---|
| open-1650's code (`scripts/`, `src/`) | MIT, © 2026 Kaden Cartwright — a complete `LICENSE` file |
| open-1650's underlay and syllable-alignment data | **Intended** CC0-1.0; `RIGHTS.md` says the full legal instrument and the contributor affirmations are still to be added |
| `syllable` (npm) | MIT |
| `hypher` (npm) | BSD-3-Clause |
| `hyphenation.en-us` (npm) | **No licence statement at all** — no `license` field, no `LICENSE` file in the tarball; the patterns are the TeX `hyph-en-us` set |

Only the **code** is taken here. No upstream corpus data — text, underlays,
tune events — is copied: our text is our own, and the underlay layer is not
formally dedicated.

## Goals / Non-Goals

**Goals:**

- A splitter that treats the metre as the constraint, in the site.
- The syllable count of a line placed under notes never moves, so no syllable
  ever changes the note it is sung on.
- The syllabification in use today is preserved permanently and reversibly.
- A visitor can choose to see how each word is sung, in the views that do not
  print the syllables under the notes.

**Non-Goals:**

- Copying any upstream corpus data, including the 163 underlays.
- Porting upstream's syllable→note allocation (`setting-builder.mjs`'s
  `allocatePhraseNotes`). Our alignment stays with the de Boer slur algorithm
  and the metre-shape machinery in `src/lib/meter-syllable-shape.ts`.
- Changing the metre checks, the melisma editor's approval flow, the study
  page, or the precenting portal's other surfaces.
- Re-splitting the melisma editor's own syllables. That editor is a
  development tool, it is not part of the sing view, and the positions it
  stores are counted in tokens — which the port does not change. It keeps
  using the site's own splitter, and the spec's "the same split wherever it
  is printed" is about the sing view's surfaces.
- Deciding the *historical* pronunciation of the Psalter's words. The ported
  tables are a starting point, not an editorial ruling.

## Decisions

### D1 — Port the splitter; do not adopt the upstream data

The splitter is ported to `src/lib/syllables/metrical-syllables.ts` as
TypeScript, keeping the upstream's tables and algorithms. The MIT notice
travels with it: a header comment on the file naming the upstream project,
the copyright and the licence, plus a `docs/research/` note recording the
attribution and the licence of every dependency.

*Alternative considered:* take the upstream's per-line underlays as the
syllabification. Rejected — the layer is CC0-*intended* but not formally
dedicated, its records are marked `awaiting-verification`, and its wording is
the Free Church's received text rather than ours.

### D2 — One new dependency, and the hyphenation patterns are left out

The ported splitter uses `syllable` for a word's syllable count. It also uses
`hypher` with the `hyphenation.en-us` patterns to choose boundaries, and
falls back to a vowel-group heuristic when the patterns do not produce the
wanted number of pieces.

`hyphenation.en-us` ships **no licence statement**, so it is not added. The
port keeps the boundary code behind a seam (`hyphenate()`), which returns
`null` until a licensed pattern source is agreed; the vowel-group heuristic
is then the boundary source. `hypher` is not added either, since it exists
only to apply those patterns.

*Alternative considered:* vendor the TeX patterns with the upstream permission
statement. Deferred, not rejected — the classic `hyph-en-us` permission
allows unlimited copying and redistribution with the statement intact, but
that is a judgement for the operator, not a build decision. The seam is
where it goes if they say yes.

*Consequence:* the ported splitter's boundaries are a little less informed
than upstream's. The comparison report (D4) is what tells us whether that
matters.

**What the implementation found, and what it did about it.** With the
patterns missing, the upstream's boundary heuristic is *worse* than the
dictionary's on many words: it cut "generations" as "ge-nera-ti-ons" and
"overflowing" as "overf-lo-wing", where the dictionary has "ge-ne-ra-tions"
and "over-flo-wing". So the port's boundary sources were reordered (this
was not in the original plan; it is the finding that the comparison report
forced):

1. **This site's word list** (`project-words.ts`) — the words corrected by
   hand, in the score. Their count *and* their boundaries.
2. **The upstream's marked fragments**, plus this site's own marked fragments
   (`shepherd` → "shep herd", the worked reference in
   `docs/research/lyric-to-note-alignment.md` §8).
3. **The dictionary's own boundaries** (`nlp-syllables`), when they give the
   wanted count. The dictionary knows where an ordinary English word's
   syllables fall, and this site's word list has already corrected the words
   it gets wrong.
4. **The nearest syllables merged**, when the metre asks for fewer syllables
   than the dictionary found: "generations" asked for three becomes
   "gene-ra-tions", not a new guess.
5. **The upstream's vowel-group heuristic**, last — only when the metre asks
   for *more* syllables than the dictionary found.

With that order, the change under the notes is small and all of it is an
improvement, and the metre-fitted split keeps the dictionary's boundaries
wherever the counts agree.

### D3 — One question to ask the splitter

**Count-preserving.** For each word, the number of syllables the line already
has is taken from the current splitter, and the ported splitter is asked for
that many pieces: `splitMetricalWord(word, n)`. The boundaries inside the word
improve; the count cannot move, so the `w:` line still has one token per note
and the alignment is untouched by construction. Where the ported splitter
cannot produce that many pieces, the current split is used for that word.

This is the path **both** surfaces use: the inline staff, where the count is
pinned by the notes, and the printed lyrics, where nothing is pinned at all.

*What the implementation found.* The plan had the printed lyrics *fitted* to
the metre — the upstream splitter's headline feature, and the reason to port
it. The comparison report showed why that is the wrong answer for this
corpus: **2,219 of the 8,814 lines do not add up to their metre's count**, so
fitting a line means dividing a word that is not divided in the singing —
"thanks" became "tha-nks", "Praise" became "prai-se", and on some lines the
fit failed outright. A visitor turning the split on wants to see how the word
is sung, and the honest answer is the syllables the site actually sings.

So the printed lyrics show the count-preserving split, which is the same
syllables the inline staff prints under the notes. The upstream's fitting
(`fitMetricalLine`) stays in the ported module — it is part of the ported
upstream API — but the site does not use it, and the comparison command
reports the figure that says why.

*Alternative considered:* fit the inline `w:` lines to the metre as well.
Rejected — the inline count is pinned by the notes, and a metre-fitted count
would silently move syllables between notes.

### D7 — The renderer syllabified the line twice, and the second pass is kept for the legacy strategy only

**What the implementation found.** The `w:` line the renderer draws is
syllabified *twice*: the cycle model (`src/lib/stanza-cycles.ts`) syllabifies
the line, and the renderer syllabifies that result again. The second pass is
not idempotent — it re-splits the fragments the first pass produced, so
"in- iq- ui- ties" becomes "in- iq- u- i- ties" (five fragments for a
four-syllable word) — and it can change the number of syllables in the line.

With the ported splitter in place, that second pass was silently undoing the
port: the ported boundaries were re-split by the legacy splitter, and on one
line of the corpus the extra fragment pushed the line over the metre's count,
so a syllable moved onto a different note.

**What was done.** The second pass is now the strategy's business
(`finalizeWLineText` in `src/lib/lyrics.ts`):

- the **legacy** strategy applies it, exactly as before, so the legacy
  rendering is byte for byte what it was — the rollback is exact;
- the **ported** strategy does not, because its output is already the final
  split.

The count-preserving question (D3) is then asked of the word's own count,
which is the count the word has. That count is *fewer* than the count the
legacy's second pass produced on 167 lines — those were the fragments the
second pass invented — and it is the count the notes get after the renderer
has fitted the line to them.

**The measurement** (`npm run check:syllabification`, over all 8,814 lines):

| | figure |
|---|---|
| lines whose `w:` line changed | 112 |
| **lines whose syllable count changed** | **0** |
| lines whose letters changed | 0 |
| lines whose syllable count under the notes changed, after the metre | 0 |
| lines whose printed split changed | 55 |
| lines whose printed syllable count changed | 0 |

Not one line of the corpus draws a different number of syllables, and the
letters of every line are the same. `src/lib/syllables/count-preservation.test.ts`
asserts all three over the whole corpus.

**What the port changes, and what it keeps.** The ported splitter is asked
for the number of syllables the site draws today. Where the port knows the
word better than the site's own splitter — this site's word list, or the
marked fragments from the upstream — the port's boundaries are used; where it
does not, the site's own rendering is kept. A word whose count the site's
own second pass inflated is therefore *not* re-split by a dictionary: the
word list is never overruled, so "righteousness" is drawn as the site draws
it today, not as a dictionary would have it.

*Alternative considered:* make the legacy strategy's second pass part of the
record and the strategy switch alone. Rejected — the second pass is what the
site renders today, and the rollback has to reproduce it exactly.

### D8 — The printed lyrics keep the words, and the elided ones too

The printed split is computed word by word, so that a word is never joined
to its neighbour by a hyphen and no word is lost. An elided word — "th'"
before a vowel-initial word, "'s" after one — has no syllable of its own in
the singing; it is printed as it is written ("th'"), because the words of a
line never change.

*Alternative considered:* drop the elided word, as the `w:` line does (it has
no note of its own). Rejected — the printed lyrics are for reading, and a
word that vanishes when a visitor turns the split on is a bug.

### D4 — The strategy switch, the permanent record, and the comparison

Three pieces, so that the change is measurable and reversible:

1. **A switch.** `src/lib/lyrics.ts` keeps `syllabifyForAbc()` as the
   caller's entry point and chooses between the current splitter and the
   ported one from a single named constant. The current implementation moves
   to `src/lib/syllables/legacy.ts` and is not deleted.
2. **A permanent record.** Before the switch flips, a script writes every
   distinct word in the corpus and the split the current splitter gives it
   into `data/syllabification/legacy-word-splits.json`, which is committed.
   The record is the complete legacy syllabification, because the current
   splitter's output is a pure function of the word: reproducing any line's
   legacy split needs the file and nothing else — not `nlp-syllables`, not
   the old code.
3. **A comparison.** `npm run check:syllabification` prints, for every psalm
   line in the corpus, the old and the new split, and reports separately the
   lines whose *count* changed — before the metre has its say, and after it
   (the count that decides which syllable sits under which note). It writes
   nothing.

*Alternative considered:* a per-line dump of every line's legacy split. It is
derived data — the word map reproduces it exactly — and it would be roughly
1.5 MB of JSON in the repository for no extra information.

### D5 — The control is a row in the settings menu, off by default

The sing view's bottom-right settings menu (`GearPopover`) gains a
**Syllables** row, in the same radio-group style as the existing Score row:
`Off | On`. It is remembered in `localStorage` under `psalter-lyrics-syllables`,
defaulting to off, and is read by `SingingView` — which already owns the
view-mode preferences — and passed down to `StanzaList`, which prints the
split when it is asked to.

The row is **not offered in the inline views** — the inline staff and the
inline solfège — because the inline staff already prints the syllables under
the notes and there is nothing for the control to do there. This follows the
existing precedent: the Score row is hidden when it does not apply. The
choice is remembered across views, but the inline views are not affected by
it: the control's effect does not reach them.

The printed form is `shep-herd` — a hyphen with no space. The `w:` line keeps
abcjs's `shep- herd` convention, which is a token separator, not typography.
The printed syllables are the ones the site sings: the same syllables the
inline staff prints under the notes (D3).

*Alternative considered:* always showing the row and marking it
inapplicable. Rejected — a control that does nothing is a worse answer than
no control, and the repo already has the "hide the row" pattern.

### D6 — The ported splitter never throws at the site

`splitMetricalWord` throws when it cannot divide a word into the number of
syllables wanted. The site catches that and keeps the current split for that
word, so a word that cannot be divided is printed whole and the count of the
line does not move. The ported module's fitting (`fitMetricalLine`) throws
too, and the site does not use it (D3).

## Risks / Trade-offs

- **The ported boundaries are worse in places.** → The comparison report is
  run before the switch flips, and the operator sees the lines that changed.
  The switch and the permanent record make a revert one edit.
- **A count moved in the inline path.** → Count-preservation (D3) makes it
  structurally impossible, and the measurement over the whole corpus confirms
  it: one line of 8,814, and that line is off its metre (D7). The comparison
  report lists any count change separately, and the psalm 23 / Crimond worked
  mapping in `docs/research/lyric-to-note-alignment.md` §8 is the reference to
  check against.
- **The splitter reaches the browser bundle.** The sing view is a client
  component and the split is computed there. → The ported module is small and
  depends on one MIT package; its size is measured as part of the change, and
  it is loaded through the same dynamic-import seam the notation renderer
  uses if it proves material.
- **The printed split and the sung split can differ.** → They are the same
  splitting behaviour, asked of the same words; where the notes merge two
  syllables into one note, the printed split keeps them apart, because the
  words are printed as they are written (D8).
- **The upstream's tables encode early-modern pronunciation decisions that
  are not ours.** → They are a starting point, not a ruling; the override
  table stays, and any word the operator disagrees with is corrected in our
  own table rather than by editing the port.

## Migration Plan

No schema change and no data migration. The order that matters:

1. Take the permanent record (the word map) on the current code, and commit
   it.
2. Port the splitter, with the switch still on the current behaviour.
3. Run the comparison, read it, and put the ported splitter behind the
   switch for the display path.
4. Turn the ported splitter on for the inline path, after the comparison
   shows the count under the notes has not moved (D7).

**Rollback:** set the switch back to `legacy`; nothing else changes — the
legacy strategy keeps the renderer's second pass, so the legacy rendering is
byte for byte what it was. The permanent record stays in the repository
either way.

**Deployment:** the ordinary gate — merge to `master` through a pull request,
deploy to the preview, the operator tests it in a browser, and only then
production.

## Open Questions

- Whether to vendor the TeX hyphenation patterns later (D2). It can be
  answered after the comparison report is read; it changes no requirement
  and no task ordering.
- Whether the split should also be offered on the psalm page's study view.
  The sing view is what was asked for; the study view can follow.
