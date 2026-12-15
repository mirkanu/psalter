# psalms/no-default-tune Specification

## Purpose

Covers what the site says and does for a psalm that has no default tune: the
notice it shows, the tune picker it opens, and the explanation the picker
carries.

## Requirements

### Requirement: A missing tune is named as a missing tune

Where a psalm has no tune at all, the site SHALL say that there is no default
tune, and SHALL NOT describe the missing thing as a missing meter. The
"meter shape unknown" notice belongs to a tune that exists and whose meter is
not recorded.

#### Scenario: A versification with no tune

- **WHEN** a visitor opens a psalm that has no default tune
- **THEN** the notice says that there is no default tune
- **AND** it does not say that a meter is unknown

#### Scenario: A tune whose meter is not recorded

- **WHEN** a visitor opens a psalm whose tune exists but has no meter recorded
- **THEN** the notice says that the meter's shape is unknown

### Requirement: The tune picker opens for a psalm with no default tune

Where a psalm has no default tune and the visitor is not in Lyrics Only, the
site SHALL open the tune picker by itself, and the picker SHALL carry an
explanation that the psalm has no default tune.

The picker SHALL NOT open when the visitor's own preference is the words
alone: a visitor who has asked for Lyrics Only is not asking for a tune. A
psalm with no tune is *forced* into Lyrics Only by the site's no-notation
fallback, and that forced mode is not the visitor asking for it.

#### Scenario: Opening a psalm with no default tune

- **WHEN** a visitor opens a psalm that has no default tune
- **THEN** the tune picker opens
- **AND** the picker explains that this psalm has no default tune

#### Scenario: The visitor prefers the words alone

- **WHEN** a visitor whose own preference is Lyrics Only opens a psalm that has no default tune
- **THEN** the tune picker does not open

#### Scenario: The visitor picks a tune

- **WHEN** the visitor chooses a tune in the picker
- **THEN** the picker closes
- **AND** the psalm's notation is that tune's

### Requirement: The not-recommended notice is unchanged

A versification that is not the recommended one SHALL still say so, whether or
not it has a default tune.

#### Scenario: A non-recommended versification with no tune

- **WHEN** a visitor opens a versification that is not the recommended one and has no default tune
- **THEN** the site says the versification is not recommended
- **AND** the site says there is no default tune
