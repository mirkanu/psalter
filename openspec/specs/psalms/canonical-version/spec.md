# psalms/canonical-version Specification

## Purpose

Covers how the site resolves a psalm that is published in more than one versification to a single canonical text, and the rule every surface follows when it shows, lists or links a psalm.

## Requirements

### Requirement: A psalm has one canonical versification

The system SHALL resolve a psalm to exactly one canonical versification. The canonical versification is the one the Church has recommended, identified by the word `Recommended` in `psalm_versions.psalter_number` — the only place the recommendation is recorded.

The rule SHALL be total and deterministic: where more than one versification is marked recommended, the one with the lowest version id is canonical; where none is marked, the one with the lowest version id is canonical.

The rule SHALL be implemented once, in one module, and every surface that resolves a psalm to a versification SHALL use it. No surface SHALL choose a versification by version id, by row order, or by any other incidental means.

#### Scenario: A psalm with two versifications, one recommended

- **WHEN** the system resolves a psalm whose versifications are "45 (First Version)" and "45 (Second Version, Recommended)"
- **THEN** the canonical versification is the Second Version
- **AND** its slug is `45b` and its first line is "My heart inditing is…"

#### Scenario: The rule is total

- **WHEN** the system resolves a psalm whose versifications carry no recommendation marker
- **THEN** it resolves to the versification with the lowest version id
- **AND** the resolution is the same on every call

#### Scenario: Every surface agrees

- **WHEN** two different surfaces resolve the same psalm
- **THEN** they resolve it to the same versification

### Requirement: A surface that lists a psalm shows the canonical versification

A surface that presents one entry for a psalm — its first line, its meter, its text — SHALL present the canonical versification's, not whichever versification the query happened to return first.

#### Scenario: The Messianic Psalms listing

- **WHEN** a visitor opens `/explore/messianic`
- **THEN** Psalm 45 is listed with the first line "My heart inditing is…" and the meter SM
- **AND** it is not listed with the first line or meter of the non-recommended versification

#### Scenario: The listing by author

- **WHEN** a visitor opens an author's page
- **THEN** every psalm by that author is listed with its canonical versification's first line and meter

#### Scenario: One psalm, one row

- **WHEN** a surface lists psalms
- **THEN** a psalm with two versifications appears once, not twice

#### Scenario: A search result presents a match, not the psalm

- **WHEN** a search matches a verse of one versification of a psalm
- **THEN** the result shows that versification's own first line, meter and snippet together
- **AND** it does not mix the canonical versification's first line with another versification's snippet

### Requirement: Navigation steps over psalms, not versifications

The prev/next navigation SHALL offer one stop per psalm. The stop for a psalm with two versifications SHALL be its canonical versification. The non-canonical versification SHALL NOT be a navigation stop, and SHALL remain reachable by its own URL.

Psalm 119's verse-range sections are not versifications. They SHALL each remain a navigation stop.

#### Scenario: Stepping past a psalm with two versifications

- **WHEN** a visitor on Psalm 44 presses next
- **THEN** they land on the canonical Psalm 45 (`/psalms/45b`)
- **AND** the non-canonical versification is not a separate stop in the sequence

#### Scenario: The non-canonical versification is still reachable

- **WHEN** a visitor opens `/psalms/45a` directly
- **THEN** the non-recommended versification is shown in full

#### Scenario: Psalm 119's sections are unaffected

- **WHEN** a visitor steps through Psalm 119
- **THEN** they pass through all 22 verse-range sections in order

### Requirement: A bare numeric slug resolves to the canonical versification

A psalm URL without a version letter SHALL resolve to the canonical versification, so that a URL a visitor types, or an outside link points at, lands on the recommended text.

The bare numeric URL SHALL keep working, and SHALL keep rendering that same psalm.

#### Scenario: The bare numeric URL

- **WHEN** a visitor opens `/psalms/45`
- **THEN** the canonical versification of Psalm 45 is shown
- **AND** the same page's canonical versioned URL `/psalms/45b` shows the same text

#### Scenario: A psalm with no versifications is unaffected

- **WHEN** a visitor opens `/psalms/23`
- **THEN** Psalm 23 is shown exactly as it is today
