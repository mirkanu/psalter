# changelog/post-categories Specification

## Purpose

TBD - created by archiving change changelog-post-presentation. Update Purpose after archive.

## Requirements

### Requirement: A post is marked Major or Minor

Every post SHALL be marked Major or Minor. The site SHALL refuse to save a
post marked as anything else.

#### Scenario: A post marked Major

- **WHEN** a post is marked Major
- **THEN** it is saved as Major

#### Scenario: A mark that is neither Major nor Minor

- **WHEN** a post is written or edited with a mark that is neither Major nor Minor
- **THEN** the change is refused
- **AND** the post is left as it was

### Requirement: A Major post's description is always shown in full

A Major post's description SHALL always be shown in full, without the
visitor having to ask for it.

#### Scenario: A Major post

- **WHEN** a visitor reads a Major post
- **THEN** its description is shown in full

### Requirement: A Minor post's description is folded away

A Minor post's description SHALL be folded away: the visitor sees none of
it until they ask for it. The visitor SHALL be able to fold it away again.

#### Scenario: A Minor post

- **WHEN** a visitor reads a Minor post
- **THEN** none of its description is shown
- **AND** the visitor can open it

#### Scenario: A Minor post with a single paragraph

- **WHEN** a Minor post's description is one paragraph
- **THEN** none of it is shown
- **AND** the visitor is offered a way of opening it

#### Scenario: A visitor opens a Minor post

- **WHEN** a visitor opens a Minor post
- **THEN** its whole description is shown
- **AND** the visitor can fold it away again

### Requirement: A post written without a mark is Major

Where a post is written without a mark, it SHALL be Major: the visitor
sees the whole description without having to ask for it.

#### Scenario: A post written without a mark

- **WHEN** a post is written with no mark
- **THEN** it is marked Major
