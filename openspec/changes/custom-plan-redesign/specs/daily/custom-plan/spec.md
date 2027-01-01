# Spec Delta

## REMOVED Requirements

### Requirement: A day of the plan names its material

**Reason**: The day no longer carries a hyperlink to its psalm. The day is
opened by ticking it, which opens the psalm itself, so the requirement as it
stood — a day that names its material *and* offers a link to each psalm — no
longer describes the system.

**Migration**: The new requirement, "A day of the plan names its material, and
carries no link", replaces it. The behaviour that opened a psalm is now the
tick-off, specified by "Ticking a day opens the psalm".

## MODIFIED Requirements

### Requirement: A day is ticked off against the reader's plan

The system SHALL let a reader tick off a day of the plan, and SHALL untick a
day that is ticked. The tick-off SHALL be kept against the reader's account,
and SHALL survive a reload and a sign-in on another device.

#### Scenario: Ticking a day

- **WHEN** a reader ticks off a day of the plan
- **THEN** that day is shown as done
- **AND** the tick is kept against the reader's account

#### Scenario: The tick survives a reload

- **WHEN** a reader reloads the plan page
- **THEN** the days they ticked are still shown as done

#### Scenario: The tick follows the reader

- **WHEN** a reader signs in to the site on another device
- **THEN** the plan page shows the days they ticked

#### Scenario: Un-ticking a day

- **WHEN** a reader unticks a day
- **THEN** that day is shown as not done
- **AND** no psalm is opened

## ADDED Requirements

### Requirement: A day of the plan names its material, and carries no link

The system SHALL show, for each day of the plan, the psalms it holds and the
stanzas of each. A day SHALL NOT offer a hyperlink to its psalm: the day is
opened by ticking it, which opens the psalm itself.

#### Scenario: A day names its psalms and stanzas

- **WHEN** a reader looks at a day of the plan
- **THEN** the day names the psalms it holds and the stanzas of each

#### Scenario: A day carries no hyperlink

- **WHEN** a reader looks at a day of the plan
- **THEN** the psalm the day holds is not a link
- **AND** the way to open it is to tick the day

#### Scenario: A day that spans two psalms

- **WHEN** a day of the plan holds stanzas of more than one psalm
- **THEN** the day names each of those psalms

### Requirement: The plan page opens in Build mode

The plan page SHALL open in Build mode for a reader who has not yet built a
plan, and SHALL offer the reader the choice of plan. In Build mode the list of
days SHALL NOT be shown. Once the reader has confirmed the plan, the page
SHALL show the plan's days, and the options SHALL be hidden behind an "Edit
plan" control.

#### Scenario: A reader who has not built a plan

- **WHEN** a reader opens the plan page without a built plan
- **THEN** the page offers the choice of plan
- **AND** the list of days is not shown

#### Scenario: The reader confirms the plan

- **WHEN** a reader confirms the plan they have chosen
- **THEN** the plan's days are shown
- **AND** the options are hidden behind an "Edit plan" control

#### Scenario: The reader edits the plan

- **WHEN** a reader opens the "Edit plan" control
- **THEN** the options are shown again
- **AND** the reader may change the plan and confirm it again

#### Scenario: The stanza count is set with buttons

- **WHEN** a reader sets the number of stanzas a day
- **THEN** the number is set with minus and plus buttons
- **AND** the reader need not type it

#### Scenario: The choice is named

- **WHEN** a reader is offered the choice of plan
- **THEN** the custom split is offered as "Custom split"
- **AND** the standard year plan is offered as "365 days"

### Requirement: A custom split may be limited to one psalm a day

The system SHALL offer the reader the option to limit a custom split to a
single psalm a day, and that option SHALL be selected by default. When the
option is selected, no day of the custom split SHALL hold stanzas of more than
one psalm, and a day MAY then hold fewer stanzas than the count the reader
chose.

#### Scenario: The option is selected by default

- **WHEN** a reader builds a custom split
- **THEN** the limit to one psalm a day is selected

#### Scenario: A day never mixes two psalms

- **WHEN** a reader has selected the limit to one psalm a day
- **THEN** no day of the custom split holds stanzas of more than one psalm

#### Scenario: A day holds fewer stanzas than chosen

- **WHEN** a reader has chosen 4 stanzas a day and selected the limit to one
  psalm a day
- **THEN** a day that would have crossed into another psalm holds fewer than 4
  stanzas

#### Scenario: The standard year plan is unaffected

- **WHEN** a reader chooses the plan of 365 days
- **THEN** the plan has 365 days
- **AND** the limit to one psalm a day is not offered for it

### Requirement: Ticking a day opens the psalm

The system SHALL open the psalm a ticked day holds, shortly after the day is
ticked, so that a reader who has sung a day is taken to it. When the day holds
more than one psalm, the system SHALL ask which psalm to open rather than
choose one.

#### Scenario: Ticking a day opens its psalm

- **WHEN** a reader ticks a day that holds one psalm
- **THEN** the psalm opens on the stanzas the day holds for it

#### Scenario: A day that holds two psalms

- **WHEN** a reader ticks a day that holds two psalms
- **THEN** the reader is asked which of the two psalms to open
- **AND** no psalm is opened until they choose

### Requirement: The plan's days are shown ten at a time

The system SHALL show the first ten days of the plan and SHALL keep the rest
hidden behind a control that shows more of them.

#### Scenario: The list is short

- **WHEN** a reader opens their plan
- **THEN** ten days are shown
- **AND** the rest of the plan is not shown

#### Scenario: More days are shown

- **WHEN** a reader asks for more days
- **THEN** further days of the plan are shown

### Requirement: The last sung days are shown at the top

The system SHALL show the last three days the reader has sung at the top of
the plan, and SHALL keep any earlier sung days hidden behind a control that
shows them.

#### Scenario: The last sung days are at the top

- **WHEN** a reader has sung more than three days
- **THEN** the last three days they sang are shown above the days ahead

#### Scenario: The earlier sung days are hidden

- **WHEN** a reader has sung more than three days
- **THEN** the earlier days they sang are not shown
- **AND** a control offers to show them

### Requirement: The reader's progress can be reset

The system SHALL let a reader reset their progress on the plan, and SHALL ask
them to confirm before doing it. A reset SHALL untick every day and SHALL
keep the reader's plan itself.

#### Scenario: The reset is confirmed

- **WHEN** a reader asks to reset their progress
- **THEN** the reader is asked to confirm

#### Scenario: The progress is reset

- **WHEN** a reader confirms the reset
- **THEN** every day of the plan is shown as not done

#### Scenario: The plan itself is kept

- **WHEN** a reader resets their progress
- **THEN** the plan they built is kept
