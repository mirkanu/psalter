# catalog/recording-providers Specification

## Purpose

Covers how the recordings a tune holds are resolved into the one recording the site
offers, which provider plays it, what happens when one provider's recording dies, and
which addresses the site holds but never offers.

## Requirements

### Requirement: A tune's recording is resolved from every recording it holds

The system SHALL resolve a tune's recording from the recordings it holds on any
provider, and SHALL offer a recording whenever one of them can play. The provider
SHALL NOT be presented to the visitor as a choice between audio sources: a recording
is one source, however it is hosted.

#### Scenario: The SoundCloud recording plays

- **WHEN** a visitor opens a tune whose SoundCloud recording can play
- **THEN** the recording offered is that SoundCloud recording

#### Scenario: The SoundCloud recording cannot play and a YouTube recording exists

- **WHEN** a visitor opens a tune whose SoundCloud recording cannot play and which holds a YouTube recording of the tune
- **THEN** the recording offered is the YouTube recording
- **AND** the visitor is not shown a notice that the recording is unavailable

#### Scenario: A tune with no recording on any provider

- **WHEN** a visitor opens a tune that holds no recording on any provider
- **THEN** no recording is offered for that tune

#### Scenario: A tune with a recording on each provider

- **WHEN** a visitor opens a tune that holds a SoundCloud recording and a YouTube recording, and both can play
- **THEN** the recording offered is the SoundCloud recording

### Requirement: An address that is not a recording of a tune is never offered

The system SHALL NOT offer an address that the repository records as not being a
recording of that tune. An address held in a recording column that identifies no
recording — a page rather than a recording, a photograph, a recording of another tune,
or a duplicate of the tune's own other recording — SHALL be recorded in the
repository and excluded from the recordings the site offers.

#### Scenario: An address that is the tune's other recording

- **WHEN** a tune's YouTube address is the SoundCloud address the tune already holds
- **THEN** that address is not offered as a recording of its own
- **AND** the tune's SoundCloud recording is the recording offered

#### Scenario: An address that is a recording of another tune

- **WHEN** a tune holds an address that resolves to a recording of a different piece
- **THEN** that address is not offered for that tune

#### Scenario: An address that is not a recording at all

- **WHEN** a tune holds an address that identifies no recording
- **THEN** that address is not offered for that tune

### Requirement: The recording columns hold no address that is not a recording of that tune

The database SHALL NOT hold, in a recording column, an address that is known to be
another tune's recording or a duplicate of the tune's own other recording. An address
the repository has not judged SHALL be left in place and reported, so that no
unreviewed address is discarded.

#### Scenario: A duplicate of the tune's own recording

- **WHEN** the repair runs against a tune whose YouTube address duplicates its SoundCloud address
- **THEN** the report says the address is a duplicate
- **AND** the address is cleared from the database when the repair is asked to write

#### Scenario: An address that names another tune

- **WHEN** the repair runs against a tune whose recording address resolves to a recording of another tune
- **THEN** the report says so
- **AND** the address is cleared from the database when the repair is asked to write

#### Scenario: An address that has not been judged

- **WHEN** the repair runs against a tune holding an address that the repository has not judged
- **THEN** the report says the address is unreviewed
- **AND** the database is left unchanged

### Requirement: The recordings the site holds are auditable

The system SHALL provide a check that reports every recording the site holds that does
not resolve, every recording that resolves to a different piece, every recording
address held in a column it does not belong in, and every recorded exclusion that no
longer matches reality.

#### Scenario: A recording on the second provider has died

- **WHEN** the check runs and a tune's YouTube recording no longer resolves
- **THEN** the check reports it
- **AND** it says whether the recording is already handled or needs an entry

#### Scenario: A recording on the second provider is of another piece

- **WHEN** the check runs and a tune's YouTube recording resolves to a recording of a different piece
- **THEN** the check reports it as misfiled

#### Scenario: A recording address in the wrong column

- **WHEN** the check runs and a tune holds a SoundCloud address in its YouTube column
- **THEN** the check reports it as a hygiene problem

### Requirement: The provider of a recording is known and recorded

The system SHALL know which provider each recording it holds is on, and SHALL record
that with the recording's health, so that a check, a notice and an alert can name the
provider the recording is on.

#### Scenario: A recording that cannot play

- **WHEN** the site finds that a recording cannot play
- **THEN** the record of that recording names the provider it is on
- **AND** the alert to the congregation names it too
