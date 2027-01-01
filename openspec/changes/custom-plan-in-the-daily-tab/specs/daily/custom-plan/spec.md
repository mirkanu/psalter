# Spec Delta

## REMOVED Requirements

### Requirement: A custom plan is built by a signed-in reader

**Reason**: The plan is no longer built on a page of its own. The requirement
described a page that admitted only a signed-in reader and sent a reader who
was not signed in to the sign-in page; the plan is now shown in a tab of the
daily plan's page, and that is where the signed-in rule belongs.

**Migration**: The requirement is replaced by "The plan is built in the daily
plan's page", which says the same thing about the tab.

## ADDED Requirements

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
