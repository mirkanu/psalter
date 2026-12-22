# Spec Delta

## Purpose

Covers how a psalm's stanzas are labelled by the Bible verses they carry, how a
selection of stanzas is expressed and carried in the URL, what the sing view shows
for a selection, and the label in the top bar that names the current selection.

## MODIFIED Requirements

### Requirement: A stanza is named by the Bible verses it carries

The system SHALL derive a label for every stanza of a psalm version from the
Bible-verse references in that version's lyrics, and SHALL label a stanza by the
range of verses it carries.

The label SHALL be derived, and never read from or written to the database.

The label SHALL have two forms: the prefixed form, which names a verse in a
sentence, and the bare verse range. The prefixed form SHALL be used where a
verse is named in a sentence, and the bare range SHALL be used where the
surrounding text already says what is being named.

#### Scenario: A verse runs across two stanzas

- **WHEN** the first stanza of a psalm carries the start of verse 1 and the second stanza carries the rest of verse 1 followed by verse 2
- **THEN** the first stanza is labelled `v. 1a`
- **AND** the second stanza is labelled `vv. 1b-2`

#### Scenario: A stanza carries one whole verse

- **WHEN** a stanza begins a verse and the whole of that verse falls within the stanza
- **THEN** the stanza is labelled with that verse's number alone

#### Scenario: A stanza carries several verses

- **WHEN** a stanza carries the whole of verse 1 and the whole of verse 2
- **THEN** the stanza is labelled with the range `1-2`

#### Scenario: The label is derived, not stored

- **WHEN** the labels for a psalm version are requested
- **THEN** they are derived from that version's lyrics
- **AND** no stored label is read, and no label is written to the database

#### Scenario: The label's two forms

- **WHEN** a stanza's label is read
- **THEN** its prefixed form carries the `v.` or `vv.` prefix
- **AND** its bare verse range carries the same range without the prefix
