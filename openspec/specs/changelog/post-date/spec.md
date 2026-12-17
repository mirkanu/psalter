# changelog/post-date Specification

## Purpose

TBD - created by archiving change changelog-post-date. Update Purpose after archive.

## Requirements

### Requirement: A post carries the date it was written for

Every changelog post SHALL carry a date, and that date SHALL be the one the
post shows. A post written without a date SHALL be dated the day it was
written.

The date SHALL be a calendar day, and it SHALL read the same for every
visitor: a post dated one day SHALL not show another day to a visitor in
another timezone.

#### Scenario: A post written without a date

- **WHEN** a post is written with no date
- **THEN** it is dated the day it was written

#### Scenario: A post written with a date

- **WHEN** a post is written with a date
- **THEN** it carries that date
- **AND** the date it shows is that day, for every visitor

### Requirement: A post's date can be set and changed by an admin

An admin SHALL be able to set a post's date when writing it, and change it
afterwards. Where an edit leaves the date alone, the post SHALL keep the
date it had.

#### Scenario: The date is changed

- **WHEN** an admin edits a post and gives it a different date
- **THEN** the post carries the new date

#### Scenario: The date is left alone

- **WHEN** an admin edits a post without changing its date
- **THEN** the post keeps the date it had

#### Scenario: A date that is not a date

- **WHEN** a post is written or edited with a date that is not a calendar day
- **THEN** the change is refused
- **AND** the post is left as it was

### Requirement: The posts are in date order

The changelog SHALL list its posts newest first by the date each post
carries, so that a post whose date is changed moves to where that date
belongs.

#### Scenario: A post is moved back in time

- **WHEN** a post's date is changed to an earlier day
- **THEN** the post appears among the posts of that day
