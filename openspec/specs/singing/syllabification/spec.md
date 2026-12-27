# singing/syllabification Specification

## Purpose

Covers how the psalter splits a psalm's words into the syllables that are
sung — which splitter does it, what that split may never change, how the
previous syllabification is kept, and how the two are compared.

## Requirements

### Requirement: One splitter decides how a word is sung

Where the site prints the syllables of a psalm's words, the syllables SHALL
come from one division, so that the lyrics under the notes and the lyrics in
the lyrics view are the same syllables of the same words. The division SHALL
be the stored division of the line where the line has one, and the automatic
splitter's otherwise.

#### Scenario: The lyrics under the notes and the lyrics view agree

- **WHEN** a visitor reads a psalm in the inline staff view and then reads the
  same psalm in the lyrics view with the syllable split turned on
- **THEN** the syllables shown under the notes and the syllables shown in the
  lyrics are the same syllables of the same words

#### Scenario: The split is the same wherever it is printed

- **WHEN** the sing view prints the split of a word in more than one place
- **THEN** every place prints the same syllables for that word

#### Scenario: A line with no stored division

- **WHEN** a line of a psalm has no stored division
- **THEN** the automatic splitter divides it, as it did before

#### Scenario: A tune drawn from the solfège scan

- **WHEN** a tune is drawn from its solfège scan, and the syllables under the
  notes are taken from the site's own splitter rather than from the current
  one
- **THEN** the reason is recorded: those syllables feed the melisma positions
  the precentors approved, and changing them would move a syllable onto a
  different note

### Requirement: A split never changes how many syllables a line has

Where syllables are placed under notes, the number of syllables in the line
SHALL be the number the division of the line gives, so that a syllable never
moves onto a different note without cause. The boundaries inside a word MAY
change, and MAY change the count with them, when the division of the line is
the stored one.

#### Scenario: A word is split differently, the line keeps its count

- **WHEN** the automatic splitter would divide a word into a different number
  of syllables than the line already has, and the line has no stored division
- **THEN** the word is divided into the number the line already has
- **AND** the syllable count of the line is unchanged

#### Scenario: The stored division is the count

- **WHEN** a line has a stored division
- **THEN** the number of syllables under the notes is the number of syllables
  in the stored division

#### Scenario: The notes and the syllables still pair up

- **WHEN** a psalm is sung with the inline staff
- **THEN** every syllable printed under the staff sits under the note it is
  sung on, exactly as it did before this change

#### Scenario: A line whose syllables do not add up to its metre

- **WHEN** a line's syllables do not add up to the number of notes its phrase
  has, and the site has to make up the difference
- **THEN** the site makes it up the way it always did — from the letters the
  line has
- **AND** the comparison command reports every line where the number of
  syllables under the notes is not the number the notes require

### Requirement: A word that cannot be split is left whole

Where the splitter cannot divide a word into the number of syllables wanted,
the word SHALL be printed as it is written, and the failure SHALL NOT change
the syllable count of the line it is in.

#### Scenario: An unsplittable word in a line

- **WHEN** a word in a psalm's line cannot be divided as wanted
- **THEN** the word appears whole in the lyrics
- **AND** the line keeps the syllable count the notes require

### Requirement: The previous syllabification is kept permanently

The site SHALL keep a permanent, readable record of the syllabification it
produced before the current splitter was adopted, such that the previous
split of any word in the corpus can be reproduced from that record alone,
without the previous code or the previous library.

#### Scenario: A previous split is reproduced from the record

- **WHEN** the previous split of a word in the corpus is needed
- **THEN** it is read from the permanent record
- **AND** no previous library or previous implementation is needed to produce it

#### Scenario: The record is part of the repository

- **WHEN** the repository is read
- **THEN** the record of the previous syllabification is there, with the
  splitter it was taken from named

### Requirement: The two syllabifications can be compared

A command SHALL report, for every psalm line in the corpus, how the current
split differs from the recorded previous split, and SHALL write nothing to the
database.

#### Scenario: The comparison is run

- **WHEN** the comparison command is run
- **THEN** it reports, for every psalm line, whether the split changed and
  what it changed from and to
- **AND** it reports the lines whose syllable count changed, separately
- **AND** it reports the lines whose syllable count under the notes is not the
  number the notes require

#### Scenario: The comparison does not write

- **WHEN** the comparison command is run
- **THEN** no row in the database is added, changed or removed

### Requirement: The sung syllables of a line are kept permanently

The site SHALL keep, for every metrical line of every psalm version, the
division of that line's words into their sung syllables, in a store that
survives a re-import of the lyrics and that records where each division came
from.

#### Scenario: The division is read back

- **WHEN** a psalm is read
- **THEN** the division of each of its lines is read from the store
- **AND** the stored division is the division the site sings and prints

#### Scenario: The unit is the line

- **WHEN** a division is kept
- **THEN** it is kept for the line and not for the word
- **AND** the same word may be divided differently in two lines of the same
  psalm

#### Scenario: The words of the line are kept

- **WHEN** a division is kept
- **THEN** it holds one entry for every word of the line, in the order the
  words are written
- **AND** an elided word is kept as an entry with no syllable of its own, and
  is printed as it is written

#### Scenario: A line that has no division

- **WHEN** a line has no division in the store
- **THEN** the automatic splitter divides it

### Requirement: A division is checked before it is kept

A division SHALL NOT be kept unless it can be checked against the words of
the line: the same number of words, in the same order, with the same letters,
and the punctuation of each word on the last of its syllables.

#### Scenario: A division that drops a letter is refused

- **WHEN** a proposed division of a word does not carry the word's letters
- **THEN** the division is refused
- **AND** the line keeps the automatic splitter's division

#### Scenario: A division that adds a word is refused

- **WHEN** a proposed division has more words than the line, or fewer
- **THEN** the division is refused

#### Scenario: The check is against the line in the database

- **WHEN** a division is checked
- **THEN** the words checked against are the words of the line as the
  database holds them, and not the words of the answer

### Requirement: The hand-setting is kept, and the division is measured against it

The site SHALL keep the precentors' own hand-setting of Psalm 1, and a
command SHALL measure a proposed division against it.

#### Scenario: The hand-setting is in the repository

- **WHEN** the repository is read
- **THEN** the hand-setting is there, as it was written

#### Scenario: The division is measured against the hand-setting

- **WHEN** the command is run
- **THEN** it reports, for every line of Psalm 1, whether the proposed
  division is the hand-setting's
- **AND** it reports how many of the lines come to the metre's count, beside
  how many of the hand-setting's own lines come to it

#### Scenario: The command writes nothing

- **WHEN** the command is run
- **THEN** no row in the database is added, changed or removed
