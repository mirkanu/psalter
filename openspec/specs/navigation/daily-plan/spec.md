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

### Requirement: The daily plan's page offers both ways of reading the Psalter

The daily plan's page SHALL offer the reader both ways of reading the
Psalter — the standard plan of 365 days, and the reader's own custom version —
as a choice between them, and SHALL say that the custom version requires a
signed-in account. The standard calendar and the plan's own content SHALL be
unchanged by the choice.

#### Scenario: Both ways are offered

- **WHEN** a reader opens the daily plan's page
- **THEN** the page offers the standard 365-day plan and the custom version
- **AND** says that the custom version requires signing in

#### Scenario: The standard calendar is unchanged

- **WHEN** a reader opens the daily plan's page
- **THEN** the 365-day calendar is shown as it is today
- **AND** the reader's own ticks are not shown there

### Requirement: The daily plan's page remembers the tab the reader last used

The daily plan's page SHALL remember which of its two tabs the reader last
selected, in the reader's own browser, and SHALL open that tab when the reader
returns to the page. The memory SHALL be the reader's alone and SHALL NOT
require an account.

#### Scenario: The reader returns to the page

- **WHEN** a reader selects the custom version tab and later returns to the
  daily plan's page
- **THEN** the custom version tab is the one shown

#### Scenario: A first-time reader

- **WHEN** a reader opens the daily plan's page for the first time
- **THEN** the standard 365-day tab is the one shown

#### Scenario: The memory is the reader's own

- **WHEN** two readers use the same browser
- **THEN** each sees the tab they last selected

### Requirement: The home page offers the custom version

The home page's Daily card SHALL offer a way to the reader's own version of
the Psalter, beside the psalm for today, and SHALL offer it to every visitor
whether they are signed in or not. That way SHALL lead to the daily plan's
page with the custom version tab shown.

#### Scenario: The home page offers it

- **WHEN** a visitor opens the home page
- **THEN** the Daily card offers a way to the custom version
- **AND** offers it beside the psalm for today

#### Scenario: A visitor who is not signed in

- **WHEN** a visitor who is not signed in follows the way to the custom
  version
- **THEN** they are taken to the daily plan's page with the custom version tab
  shown
- **AND** are told there that signing in is required

#### Scenario: The home page asks no questions of the server

- **WHEN** a visitor opens the home page
- **THEN** the page is the same whether they are signed in or not

### Requirement: The custom version tab shows the plan

The custom version tab of the daily plan's page SHALL show the reader's own
plan — its days, its progress and its controls — and SHALL NOT ask the reader
to go to another page to see it.

#### Scenario: The plan is in the tab

- **WHEN** a reader selects the custom version tab
- **THEN** the tab shows the reader's plan
- **AND** the reader stays on the daily plan's page

#### Scenario: The plan is fetched when the tab is opened

- **WHEN** a reader selects the custom version tab
- **THEN** the plan is fetched from the server
- **AND** the reader is told that it is being fetched
