# catalog/tune-reference-flags Specification

## Purpose

Covers the tune list's reference filters — "In PRCA Psalter" and "Famous
Hymn" — and the rule that decides which tunes they return.

## Requirements

### Requirement: A tune's reference flags follow its reference data

The system SHALL record, for every tune, whether it appears in the PRCA
Psalter and whether it has a famous hymn. Each flag SHALL be true exactly
when the tune carries the reference data beside it: a PRCA Psalter number, and
a famous hymn's name respectively.

A tune with neither SHALL have neither flag. The flags SHALL NOT be set from
any other source, and SHALL NOT be set for a tune that lacks the data.

#### Scenario: A tune with a PRCA Psalter number

- **WHEN** a tune has a number in the PRCA Psalter
- **THEN** it is marked as appearing in the PRCA Psalter

#### Scenario: A tune with a famous hymn

- **WHEN** a tune has the name of a famous hymn
- **THEN** it is marked as having a famous hymn

#### Scenario: A tune with neither

- **WHEN** a tune has no PRCA Psalter number and no famous hymn name
- **THEN** neither flag is set

### Requirement: The reference filters return the tunes that carry the reference

The tune list's "In PRCA Psalter" and "Famous Hymn" filters SHALL return the
tunes whose corresponding flag is set, and SHALL NOT return a tune whose flag
is not set.

#### Scenario: Filtering by PRCA Psalter membership

- **WHEN** a visitor filters the tune list by "In PRCA Psalter"
- **THEN** every tune returned appears in the PRCA Psalter
- **AND** at least one tune is returned

#### Scenario: Filtering by famous hymn

- **WHEN** a visitor filters the tune list by "Famous Hymn"
- **THEN** every tune returned has a famous hymn
- **AND** at least one tune is returned
