# Spec Delta

## Purpose

Covers how widely a tune is used — what was really sung, what precentors chose, and
which tunes nothing references — so that a recommended tune can be judged on evidence
rather than on memory.

## ADDED Requirements

### Requirement: A tune says what was really sung and what precentors chose

A tune's usage SHALL say how many recorded services sang it, and how many precenting
sets chose it. These figures SHALL be shown on the tune's own page, beside the psalms
that recommend it, and in the tune list.

#### Scenario: The tune's page

- **WHEN** a visitor opens a tune that has been sung in recorded services
- **THEN** the page says how many services sang it

#### Scenario: A tune precentors have chosen

- **WHEN** a tune has been chosen in a precenting set
- **THEN** the page says how many sets chose it

#### Scenario: A tune nobody has sung

- **WHEN** a visitor opens a tune that no recorded service has sung
- **THEN** the page says so, rather than showing nothing that could be read as missing

#### Scenario: The tune list

- **WHEN** the visitor opens the list of tunes
- **THEN** each tune carries the same usage signal the tune's own page shows

### Requirement: A tune nothing references is visible

The site SHALL offer the operator a report of the tunes that nothing references — no
psalm recommends them, no service sang them and no historical link names them — so
that a tune nothing uses is visible rather than merely present.

#### Scenario: The report of unreferenced tunes

- **WHEN** the operator opens the report
- **THEN** every tune that nothing references is listed

#### Scenario: A tune that is recommended for a psalm

- **WHEN** a tune is recommended for at least one psalm version
- **THEN** it is not listed in the report of unreferenced tunes

#### Scenario: A tune that was only ever sung historically

- **WHEN** a tune has a historical link but no psalm that recommends it
- **THEN** it is not listed in the report of unreferenced tunes

#### Scenario: Reading the report needs an account with the right role

- **WHEN** a visitor without the administrator role opens the report
- **THEN** the visitor is not shown the report

### Requirement: The usage shown on a public page is the usage at the time the page was built

The usage figures shown on a public page SHALL be the figures recorded when the page
was last built, and the site's ordinary redeploy rule applies: a change to the figures
reaches the public pages at the next redeploy, as any other change to the content of
those pages does.

#### Scenario: A change to the usage figures

- **WHEN** a tune is sung in a service after its page was built
- **THEN** the page shows the figure as at the time it was built
- **AND** the figure changes at the next redeploy
