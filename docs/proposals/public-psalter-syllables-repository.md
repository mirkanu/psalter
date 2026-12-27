# Proposal — a public repository for the Psalter's sung syllables

*Written 2026-12-27, at the operator's request, after the corpus was divided
and approved.*

> **Status: built and published, 2026-12-27.** The repository is
> **[mirkanu/scottish-psalter-syllables](https://github.com/mirkanu/scottish-psalter-syllables)**,
> public, tagged `v1.0.0`, with its CI green. The operator's four decisions
> are recorded in [What was built](#what-was-built) at the end, and the one
> thing that changed the plan — the **format** — is recorded there too.
>
> What is *not* done: the site does not yet consume a tagged release (it
> reads its own table), the text has not been compared with an edition of the
> 1650 Psalter, and the divisions have not been reviewed by a person.

## What the repository is

A public, standalone repository holding **the sung syllables of the Scottish
Psalter**: every metrical line of the Psalter, its words, and the division of
those words into the syllables that are actually sung — with the metre's
count as the constraint, the precentors' own hand-setting as the worked
example, and a validator that refuses any edit which drops a letter, changes
a word, or breaks the count.

It is a **data repository with a little tooling**, not a website, and it is
not tied to this site: anything that draws a Scottish Psalter can use it.

## Why it deserves its own repository

**The record is better than what it was borrowed from.** The site drew its
words with the metrical splitter from
[Dieuwe de Boer's open-1650](https://github.com/kadencartwright/open-1650)
(MIT), which fits a line to a syllable count but decides the boundaries
itself. On this corpus it brings **6,572 of 8,814 lines (74.6%)** to their
metre's count. The division here brings **7,674 of 8,042 (95.4%)**, and it
reproduces the precentors' own hand-setting of Psalm 1 on **23 of its 24
lines**. A reader who wants to know how the Scottish Psalter is sung should
not have to take an algorithm's word for it.

**The unit is the line, and that is the part worth sharing.** The metre
counts a line, so the same word is sung differently in two lines of the same
psalm — "assembly" is two syllables in a line that must have eight and three
in a line that must have six. Every published syllable list is a list of
words, and a list of words cannot be right in both places at once. A public
artefact keyed by the **line** is, as far as I know, not in the public domain
at all — and that is the part a contributor can actually improve.

**It is meant to be corrected.** The division of a line is a piece of musical
judgement, not a computation. Somebody who sings these psalms knows things
about them that no model and no dictionary holds. A repository where a
correction is a one-line diff, with the reason and a link to a score or a
recording, is the right shape for that.

**The site can be a consumer of it, not its owner.** If the public repository
is the upstream, a correction made there reaches this site at the next import,
and this site's own table becomes a cache of it rather than the only copy.

## What is in it

```
psalter-syllables/
  README.md                     what it is, how to read it, what the numbers are
  LICENSE                       CC0-1.0 — see "The licence" below
  CONTRIBUTING.md               how to correct a line, and what a correction must pass
  psalms/
    psalm-001.txt               the psalm, with the divisions marked  ← the source of truth
    psalm-001-v2.txt            a second versification, where there is one
    …
  reference/
    hand-setting-psalm-1.txt    the precentors' own setting of Psalm 1
    rules.md                    the rules the tradition shows, as the model was taught them
    report.md                   the measurement over the whole corpus
    comparison.md               v1 / v2 / this division, side by side, for Psalms 1 and 2
  tools/
    check.mjs                   the validator: what every contribution must pass
    build-json.mjs              the text files → the machine-readable form
  .github/
    workflows/validate.yml      the validator on every pull request
    ISSUE_TEMPLATE/correction.yml
```

## The format — one source of truth, in the shape a person reads

**The text file is the source of truth.** Not the JSON: the JSON is built
from it. A correction is a change to a line of text, and the diff a reviewer
reads is the psalm as it is sung.

`psalms/psalm-001.txt`:

```
# Psalm 1 — Common Meter — first version
# The words are the Psalter's own. The hyphens are the sung syllables.
# A verse number belongs to the line it stands at the head of.

1That man hath per-fect bless-ed-ness,
who wal-keth not a-stray
In coun-sel of un-god-ly men,
nor stands in si-nners' way,

Nor si-tteth in the scor-ner's chair:
But pla-ceth his de-light
U-pon God's law, and me-di-tates
on his law day and night.
```

Every word is written as it is written, with a hyphen between its syllables.
A word that is not sung — the elided "th'" — is written as it is written and
takes no syllable of its own; `reference/rules.md` says which words those
are, and the validator applies that rule.

**Why not JSON as the source of truth.** The JSON is a better machine format
and a worse human one: a contributor who finds "assembly" divided wrongly has
to find the right array inside a JSON object and change one string. In the
text file they change `as-sem-bly` to `as-sembly` and stop.

**Why the metre's count is not written into the file.** The count is a
property of the meter's shape and the line's place in its stanza, and it is
derivable — and for 140-odd lines of the corpus it is not what the words make.
It is the constraint the divisions were made under, not a fact about the
words, and writing it into the file would freeze a corpus artefact as if it
were the truth.

## What a correction must pass

`tools/check.mjs` reads the text files and refuses:

1. **A letter that is not there.** The letters of a word's syllables, joined,
   must be the letters of the word — nothing added, dropped or respelled.
2. **A word that has moved.** Every word of the line has exactly one entry,
   and the entries are the line's words in order. The words of a line never
   change; only the boundaries inside a word do.
3. **A line that stopped fitting its metre.** A changed line that came to its
   metre's count and no longer does is refused. The validator knows the
   previous state from the base commit, so this is a per-line before-and-after
   check rather than a global one.

And it **reports**, without failing:

- every line whose syllables do not come to its metre's count, and by how
  much — the report says which are one syllable out (a line that could have
  been divided another way) and which are two or more out (a line that does
  not make a metrical line at all).
- every word divided more than one way across the corpus.

That last one is the shape of the remaining inconsistency in this corpus: 264
of 3,683 words, some of it the metre ("never" is one syllable in a line of
six and two in a line of eight) and some of it the model wobbling ("sanctuary"
as `san-ctu-ar-y`, `sanc-tu-ary` or `san-c-tu-ar-y`).

## The licence — and the question about the text

This is the part to settle before anything is published, and it is not a
technical question.

**The divisions are ours.** The syllabification of these words is this
project's own work, and it is what the repository is really about. It should
go out under a licence that maximises reuse and contribution: **CC0-1.0**.

**The text is a separate question, and it is not ours to decide alone.** The
words are the 1650 Scottish Psalter — the received text — as the congregation's
psalter has it: the Psalter's own metre paragraphs and its own verse numbers,
with modern punctuation. The 1650 work is out of copyright, and a plain
modern transcription of a public-domain text carries no copyright in the
original expression. But the transcription is the congregation's, and it came
out of the congregation's Airtable base; if the congregation's copy differs
anywhere from the received text — a modernised reading, a re-punctuated
verse, a different versification — then those differences are theirs.

So there are three ways to publish, and the operator has to pick one:

- **(a) Publish the text, licensed CC0.** The strongest artefact: a reader
  gets the psalm and the syllables together, and can check a line against a
  score. Needs the congregation's agreement that its transcription is the
  received text and that the transcription may be published under CC0.
- **(b) Publish the text as the received text, naming its source, and
  licence only the divisions.** Also strong, and it puts the ownership
  question where it belongs: the divisions are CC0, the text is the 1650
  Psalter's. Needs the same check that the transcription is the received
  text, and a citation for the edition the wording is taken from.
- **(c) Publish the divisions alone, keyed to the psalm and the line.**
  The safest, and the least useful to a reader — the artefact becomes a table
  of divisions with no text to put them in.

**My recommendation: (b), with (a) as the alternative if the congregation
prefers to own and license its own transcription.** Either way, one check has
to happen first: compare our text against a public-domain edition of the 1650
Psalter and confirm that the wording is the received text and that the only
differences are punctuation. That comparison is a task, not an assumption,
and it should be done before the repository is made public.

**What the tools and the prose are under.** CC0 as well, or MIT for the
tools; this is a matter of taste, and CC0 throughout is the simplest.

## How this site would consume it

The site's own table, `psalm_line_syllables`, stays — it is what the site
reads, and reading it is a single indexed lookup. But it becomes a **cache
of the public repository** rather than the only copy:

1. The public repository releases a tagged version with the machine-readable
   form (`tools/build-json.mjs`).
2. The site fetches a tag and imports it. The import path already exists —
   `scripts/llm-syllabify.ts --import` checks every line against the words of
   the line in the database and refuses what does not match — so this is a
   fetch in front of it, and a key that means something outside this site:
   the Psalter's own psalm number, its versification, and the line.
3. The site's generator stays, for the lines the public repository does not
   cover yet and for the ones the model gets wrong.

That is the loop the operator asked for: a correction made in the public
repository reaches this site at the next import, and the site's own table is
a copy of a shared record rather than a private one.

## What the repository does not contain

The site's code, its tunes, its score-sheet images, its database, and anything
else that belongs to the congregation. The repository is the words and how
they are sung — and the tools that check them.

## The work, in order

| | step | what it needs |
|---|---|---|
| 1 | **Check the text against a public-domain edition of the 1650 Psalter** | a copy of the edition; the operator's eye on the differences |
| 2 | **Extract the corpus into the text files** — the text with the divisions marked, per psalm and versification | the divisions (they exist) and a script |
| 3 | **Write the validator** — letters, words, the count before and after, and the reports | step 2 |
| 4 | **Write the prose** — README, CONTRIBUTING, the rules, the reference files | the operator's voice on the rules |
| 5 | **Create the repository, publish it, tag v1.0.0** | the licence decision from above |
| 6 | **Add the import path in the site** — fetch a tag, import it | step 5 |
| 7 | **The generator, portable** — the model can be asked for the lines nobody has corrected, without this site's database | step 2; the model call costs money, so it is gated as before |

Steps 2 and 3 are mechanical and could be done in an hour. Step 1 is the one
that needs judgement. Step 4 needs the operator's voice. Steps 5–7 are
small once the earlier ones are done.

## The decisions for the operator

1. **The licence of the text** — (a), (b) or (c) above. The whole of it turns
   on whether the congregation's transcription is the received text and may be
   published.
2. **The name and the home** — `mirkanu/psalter-syllables` or
   `mirkanu/scottish-psalter-syllables` to start, under the operator's own
   account; moving it to an organisation later keeps the redirects and the
   stars.
3. **Whether the model and its prompt go in** — the rules, the hand-setting
   and the way the divisions were made are worth publishing, and the prompt
   that made them is part of the record. It is also the part that would let
   anyone reproduce the corpus.
4. **The corpus's remaining rough edges** — the 772 lines the model could not
   answer, and the 264 words it divided more than one way. Both are cheap to
   fix now and are better fixed in a public repository than in this site's
   database.

---

## What was built

The four decisions, and what followed from them.

| the question | the answer |
|---|---|
| the name and the home | **`mirkanu/scottish-psalter-syllables`**, public, under the operator's own account, tagged `v1.0.0` |
| the licence | **CC0-1.0 throughout** — the most permissive licence there is, for the words, the divisions, the prompts, the tools and the prose |
| the model and its prompt | **in**, verbatim: the first-pass prompt, the repair pass, the rules, the hand-setting, and the whole method in `reference/provenance.md` |
| the rough edges | **left**, and written down: 940 lines without a division and 267 words divided more than one way are the first two issues in the new repository's tracker |
| the README | carries the background, the reference to [open-1650](https://github.com/kadencartwright/open-1650) and what is better here, and says plainly that **human review is still needed** |

### The format changed, and this is the one thing that did

The proposal above described a single set of psalm files — the words with the
divisions marked — as the source of truth, with the JSON built from them. The
operator's answer was **three layers**, and the JSON sits in the middle:

```
psalms/psalm-NNN.txt   the words, one plain-text file per psalm
syllables.json         the divisions, naming the file each belongs to
divided/psalm-NNN.txt  the words with the divisions applied
```

The words are the source of truth for the words; the JSON is the source of
truth for the divisions; `divided/` is derived from the two and is rebuilt by
`tools/build.mjs`, which CI checks is in step. Nothing is stored that cannot
be checked against something else, and a correction is a change to the JSON
that the check proves is sound.

### What the site does with it

Nothing yet. The site still reads its own `psalm_line_syllables` table, which
holds the same divisions. The loop the proposal described — the public
repository as the upstream, the site's table as a cache of it — is **step 6
above, and it has not been done**. It is a small piece of work: fetch a tag,
import it, and the existing check in `scripts/llm-syllabify.ts --import`
already refuses anything that does not match the site's own words.

### The exporter

`scripts/export-public-syllables.ts` in this repository builds the three
layers from the site's corpus and its `psalm_line_syllables` table. It writes
nothing to the database, and without `--force` it will not overwrite a file
that is already there — the published files are edited by hand from now on,
and a regeneration must not quietly discard those edits.
