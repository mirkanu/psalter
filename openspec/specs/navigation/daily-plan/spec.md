# navigation/daily-plan Specification

## Purpose

Covers the daily reading plan — the 365 days of the Psalter, the psalm each
day assigns, the verses each day covers, and the link that opens that psalm.

## Requirements

### Requirement: The daily plan's link opens the psalm on that day's verses

Each day of the plan SHALL carry the psalm it assigns and the range of verses
it covers, and the link that opens that psalm SHALL carry the day's verses, so
that the psalm opens showing them.

A day with no verse range SHALL open the psalm whole.

#### Scenario: A day's link carries its verses

- **WHEN** a day of the plan assigns a psalm and a range of verses
- **THEN** the link to that psalm carries the range
- **AND** the psalm opens showing the verses the range covers

#### Scenario: A day with no range

- **WHEN** a day of the plan assigns a psalm but no range of verses
- **THEN** the link to that psalm carries no range
- **AND** the psalm opens whole

#### Scenario: Every way into the day's psalm agrees

- **WHEN** the day is reached from the calendar, from the day's own page, or from the homepage's psalm for today
- **THEN** each of those links carries the day's verses

### Requirement: The daily plan's page offers the custom-plan builder

The daily plan's page SHALL offer a link to the custom-plan page, and SHALL
say that the builder requires a signed-in account. The standard calendar and
the plan's own content SHALL be unchanged by the link.

#### Scenario: The link is offered

- **WHEN** a reader opens the daily plan's page
- **THEN** the page offers a link to build a custom plan
- **AND** the link says that signing in is required

#### Scenario: The standard calendar is unchanged

- **WHEN** a reader opens the daily plan's page
- **THEN** the 365-day calendar is shown as it is today
- **AND** the reader's own ticks are not shown there
