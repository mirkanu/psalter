# catalog/recording-data Specification

## Purpose

Covers what the database holds for a tune's recording, and how it is kept
from holding a link that cannot play.

## Requirements

### Requirement: The database holds no known-dead recording link

The database SHALL NOT hold a recording link that is known not to resolve to
a playable track. Where a recording of the tune exists, the database SHALL
hold that recording's link; where none exists, the database SHALL hold no
link at all.

#### Scenario: A deleted recording with a replacement

- **WHEN** a tune's stored recording link no longer resolves and a recording of the same tune exists
- **THEN** the database holds the live recording's link

#### Scenario: A deleted recording with no replacement

- **WHEN** a tune's stored recording link no longer resolves and no recording of that tune exists anywhere
- **THEN** the database holds no recording link for that tune

#### Scenario: A link that resolves to another piece

- **WHEN** a tune's stored recording link resolves to a recording of a different piece
- **THEN** the database holds no recording link for that tune

### Requirement: The repair is a script, and it is idempotent

The repair SHALL be a script that reports what it would change before it
changes anything, writes only when asked to, and changes nothing when the
database is already in order.

#### Scenario: Running the repair on a repaired database

- **WHEN** the script runs against a database that has already been repaired
- **THEN** it reports that there is nothing to repair
- **AND** it writes nothing

#### Scenario: A link that has been re-shared

- **WHEN** a tune's stored recording link carries a different share token from the one recorded
- **THEN** the script still recognises it as the same recording

### Requirement: The repair reaches production

The repair SHALL be runnable against production's database, with the same
script and the same record, so that the site's data is the same in both
places.

#### Scenario: The production database

- **WHEN** the repair runs against production's database
- **THEN** the same rows change as in the development database
