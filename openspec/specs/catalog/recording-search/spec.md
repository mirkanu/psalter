# catalog/recording-search Specification

## Purpose

Covers how the site looks for a recording of a tune that has lost one, and
where it looks.

## Requirements

### Requirement: The search is not limited to the accounts the site links to

When the site looks for a recording of a tune, it SHALL search beyond the
accounts it already links to, and SHALL accept a recording from any account
whose track names the tune. A recording is judged by its **title**, not by
the account that hosts it.

#### Scenario: A recording on an account the site has never linked to

- **WHEN** a tune's recording has gone and a recording of that tune exists on another account
- **THEN** that recording is found and offered

#### Scenario: A recording that names the tune

- **WHEN** a candidate recording's title names the tune
- **THEN** it is a candidate for that tune

#### Scenario: A recording that names another piece

- **WHEN** a candidate recording's title names another piece
- **THEN** it is not offered as this tune's recording

### Requirement: A tune with no recording anywhere is offered no recording

Where no recording of a tune can be found, the site SHALL offer no recording
for it, and SHALL say that there is none, rather than offering a recording
that cannot play.

#### Scenario: No recording of the tune exists

- **WHEN** a tune's recording has gone and no recording of that tune can be found
- **THEN** the tune is offered no recording
- **AND** no player that reports an invalid URL is opened

### Requirement: The search can be run again and its answer checked

The search SHALL be runnable as a script, so that the answer can be checked
rather than remembered, and so that a tune given up on earlier can be looked
for again when SoundCloud has changed.

#### Scenario: A recording uploaded after the last search

- **WHEN** the search is run again after a recording of a tune has been uploaded
- **THEN** it reports the recording, and the tune can be given it
