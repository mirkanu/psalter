# Outcome

What the change did, what it was measured against, what it cost, and what was
left out.

The figures below come from
[`data/syllabification/corpus-report.md`](../../../data/syllabification/corpus-report.md),
which `scripts/syllabification-report.ts` writes over the whole corpus — 184
psalm versions, 8,814 metrical lines — and which writes nothing to the
database.

## What the change did

The syllables the site sings are no longer an algorithm's guess. They are the
**model's** division of every metrical line, kept permanently in the
`psalm_line_syllables` table and used by the site in place of the automatic
splitter.

The unit is the **line**, not the word, and that is the load-bearing decision.
The metre counts a line, so the same word is sung differently in two lines of
the same psalm: "assembly" is two syllables in a line that must have eight
and three in a line that must have six. A word-level table cannot know the
count of the line a word happens to stand in, so it cannot be right in both
places at once — which is why the change did not build one.

## What it was measured against

| | lines that come to their metre's count |
|---|---|
| v1 — the legacy splitter | 6,556 of 8,814 (74.4%) |
| v2 — the metrical splitter ported from open-1650 | 6,572 of 8,814 (74.6%) |
| **this division** | **7,674 of 8,042 (95.4%)** |

And against the operator's own hand-setting of Psalm 1
(`data/syllabification/hand-setting-psalm-1.txt`): **23 of the 24 lines are
reproduced exactly**. The one that is not is line 19 — the hand-setting counts
the elided "th'" as a syllable, and the site's own word list says it is
elided and takes no note of its own. With "th'" elided, the line still comes
to its count, but "assembly" has to be three.

## How the divisions were made

`scripts/llm-syllabify.ts` asks a model for each line's division, with the
hand-setting as the style to match and the metre's syllable count as the
constraint, and **keeps only what it can check**: the same number of words, in
the same order, with the same letters, and the punctuation of each word on the
last of its syllables. An answer that fails is refused, and the line falls
back to the automatic splitter — 772 of the 8,814 lines did.

A line whose syllables came out one syllable away from its metre's count is
asked for again with the model thinking, and the repair is kept only when it
changed **one** word — the way a singer changes a line.

## What it cost

**$4.42** in provider charges: 1,459 calls, 1.71M input tokens (1.37M of them
cached), 3.56M output tokens. The estimate given before the run was $1.68,
and it was wrong by a factor of two and a half: the repair pass, which asks
again for the 793 lines that came out one syllable off their metre, burned
3.24M output tokens thinking its way to answers, and about a third of those
calls exhausted the model's token budget mid-reasoning and had to be retried
line by line. The generator now takes `--budget <dollars>` and stops at the
ceiling, so a run cannot do this again by accident.

## The record

`data/syllabification/model-line-divisions.json` holds every division, one
line of JSON per record. The divisions were made by a model, and the model is
not part of the record — this is the record, the same argument as the
permanent backup of the previous syllabification.

## What was left out

- **The 772 refused lines.** The model answered them in a way that failed the
  check. A second sample of the model usually answers a line the first sample
  got wrong, and the retry is a few tens of cents. Not done — it is the
  operator's decision.
- **The 264 words the model divided more than one way** (of 3,683). Some of
  that is the metre — "never" is one syllable in a line of six and two in a
  line of eight — and some is the model wobbling between two ways of dividing
  a word ("sanctuary" as `san-ctu-ar-y`, `sanc-tu-ary` or `san-c-tu-ar-y`). A
  pass that takes the dominant division for each word and keeps it where the
  line's count allows would make the printed lyrics consistent. Not done.
- **The production deploy.** The change is approved and archived, and it is
  **not in production**: the divisions are in the local database, and the
  preview at `psalter-beta.gsdlabs.dev` serves them. The operator's word for
  production has not been given.
- **The solfège scan path's syllables** (`src/lib/abc-melisma.ts`), as in the
  port before it: those syllables feed the melisma positions the precentors
  approved, and changing them would move a syllable onto a different note.
- **The site's own word list** is kept, and its rule about the elided "th'"
  is enforced over the model's answer, because the elision is a fact about the
  singing rather than a matter of opinion.

## Where the record goes next

The operator's next proposal: the divisions as a **public repository of their
own**, so that the record is not ours alone, and so that it can be corrected
by hand and by others. The reasoning is in issue #311 and in the proposal
that came out of it.
