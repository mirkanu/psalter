# Spec Delta

## REMOVED Requirements

### Requirement: The daily plan's page offers the custom-plan builder

**Reason**: The daily plan's page no longer offers the custom version as a
bare link at the foot of the calendar. It offers both ways of reading the
Psalter as a choice between them, so the requirement as it stood — a link that
says signing in is required — no longer describes the system.

**Migration**: The new requirement, "The daily plan's page offers both ways of
reading the Psalter", replaces it. Signing in is still required, and is said
so on the page.

## ADDED Requirements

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
whether they are signed in or not.

#### Scenario: The home page offers it

- **WHEN** a visitor opens the home page
- **THEN** the Daily card offers a way to the custom version
- **AND** offers it beside the psalm for today

#### Scenario: A visitor who is not signed in

- **WHEN** a visitor who is not signed in follows the way to the custom
  version
- **THEN** they are sent to the sign-in page
- **AND** are returned to the custom version after signing in

#### Scenario: The home page asks no questions of the server

- **WHEN** a visitor opens the home page
- **THEN** the page is the same whether they are signed in or not
