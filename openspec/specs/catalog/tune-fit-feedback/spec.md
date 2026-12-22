# tune-fit-feedback Specification

## Purpose

Covers how "this tune does not fit this psalm" is said, recorded against the pair it
is about, told to the congregation, and reviewed.

## Requirements

### Requirement: A report can be made without an account

The site SHALL offer a way to report that a tune does not fit a psalm, to a visitor
who has no account, on the page of the psalm the report is about. The same report
SHALL be offered to a precentor beside a tune in one of their own service sets.

The report SHALL be about a **pair** — a psalm and a tune — and SHALL name the psalm
version when the tune is sung to one particular version.

#### Scenario: A visitor reports from the psalm page

- **WHEN** a visitor is on a psalm page and reports that its recommended tune does not fit
- **THEN** the report is made against that psalm and that tune

#### Scenario: A precentor reports from a service set

- **WHEN** a precentor reports that a tune in one of their service sets does not fit the psalm it is set for
- **THEN** the report is made against that psalm and that tune

#### Scenario: A report about one psalm version

- **WHEN** a visitor reports against a psalm that has more than one version, and says which version they mean
- **THEN** the report records that version

### Requirement: A report is recorded, and it is kept

Every report SHALL be stored with the psalm and tune it names, the psalm version when
one was given, the note the reporter wrote if any, and when it was made. A second
report about the same pair SHALL be kept as a second report, so that the number of
reports is meaningful.

#### Scenario: Two reports about the same pair

- **WHEN** the same psalm-and-tune pair is reported twice
- **THEN** both reports are recorded
- **AND** the pair is shown with two reports against it

#### Scenario: A report with no note

- **WHEN** a report is made without a note
- **THEN** the report is recorded against its pair

### Requirement: A report is refused when it names something the site does not hold

The site SHALL refuse a report that names a psalm or a tune the site does not hold, and
SHALL refuse reports beyond the rate the site accepts, so that the store of reports
cannot be filled by a script.

#### Scenario: A report naming a psalm the site does not hold

- **WHEN** a report names a psalm the site does not hold
- **THEN** the report is refused
- **AND** nothing is recorded

#### Scenario: A report naming a tune the site does not hold

- **WHEN** a report names a tune the site does not hold
- **THEN** the report is refused
- **AND** nothing is recorded

#### Scenario: Too many reports from one place

- **WHEN** more reports arrive from one place than the site accepts in a minute
- **THEN** the further reports are refused

### Requirement: The congregation is told of a report

The site SHALL email the operator the first time a report is made, naming the psalm,
the tune and the note if there was one, so that a report is acted on rather than
filed.

The email SHALL go to the one address the site's operator mail uses — and to no other
recipient, and to no list.

#### Scenario: The first report about a pair

- **WHEN** a report is made and no report about that pair has been made before
- **THEN** the operator is emailed
- **AND** the email names the psalm, the tune and the note if there was one

#### Scenario: A later report about the same pair

- **WHEN** a second report is made about a pair that has already been reported
- **THEN** the operator is emailed about that report too
- **AND** the first report is not changed or lost

#### Scenario: Only one recipient

- **WHEN** a report is made
- **THEN** the email has exactly one recipient
- **AND** that recipient is the address the site's other operator mail uses

### Requirement: The reports are reviewable by pair

The site SHALL offer the operator a place to read the reports, grouped by the
psalm-and-tune pair they are about, showing how many reports each pair has, so that a
revision can be made on the pairs that are reported most.

#### Scenario: The reports are read by pair

- **WHEN** the operator opens the place the reports are read
- **THEN** each psalm-and-tune pair is listed once
- **AND** the number of reports against each pair is shown

#### Scenario: A pair with many reports

- **WHEN** one pair has more reports than another
- **THEN** the pairs are ordered so that the one reported most is seen first

#### Scenario: Reading the reports needs an account with the right role

- **WHEN** a visitor without the administrator role opens the place the reports are read
- **THEN** the visitor is not shown the reports
