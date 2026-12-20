# navigation/breadcrumbs Specification

## Purpose

Covers the breadcrumb trail on the psalter's section and detail pages: where the visitor is, how they step back up, and what search engines and assistive technology are told about the path.

## Requirements

### Requirement: Section and detail pages carry a breadcrumb trail

A visitor on a section page or a detail page SHALL be able to see a trail naming the pages above the one they are on. Every crumb except the last SHALL be a link to that page; the last crumb SHALL name the current page and SHALL NOT be a link.

#### Scenario: A section page

- **WHEN** a visitor is on a section page such as `/tunes`
- **THEN** the trail reads `Home / Tunes`
- **AND** `Home` is a link to the home page and `Tunes` is not a link

#### Scenario: A detail page

- **WHEN** a visitor is on a tune page such as `/tunes/beatitudo`
- **THEN** the trail reads `Home / Tunes / Beatitudo`
- **AND** only the last crumb is not a link

#### Scenario: The trail is present on every section and detail page

- **WHEN** a visitor opens a section page or a detail page
- **THEN** the trail is present on it
- **AND** the sing view, which has its own fixed chrome, is not given one

### Requirement: The trail fits a phone without costing a request

The trail SHALL fit the width of a 390 pixel phone, either by truncating or by collapsing, and SHALL NOT add a network request or shift the layout of the page when it appears.

#### Scenario: A long trail on a phone

- **WHEN** the trail is shown on a 390 pixel wide viewport
- **THEN** the trail fits within the viewport
- **AND** an over-long trail is truncated or collapsed rather than wrapped or clipped

#### Scenario: The trail costs nothing

- **WHEN** the trail is rendered
- **THEN** it issues no request of its own
- **AND** the page's layout does not shift when it is added

### Requirement: The trail is described in structured data

A page that carries a trail SHALL emit a `BreadcrumbList` describing the same path, with the same order and the same pages.

#### Scenario: A page with a trail

- **WHEN** a page carrying a trail is requested
- **THEN** the page's structured data contains a `BreadcrumbList` whose items are the trail's pages, in order
- **AND** the last item names the current page
