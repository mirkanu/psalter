# singing/syllabified-lyrics Specification

## Purpose

Covers the control in the sing view's settings menu that prints the syllable
split in the lyrics, where it applies, what it does to the words, and the
layout it must leave alone.

## Requirements

### Requirement: The sing view's settings menu offers the syllable split

The sing view's bottom-right settings menu SHALL offer a control that turns
the syllable split on in the lyrics. The choice SHALL be remembered on the
device, and SHALL be off until the visitor turns it on.

#### Scenario: The control is in the settings menu

- **WHEN** a visitor opens the settings menu in the sing view
- **THEN** the menu offers the syllable split for the lyrics
- **AND** the menu says which way it is set

#### Scenario: The choice is remembered

- **WHEN** a visitor turns the syllable split on and then opens another psalm
- **THEN** the lyrics of that psalm are split as well

#### Scenario: Nothing changes until it is asked for

- **WHEN** a visitor who has never touched the control opens the sing view
- **THEN** the lyrics are printed as they are today, without the split

### Requirement: The split is printed in every sing view except the inline ones

The Lyrics view, the Legacy view and the split-leaf views SHALL print the
lyrics with the syllable split when the control is on. The inline views — the
inline staff and the inline solfège — SHALL be unaffected, because the inline
staff already prints the syllables under the notes, and the control SHALL NOT
be offered there.

#### Scenario: The Lyrics view

- **WHEN** a visitor turns the split on and opens the Lyrics view
- **THEN** the words of each line are printed with their syllables separated

#### Scenario: The Legacy view

- **WHEN** a visitor turns the split on and opens the Legacy view
- **THEN** the words of each line are printed with their syllables separated

#### Scenario: The split-leaf views

- **WHEN** a visitor turns the split on and opens a split-leaf view
- **THEN** the lyrics below the score are printed with their syllables
  separated

#### Scenario: The inline staff view

- **WHEN** a visitor is in the inline staff view
- **THEN** the settings menu does not offer the syllable split
- **AND** the lyrics under the notes are unchanged
- **AND** the lyrics printed with the scanned original are unchanged

#### Scenario: The printed split is the one that is sung

- **WHEN** a visitor compares the split in the lyrics with the syllables
  under the notes in the inline staff
- **THEN** they are the same syllables of the same words
- **AND** where the notes merge two syllables into one note, the printed split
  keeps them apart, because the words are printed as they are written

#### Scenario: A line whose syllables were set by hand

- **WHEN** a line's syllables were set by hand by the precentors
- **THEN** the printed split is the hand-setting, as it was written

### Requirement: The words themselves are unchanged

Turning the split on SHALL only add the boundaries inside a word. No word
SHALL be dropped, added or respelled, and the verse numbers and the metre's
indentation SHALL be unchanged.

#### Scenario: The same words are shown

- **WHEN** a visitor compares the lyrics with the split on and with it off
- **THEN** the same words are shown, in the same order, with the same verse
  numbers
- **AND** every word is spelled as the site spells it under the notes, even
  where the site's own word list respells it

#### Scenario: An elided word is still printed

- **WHEN** a line has a word with no syllable of its own in the singing, such
  as "th'" before a vowel-initial word
- **THEN** the word is printed as it is written
- **AND** no word of the line is lost

#### Scenario: The metre's shape is unchanged

- **WHEN** a visitor turns the split on in a common-metre psalm
- **THEN** the indented lines are the same lines that were indented before

### Requirement: The split does not disturb the layout

With the split on and with it off, the lyrics block SHALL be centred the same
way in its parent, at phone, tablet and desktop widths, in every view mode.

#### Scenario: The centring invariant holds with the split on

- **WHEN** the sing view is measured at 390, 768 and 1440 pixels with the
  split on
- **THEN** the lyrics block is centred in its parent in every view mode
- **AND** the same holds with the split off
