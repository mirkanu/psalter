# singing/audio-sources Specification

## Purpose

Covers which audio and notation sources the sing view offers for a given tune,
and how the one-time hint teaches them — so that the sound a visitor hears is
the notation they are reading, and the control that changes it is both
discoverable and on screen.

## Requirements

### Requirement: The digital source exists only for approved digital notation

A tune SHALL offer a digital audio source only when it has digital (abcjs)
notation **and** that notation is approved. Approval is explicit: a status of
`approved`, and nothing else — `null`, `not_approved` and any unknown value
all mean no.

A tune SHALL offer a recording audio source only when it has a recording on some
provider. Which provider holds it SHALL NOT change what the visitor is offered:
the recording is one audio source, and the provider is how it is hosted.

#### Scenario: A tune with approved digital notation and a recording

- **WHEN** a visitor opens a tune whose digital notation is approved and which has a recording
- **THEN** both the digital playback and the recording are offered
- **AND** the visitor can switch between them

#### Scenario: A tune whose digital notation is not approved

- **WHEN** a visitor opens a tune whose digital notation exists but is not approved
- **THEN** the digital playback is not offered
- **AND** the recording is played
- **AND** no switch is shown, because there is nothing to switch to

#### Scenario: A tune with a recording and no digital notation

- **WHEN** a visitor opens a tune with a recording and no digital notation
- **THEN** the recording is played
- **AND** no switch is shown

#### Scenario: A tune with neither

- **WHEN** a visitor opens a tune with no recording and no approved digital notation
- **THEN** no audio control is offered

#### Scenario: A tune whose only recording is on a second provider

- **WHEN** a visitor opens a tune whose recording is on a second provider
- **THEN** the recording is offered
- **AND** it is the same audio source it would be on any other provider

### Requirement: A source switch is offered only when there is more than one source

The system SHALL offer a switch between audio sources only when the tune has
more than one source. A tune with one source SHALL play that source and SHALL
NOT show a switch.

#### Scenario: One source, no switch

- **WHEN** a visitor opens a tune with exactly one audio source
- **THEN** that source is played
- **AND** no switch is offered

### Requirement: The audio matches the notation the visitor is reading

The system SHALL NOT offer a visitor the audio of a notation the site refuses
to show on **editorial** grounds. Where a tune's digital notation is not
approved, its digital playback SHALL NOT be offered either: the staff the
visitor reads is the scanned score sheet, and the audio they hear is the
recording.

#### Scenario: A non-approved tune reads as a scan

- **WHEN** a visitor reads a tune whose digital notation is not approved
- **THEN** the staff they see is the scanned score sheet
- **AND** the audio they hear is the recording, not a playback of notation they cannot see

### Requirement: A presentation layout does not withhold the digital playback

The system SHALL offer the digital playback of an approved tune whatever
layout renders it. Split-leaf renders the scanned sheet because the digital
split-leaf is disabled — a layout decision, not an editorial one — and the
scan and the digital notation are the same approved music.

#### Scenario: An approved tune in split-leaf

- **WHEN** a visitor reads an approved tune in the split-leaf layout, where the scan is what renders
- **THEN** the digital playback is still offered
- **AND** the inline staff layout shows the same digital notation they hear

### Requirement: The one-time hint is shown per surface and stays on screen

The system SHALL show a one-time hint the first time a visitor meets an audio
source switch on a given surface. The hint SHALL be remembered **per surface**,
so that meeting it on one surface does not consume it on another.

The hint SHALL be entirely within the viewport, and SHALL be anchored so that
it cannot be clipped by the edge of the screen.

#### Scenario: The hint is not consumed by another surface

- **WHEN** a visitor has already seen the hint on the tune page
- **AND** opens the psalm sing view, where the switch exists
- **THEN** the hint is shown there

#### Scenario: The hint is inside the viewport

- **WHEN** the hint is shown on a 390 px phone
- **THEN** the whole of it is within the viewport
- **AND** it is not clipped by the left or right edge

#### Scenario: No switch, no hint

- **WHEN** a tune has only one audio source
- **THEN** no hint is shown

### Requirement: The score-source switch is offered where the digital notation renders

The system SHALL offer a switch between the digital notation and the original
scan only where the live digital notation is what is actually rendering, and
only when a scan exists.

#### Scenario: Inline staff with an approved digital notation and a scan

- **WHEN** a visitor is reading the inline staff of a tune whose digital notation is approved and which has a scan
- **THEN** the switch between the digital notation and the original scan is offered

#### Scenario: The scan is already what renders

- **WHEN** a visitor is reading a split-leaf view, where the scan is the only rendering
- **THEN** no score-source switch is offered

#### Scenario: A tune with no digital notation

- **WHEN** a visitor opens a tune with no digital notation
- **THEN** no score-source switch is offered

### Requirement: A fallback never becomes the visitor's standing preference

The system SHALL remember the audio source the visitor **chose**. When that
source is not on offer for a tune, the system SHALL play the source that is,
and SHALL NOT record the fallback as the visitor's choice.

#### Scenario: A visitor who prefers the piano meets a tune without it

- **WHEN** a visitor who has chosen the piano opens a tune whose digital notation is not approved
- **THEN** the recording is played
- **AND** the visitor's stored preference is still the piano
- **AND** the next tune whose notation IS approved plays the piano

#### Scenario: A visitor who has chosen nothing

- **WHEN** a visitor opens a tune without any stored preference
- **THEN** the tune's own default is played — the digital source when the notation is approved, the recording otherwise
- **AND** no preference is recorded

### Requirement: An unavailable remembered source is reported once per session

The system SHALL tell the visitor when their remembered source is not on offer
for the tune they are on, and SHALL do so at most once per browser session,
so that a visitor who meets many such tunes is not nagged.

#### Scenario: The first fallback of the session

- **WHEN** a visitor's remembered source is not on offer and no notice has been shown in this session
- **THEN** a notice names the source that is playing instead

#### Scenario: A later fallback in the same session

- **WHEN** the same visitor meets another tune whose remembered source is not on offer
- **THEN** the other source is played
- **AND** no second notice is shown
