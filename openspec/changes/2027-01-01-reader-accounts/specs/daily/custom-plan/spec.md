# Spec Delta

## MODIFIED Requirements

### Requirement: The plan is built in the daily plan's page

The system SHALL show the reader's own plan in the daily plan's page, in the
tab that offers it, and SHALL admit only a reader with a signed-in account to
the plan itself. A reader who is not signed in SHALL be told that signing
in is required, and SHALL be returned to the plan afterwards. The account
SHALL be any signed-in account; the reader's role SHALL NOT matter.

#### Scenario: A signed-in reader opens the tab

- **WHEN** a signed-in reader opens the daily plan's page and selects the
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
