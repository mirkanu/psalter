# Spec Delta

## Purpose

Covers the daily reading plan — the 365 days of the Psalter, the psalm each
day assigns, the verses each day covers, and the link that opens that psalm.

## ADDED Requirements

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
