# catalog/tune-list-audio Specification

## Purpose

TBD - created by archiving change catalog-tune-list-audio. Update Purpose after archive.

## Requirements

### Requirement: A row offers the audio the site offers for that tune

The tunes list SHALL offer, for each tune, the same audio sources the rest
of the site offers for it: the digital source only where the tune's digital
notation is approved, and the recording source where a recording of the tune
exists. The list SHALL NOT offer a tune's digital audio where the site does
not offer that notation as a staff.

A row SHALL offer a player only where there is something to play.

#### Scenario: A tune whose digital notation is not approved

- **WHEN** the list shows a tune whose digital notation has not been approved
- **THEN** no digital audio is offered for it

#### Scenario: A tune with a recording

- **WHEN** the list shows a tune with a recording
- **THEN** the recording is offered

#### Scenario: A tune with neither

- **WHEN** the list shows a tune with no approved digital notation and no recording
- **THEN** no player is offered for it

### Requirement: The switch between two sources is offered only where there are two

Where a tune offers both a recording and digital audio, the list SHALL offer
the switch between them. Where a tune offers only one source, the list
SHALL NOT offer a switch.

#### Scenario: Two sources

- **WHEN** the list shows a tune that offers both a recording and digital audio
- **THEN** the visitor can switch between them

#### Scenario: One source

- **WHEN** the list shows a tune that offers only one source
- **THEN** that source is offered
- **AND** no switch is offered
