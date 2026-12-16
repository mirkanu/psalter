# catalog/recording-failsafe Specification

## Purpose

Covers what the site does when a tune's recording cannot play, and how the
congregation hears about it.

## Requirements

### Requirement: A recording that cannot play is checked when it is rendered

When the site renders a recording, it SHALL check that the recording can
still play. The check SHALL be answered from the site's own record of what
it already knows, and SHALL only go out to the recording service when that
record is stale.

The check SHALL only ever be made for a recording the site itself offers —
the site SHALL NOT check arbitrary addresses given to it.

#### Scenario: A recording the site has checked recently

- **WHEN** a visitor renders a recording the site checked recently
- **THEN** the answer comes from the site's own record
- **AND** the recording service is not contacted again

#### Scenario: A recording the site has never checked

- **WHEN** a visitor renders a recording the site has no record of
- **THEN** the site checks whether it can play

#### Scenario: An address the site does not offer

- **WHEN** a check is asked for a recording the site does not offer
- **THEN** the site does not check it

### Requirement: A recording that cannot play is not shown to the visitor

Where a recording cannot play, the site SHALL NOT show the player for it.
It SHALL show a plain notice in the player's place, and the rest of the
page SHALL be unchanged.

The site SHALL show the player where it cannot tell whether the recording
plays — a check that fails, times out or is not answered SHALL NOT stop
the recording from being offered.

#### Scenario: A recording that has died

- **WHEN** a visitor renders a recording that cannot play
- **THEN** the player is not shown
- **AND** a plain notice is shown in its place
- **AND** the rest of the page is unchanged

#### Scenario: The check cannot be made

- **WHEN** the check fails or times out
- **THEN** the player is shown as usual

### Requirement: A broken recording never shows the recording service's error message

While the answer is awaited, the player SHALL NOT be visible, so that a
broken recording never shows the recording service's own error message on
its way out. The wait SHALL be bounded, so that a site which cannot answer
does not withhold a recording from a visitor.

#### Scenario: The answer is awaited

- **WHEN** a visitor renders a recording whose health is not yet known
- **THEN** the player is not visible
- **AND** once the answer arrives, or the wait is over, the player is shown

### Requirement: The congregation is told once

The site SHALL email the congregation the first time it finds that a
recording cannot play. It SHALL NOT email again for the same recording, on
later visits or after a restart.

The email SHALL name the recording, and the page where it was found.

#### Scenario: The first time a recording is found broken

- **WHEN** the site finds for the first time that a recording cannot play
- **THEN** the congregation is emailed
- **AND** the email names the recording and the page

#### Scenario: A later visit to the same broken recording

- **WHEN** a visitor renders the same recording again
- **THEN** the congregation is not emailed again

#### Scenario: After a restart

- **WHEN** the site is restarted and a visitor renders the same recording
- **THEN** the congregation is not emailed again
