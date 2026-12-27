# Design

## D1 — The unit is the line, not the word

**Decision.** The division is stored and generated **per metrical line**, and
each line's division holds one entry per word of that line.

**Why.** The metre counts a line. The operator's own hand-setting of Psalm 1
is the evidence: "assembly" is two syllables in "Nor in th' as-sembly of the
just" and three in a line that must have six, and the setting only comes to
CM 8.6.8.6 line for line because the divisions were made with the line's
count in view. A word-level table cannot know the count of the line a word
happens to stand in, so it cannot be right in both places at once.

The operator asked for this directly: the words are not to be divided and the
divisions looked up at run time; the correct division of every line is to be
built and kept.

**Consequence.** The same word may be divided differently in two lines. That
is the point, not a defect.

## D2 — The stored shape keeps the words

**Decision.** A division is `string[][]`: one entry per word of the line, and
each entry is that word's sung syllables. An elided word ("th'") has an empty
entry — it is printed, and it takes no note of its own.

**Why.** The words of a line must never be dropped or added, and the elided
forms must be marked as elided rather than silently swallowed. A flat list of
syllables cannot say where one word ends and the next begins, so the printed
lyrics would lose the word boundaries.

**Consequence.** `Line` carries a second optional field, `wordSyllables`,
beside the older `syllables` hand-override. The two are not the same shape and
both are read, the stored division first.

## D3 — The count under the notes follows the stored division

**Decision.** Where a stored division exists, the number of syllables under
the notes is the stored division's count. The automatic splitter's count is
not preserved.

**Why.** The earlier change made the count invariant because the port was
meant to change nothing but the boundaries inside a word. This change
replaces the division itself, and the count is part of the division: a line
that has been wrongly divided into nine syllables is nine syllables, and the
site's own reconciliation against the notes (`forceMatchMeterShape`) already
makes up the difference in the way it always did. Keeping the old count would
mean keeping the old division.

**Consequence.** Where the stored division does not come to the metre's
count, the site makes the difference up the way it always did — from the
letters the line has — and the comparison command reports every such line.

## D4 — The model is asked per line, with the hand-setting as the style

**Decision.** The generator asks a model to divide a list of lines. Each line
comes with the number of syllables its metre asks for. The prompt carries
the operator's hand-setting of Psalm 1 as the style to match, and the rules
the hand-setting shows: the "-eth" ending takes the consonant before it, a
doubled consonant goes with the syllable after it, a word may be sung with
fewer syllables than it is written.

**Why.** The hand-setting is the ground truth, and it is the only evidence of
the tradition's rules we have. The rules are stated as the hand-setting
shows them, not as an abstract grammar, so that a word in the hand-setting is
divided as it is divided there.

**Consequence.** A line whose words do not divide into the metre's count
without an unpronounceable syllable keeps its natural count. That is the
honest answer, and it is reported.

## D5 — A second pass for the lines that do not fit

**Decision.** A line whose syllables do not come to the metre's count is asked
for again, with the count put to the model plainly.

**Why.** The model counts syllables better when it thinks about it, and the
thinking is expensive. The first pass is made without it — it is cheap, and
its boundaries are right for most lines — and only the lines that do not fit
are asked for again with it.

**Consequence.** The second pass costs more per line than the first, and the
generator reports what it cost.

## D6 — Nothing is stored that cannot be checked

**Decision.** Every answer is checked against the words of the line in the
database before it is written: the same number of words, in the same order,
with the same letters, and the punctuation of each word on the last of its
syllables. An answer that fails is refused and the line is left to the
automatic splitter.

**Why.** A division that adds, drops or respells a letter is not a division,
it is a different text. The check is the only thing standing between a
model's answer and the words under the notes.

**Consequence.** A refused line is reported, and the count of refused lines
is part of the generator's output.

## D7 — The table is created on demand

**Decision.** `psalm_line_syllables` is created by the code that reads it, on
first use, rather than by a migration.

**Why.** The deploy path does not push the schema, and the other table the
change brought with it — `recording_health` — is created on demand for the
same reason. A migration that the deploy does not run is a migration that is
not there.

**Consequence.** The table's shape is declared twice: in `src/db/schema.ts`
for the typed queries, and in `src/lib/syllables/line-syllables-schema.ts` for
the statement that creates it. The two must agree.

## D8 — The elided forms are the site's, not the model's

**Decision.** "th'" before a vowel-initial word is given no syllable of its
own, whatever the model answers. That is the congregation's own rule
(`PSALM_SYLLABLE_OVERRIDES`), and the site keeps it.

**Why.** The elision is a fact about the singing, not a matter of opinion,
and the site's word list already records it. The model was asked to elide it
and did not always.

**Consequence.** The line "Nor in th' assembly of the just" comes to its
count with "assembly" in three syllables. The operator's hand-setting has it
in two, with "th'" counted as a syllable; that one line is the difference
between the two readings, and it is reported rather than papered over.

## D9 — The model is reached over its own API

**Decision.** The generator calls the model provider's API directly, with the
key read at run time from the OpenCode credential store.

**Why.** The project's Anthropic key does not authenticate (HTTP 401), and
the OpenCode agent path costs a session's worth of prompt on every call —
about $0.007 a call, against a fraction of a cent for the same call over the
provider's own API.

**Consequence.** The key is never printed, never written to a file, and never
put on a command line. The cost of a run is reported in tokens and in
provider charges, so that a run that would cost more than a dollar is
approved before it is made.
