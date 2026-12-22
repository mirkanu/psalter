# Spec Delta

## Purpose

Covers how a psalm's stanzas are labelled by the Bible verses they carry, how a
selection of stanzas is expressed and carried in the URL, what the sing view shows
for a selection, and the label in the top bar that names the current selection.

## MODIFIED Requirements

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
