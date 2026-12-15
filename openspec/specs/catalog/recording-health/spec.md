# catalog/recording-health Specification

## Purpose

Covers which recording a tune offers: what happens when the recording URL
stored for a tune no longer resolves, and what is offered instead.

## Requirements

### Requirement: A recording that cannot play is never offered

The system SHALL NOT offer a recording whose URL does not resolve to a
playable track. Where the congregation's catalogue holds a recording of the
same tune, the system SHALL offer that recording instead; where it does not,
the system SHALL offer no recording rather than a player that fails.

#### Scenario: A dead recording with a replacement

- **WHEN** a visitor opens a tune whose stored recording URL no longer resolves and a recording of the same tune exists
- **THEN** the recording that plays is the live recording of that tune
- **AND** the player does not report an invalid URL

#### Scenario: A dead recording with no replacement

- **WHEN** a visitor opens a tune whose stored recording URL no longer resolves and no recording of that tune exists
- **THEN** no recording is offered for that tune
- **AND** no player is opened that reports an invalid URL

#### Scenario: A recording of another piece

- **WHEN** a stored recording URL resolves to a recording of a different piece
- **THEN** that recording is not offered
- **AND** the tune is offered no recording, because the site's recording
  player plays SoundCloud recordings and this one cannot be played

### Requirement: The replacement is recorded, not guessed at request time

The system SHALL resolve a stored recording URL through a recorded set of
replacements and a recorded set of unusable recordings, held in the
repository. The system SHALL NOT call the recording service on a page load to
decide whether a recording works.

The replacements SHALL be keyed by the recording's canonical URL — the URL
without its query string — so that a track re-shared with a different share
token is recognised as the same track.

#### Scenario: A re-shared track

- **WHEN** a tune's stored recording URL carries a different share token from the one recorded in the repository
- **THEN** the recording is still recognised as the same recording

#### Scenario: A stored URL that is not recorded

- **WHEN** a tune's stored recording URL is not in the repository's records
- **THEN** it is offered as it stands

### Requirement: The recording data is auditable

The system SHALL provide a check that reports every recording URL that no
longer resolves, every recording URL that resolves to a different piece, and
every recorded replacement or unusable recording that no longer matches
reality.

#### Scenario: A recording that has died since the last audit

- **WHEN** the check runs and a tune's recording URL no longer resolves
- **THEN** the check reports it
- **AND** it says whether the recording is already handled or needs an entry

#### Scenario: A recorded replacement that has itself died

- **WHEN** the check runs and a recorded replacement no longer resolves
- **THEN** the check reports it, so the entry can be corrected
