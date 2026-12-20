# psalms/meter-mismatch Specification

## Purpose

Covers how the site decides whether a psalm version's meter and a tune's
meter disagree, how the two written forms of the same metre are treated as
one, and what the site shows when they truly differ.

## Requirements

### Requirement: A doubled psalm version and its plain tune agree

The site SHALL compare a psalm version's meter and a tune's meter after
normalising the doubled form of a metre. A meter written with the doubled
suffix (for example `66 66 D`) and the same metre written without it (for
example `66 66`) are the same metre, and SHALL NOT be reported as a
disagreement.

#### Scenario: Psalm 143 Second Version and its own tune

- **WHEN** a visitor opens Psalm 143 Second Version, whose meter is `66 66 D`, with the tune *I Need Thee*, whose meter is `66 66`
- **THEN** the site does not show a meter mismatch
- **AND** the psalm's notation renders with that tune

#### Scenario: The doubled form is written on the tune's side

- **WHEN** a psalm version's meter is `76 76` and the chosen tune's meter is `76 76 D`
- **THEN** the site does not show a meter mismatch

### Requirement: A missing meter is never a disagreement

Where either the psalm version's meter or the tune's meter is absent or
blank, the site SHALL NOT report a disagreement. Missing data is silence,
not a warning.

#### Scenario: A tune with no meter recorded

- **WHEN** a visitor opens a psalm whose tune has no meter recorded
- **THEN** the site does not show a meter mismatch

### Requirement: A genuine disagreement is reported and named

Where the psalm version's meter and the tune's meter are different metres,
the site SHALL report the disagreement, and SHALL name both meters so a
precentor can see what disagrees.

#### Scenario: A tune of a different metre

- **WHEN** a visitor opens a psalm whose meter is `87 87` with a tune whose meter is `66 66 88`
- **THEN** the site shows a meter mismatch
- **AND** it names the psalm's meter and the tune's meter

### Requirement: One rule, everywhere the comparison is made

Every surface that compares a psalm version's meter with a tune's meter —
the public psalm page and the precentor portal — SHALL use the same
comparison, so the same pairing is never judged differently on two surfaces.

#### Scenario: The same pairing in the precentor portal

- **WHEN** a precentor looks at a set item for Psalm 143 Second Version with *I Need Thee*
- **THEN** the set item is not marked as a meter mismatch
