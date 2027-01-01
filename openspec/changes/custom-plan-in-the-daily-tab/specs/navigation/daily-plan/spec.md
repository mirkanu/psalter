# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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
