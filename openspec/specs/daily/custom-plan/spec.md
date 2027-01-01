# daily/custom-plan Specification

## Purpose

Covers the reader's own plan of the Psalter — the two ways the Psalter may be
cut into days, what a day of the plan holds, the tick-off a reader makes
against it, where that progress is kept, and what the plan page shows about it.

## Requirements

### Requirement: The plan is cut in one of two ways

The system SHALL offer the reader two ways to cut the Psalter into days: the
standard plan of 365 days, and a plan of at most `x` stanzas per day. The two
ways SHALL hold the same material in the same order.

`x` SHALL be a whole number of at least one stanza. A plan of at most `x`
stanzas per day SHALL hold every day at or under `x` stanzas.

#### Scenario: The standard year plan

- **WHEN** the reader chooses the plan of 365 days
- **THEN** the plan has 365 days
- **AND** each day holds the reading the daily plan assigns to that day

#### Scenario: A plan of at most x stanzas per day

- **WHEN** the reader chooses a plan of at most 4 stanzas per day
- **THEN** every day of the plan holds at most 4 stanzas
- **AND** the plan holds more days than 365, because the same material is cut
  more finely

#### Scenario: The material is the same in both ways

- **WHEN** a reader compares the plan of 365 days with a plan of at most `x`
  stanzas per day
- **THEN** both hold the same stanzas
- **AND** they hold them in the same order

#### Scenario: A stanza count below one

- **WHEN** the reader asks for a plan of fewer than one stanza per day
- **THEN** no such plan is offered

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

### Requirement: Progress survives a change of the stanza count

The system SHALL record a tick against the stanzas the day holds, and not
against the day's position in the plan. Changing the stanza count SHALL
therefore keep the progress already made, and SHALL regroup the unfinished
material into the new days.

#### Scenario: The stanza count is changed

- **WHEN** a reader who has ticked some days changes the stanza count
- **THEN** the stanzas they have ticked are still ticked
- **AND** the plan is regrouped into days of the new count

#### Scenario: A day that is partly done

- **WHEN** a day holds some ticked stanzas and some unticked ones
- **THEN** the day is shown as partly done
- **AND** ticking the day ticks the rest of it

### Requirement: The plan page shows where the reader is

The system SHALL show the reader how many days of the plan are done, how many
are left, and which day is the next one to sing.

#### Scenario: The progress is shown

- **WHEN** a reader opens the plan page
- **THEN** the page shows how many days are done and how many are left

#### Scenario: The next day is named

- **WHEN** a reader has days still to sing
- **THEN** the page names the next day to sing

#### Scenario: A finished plan

- **WHEN** every day of the plan is ticked
- **THEN** the page says the plan is finished

### Requirement: A reader's plan is their own

The system SHALL keep each reader's plan settings and progress to that reader
alone, and SHALL NOT show one reader another reader's progress.

#### Scenario: Two readers, two plans

- **WHEN** two readers are signed in
- **THEN** each sees only their own ticks
- **AND** each sees their own stanza count

#### Scenario: A reader who is not signed in sees no plan

- **WHEN** a reader who is not signed in opens the daily plan's page
- **THEN** they see the standard calendar, unchanged
- **AND** no reader's ticks are shown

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

### Requirement: The plan is built in the daily plan's page

The system SHALL show the reader's own plan in the daily plan's page, in the
tab that offers it, and SHALL admit only a reader with a signed-in precentor
account to the plan itself. A reader who is not signed in SHALL be told that
signing in is required, and SHALL be returned to the plan afterwards.

#### Scenario: A signed-in reader opens the tab

- **WHEN** a signed-in precentor opens the daily plan's page and selects the
  custom version tab
- **THEN** the plan is shown in that tab

#### Scenario: A reader who is not signed in

- **WHEN** a reader who is not signed in opens the daily plan's page and
  selects the custom version tab
- **THEN** the reader is told that signing in is required
- **AND** is returned to the plan after signing in

#### Scenario: The reader's place is kept

- **WHEN** the reader returns to the tab after signing in
- **THEN** the plan they had built is shown

### Requirement: The plan is displayed in one place

The system SHALL show the reader's own plan in the tab of the daily plan's
page, and SHALL NOT keep a second page that shows the same plan. The plan's
own address and the home page's way to the plan SHALL both lead to that tab.

#### Scenario: The tab shows the plan

- **WHEN** a reader selects the custom version tab on the daily plan's page
- **THEN** the plan's days, its progress and its controls are shown in the tab
- **AND** the reader is not sent to another page to see them

#### Scenario: The plan's own address leads to the tab

- **WHEN** a reader opens the plan's own address
- **THEN** the reader is taken to the daily plan's page with the custom
  version tab shown

#### Scenario: The home page's way to the plan

- **WHEN** a visitor follows the home page's way to their own version of the
  Psalter
- **THEN** they are taken to the daily plan's page with the custom version tab
  shown
