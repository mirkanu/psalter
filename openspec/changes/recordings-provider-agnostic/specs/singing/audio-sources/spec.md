# Spec Delta

## MODIFIED Requirements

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
