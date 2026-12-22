# tune-usage Specification

## Purpose

Covers the tunes nothing references — the ones no psalm recommends, no service sang and
no historical link names — so that a tune nothing uses is visible rather than merely
present, and the question of whether it belongs to the congregation's psalter can be
asked of a list.

> **Withdrawn on the operator's word (2026-12-21).** This capability originally also
> carried the usage figures on the public pages — how many recorded services sang a tune
> and how many precentors chose it, on the tune's own page and in the tune list. They
> were built, verified and deployed to the preview, and the operator then asked for them
> to be removed ("Used in 25 recorded services" and the list's Usage column): the figures
> say little to a visitor and clutter the page. The public half of the capability is
> therefore withdrawn, and only the operator's report of the tunes nothing references
> remains. The query behind the figures (`src/db/queries/tune-usage.ts`) stays — the
> report reads it.

## Requirements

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

#### Scenario: The report changes nothing

- **WHEN** the operator opens the report
- **THEN** it offers no way to delete, retire or hide a tune
