# deploy/browser-cache-revalidation Specification

## Purpose

Covers the requirement that a visitor's browser does not serve a cached copy of a psalter document that was produced by a build other than the one currently live on the server.

The psalter's canonical zone is the `cprc.co.uk` zone, which also carries the congregation's mail and hosting on other hostnames. Every cache rule the psalter owns is therefore scoped to the `psalter.cprc.co.uk` hostname, and the browser caching behaviour of that hostname is changed without touching any other hostname on the zone.

## Requirements

### Requirement: A cached document is revalidated before it is used

The browser SHALL NOT use a cached copy of a psalter document without first checking with the server that the copy it holds is still the current one. The browser's copy of a document SHALL therefore not outlive the build that produced it.

#### Scenario: A visitor returns after a deploy

- **WHEN** a visitor who loaded a psalter document before a deploy returns to it
- **THEN** the browser checks with the server before using its cached copy
- **AND** the copy it uses is the one the server currently serves

#### Scenario: The browser's cached document predates the deploy

- **WHEN** a browser holds a document from a build that is no longer live
- **THEN** that document is not served to the visitor as-is

### Requirement: The edge cache is not shortened by this

The change SHALL NOT shorten the time the edge holds a psalter document. The edge's copy is invalidated by the deploy-time purge, which runs after the server is restarted on the new build; the browser's copy is invalidated by revalidation, because the edge purge cannot reach into a visitor's browser.

#### Scenario: The edge keeps its warm path

- **WHEN** a psalter document has been requested and is held at the edge
- **THEN** the edge continues to hold it for the same period it did before

### Requirement: Only the public psalter routes are affected

The change SHALL apply only to the public, cacheable psalter routes. The per-user precenting view SHALL continue to be excluded from caching, and no other hostname on the zone SHALL be affected.

#### Scenario: The precenting view stays uncached

- **WHEN** a precenting page is requested
- **THEN** it is neither cached at the edge nor in the browser

#### Scenario: Another project on the zone is untouched

- **WHEN** the rule for the psalter is changed
- **THEN** no rule for any other hostname on the zone is changed

#### Scenario: The change is confined to the psalter's own rules

- **WHEN** the browser caching behaviour of a psalter route is changed
- **THEN** no rule that does not match the psalter hostname is modified
