# psalms/stanza-selection Specification

## Purpose

Covers how a psalm's stanzas are labelled by the Bible verses they carry, how a
selection of stanzas is expressed and carried in the URL, what the sing view shows
for a selection, and the label in the top bar that names the current selection.

## Requirements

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

### Requirement: A verse that runs past a stanza is split into lettered parts

A Bible verse that runs past the end of a stanza continues into the next stanza.
The system SHALL distinguish the parts of such a verse by letter, counting from
`a`, so that each stanza names the part of a verse it carries.

A stanza that carries the whole of a single verse SHALL be labelled with that
verse's number alone. A stanza that carries more than one verse SHALL be
labelled with the range it carries, from its first verse to its last.

#### Scenario: A verse spans three stanzas

- **WHEN** a verse runs across three stanzas
- **THEN** the first of them names the verse's part `a`, the second `b` and the third `c`

#### Scenario: A stanza carries one whole verse

- **WHEN** a stanza begins a verse and the whole of that verse falls within the stanza
- **THEN** the stanza is labelled with that verse's number alone
- **AND** no letter is added to it

#### Scenario: A stanza carries several verses

- **WHEN** a stanza carries the whole of verse 1 and the whole of verse 2
- **THEN** the stanza is labelled with the range `1-2`

### Requirement: A selection is a set of stanza indices within one psalm version

The system SHALL express a selection of stanzas as a set of indices into one
psalm version's stanzas, counted from 1. The index SHALL refer to the version's
own stanzas, so the same index means different stanzas in different psalm
versions.

A selection SHALL NOT be stored against a psalm. It SHALL be carried in the URL
of the psalm page that shows it, so that a selection is shareable, survives a
reload, and belongs to the visit rather than to the psalm.

The URL MAY also carry the selection as a **verse range**, which the system
resolves to the stanzas it covers. The verse range is an input to the
selection, not a second kind of selection: what is in force is still a set of
stanza indices.

When both are present, the explicit stanza indices SHALL win, and choosing a
selection in the selector SHALL replace the range rather than sit beside it.

#### Scenario: A selection is carried in the URL

- **WHEN** a visitor selects stanzas 2 and 5 of a psalm version
- **THEN** the psalm page's URL carries those two indices
- **AND** reloading that URL shows the same selection

#### Scenario: The indices are the version's own

- **WHEN** two psalm versions have different numbers of stanzas
- **THEN** index 2 refers to the second stanza of whichever version is being shown

#### Scenario: Nothing is stored against the psalm

- **WHEN** a selection is made
- **THEN** no row recording the selection for that psalm is written

#### Scenario: A selection carried as a verse range

- **WHEN** a psalm page's URL carries a verse range
- **THEN** the verses that range covers are in force
- **AND** the label names them

#### Scenario: Both forms are present

- **WHEN** a psalm page's URL carries a verse range and a set of stanza indices
- **THEN** the stanza indices are in force

#### Scenario: The visitor chooses for themselves

- **WHEN** the visitor chooses a selection in the selector on a psalm page whose URL carries a verse range
- **THEN** the URL carries the choice
- **AND** the verse range is no longer in the address

### Requirement: A verse range resolves to the stanzas it covers

The system SHALL accept a range of Bible verses as an input to a selection, and
SHALL resolve it to the stanzas that carry any verse in that range.

Because a stanza is the smallest unit a selection may name, a verse range that
falls inside a stanza selects the whole of that stanza. The system SHALL show the
stanzas a range resolves to, so that the visitor sees which stanzas a range will
select before the selection is made.

#### Scenario: A range inside one stanza

- **WHEN** a visitor types a verse range that falls within one stanza
- **THEN** the whole of that stanza is selected
- **AND** the stanzas the range resolves to are shown

#### Scenario: A range across stanzas

- **WHEN** a visitor types a verse range that covers several stanzas
- **THEN** every stanza carrying a verse in that range is selected

#### Scenario: A range that names no verse in the psalm

- **WHEN** a visitor types a range that matches no verse in the psalm
- **THEN** the system says so, and offers no selection
- **AND** it does not silently select nothing or select everything

#### Scenario: A range that is not a range

- **WHEN** a visitor types something that is not a verse range
- **THEN** the system says the range is not understood
- **AND** no selection is offered

### Requirement: The sing view shows only the selected stanzas

When a selection is in force, the sing view SHALL show only the stanzas it
contains: the lyrics view, the inline staff's stanzas, and the number of pages
the stanzas are paged into. The stanzas the selection names SHALL be shown in the
order they appear in the psalm.

When no selection is in force, the sing view SHALL show every stanza of the
psalm, as it does today.

#### Scenario: A selection narrows what is shown

- **WHEN** a selection of two stanzas is in force on a psalm with six stanzas
- **THEN** only those two stanzas are shown in the lyrics view
- **AND** the inline staff is built from those two stanzas
- **AND** the page count is the number of pages those stanzas make

#### Scenario: No selection shows everything

- **WHEN** no selection is in force
- **THEN** every stanza of the psalm is shown
- **AND** the page count is the number of pages the whole psalm makes

#### Scenario: The stanzas keep the psalm's order

- **WHEN** a selection names stanzas 5 and 2
- **THEN** stanza 2 is shown before stanza 5

### Requirement: The top bar names the current selection

The sing view's top bar SHALL carry a label between the psalm's name and the
tune's name that names the current selection. When no selection is in force the
label SHALL read `all vv.`. When a selection is in force the label SHALL name the
range of verses the selected stanzas carry.

The label SHALL be present on every psalm page, whether or not a selection is in
force, so that the way back into the selector is always in the same place.

#### Scenario: No selection

- **WHEN** no selection is in force
- **THEN** the label reads `all vv.`

#### Scenario: A selection

- **WHEN** a selection of stanzas 2 and 5 of a psalm is in force
- **THEN** the label names the range of verses those stanzas carry

#### Scenario: The label is in the same place on both routes

- **WHEN** a psalm is opened from the listing and the same psalm is opened from a precenting set
- **THEN** the label sits between the psalm's name and the tune's name in both

#### Scenario: The label is where the selection was chosen

- **WHEN** a precenting set's psalm carries a verse range
- **THEN** the label names the range of verses the resolved stanzas carry

### Requirement: The precenting set's verse range selects stanzas

A precenting set item's verse range SHALL select the stanzas it covers, and the
sing view of that item SHALL show only those stanzas. The stored value SHALL
remain a verse range: the system SHALL NOT require a set item to record a set of
stanza indices, and SHALL NOT change the column's type or its meaning.

#### Scenario: A precenting set narrows the psalm

- **WHEN** a set item's verse range covers the first two stanzas of a psalm with six stanzas
- **THEN** the sing view of that item shows only those two stanzas
- **AND** the label names the verses the stanzas carry

#### Scenario: The stored value is unchanged

- **WHEN** a set item's verse range is read
- **THEN** it is a verse range
- **AND** no set item records stanza indices

#### Scenario: A set item with no verse range

- **WHEN** a set item has no verse range
- **THEN** the sing view shows every stanza of the psalm
- **AND** the label reads `all vv.`
