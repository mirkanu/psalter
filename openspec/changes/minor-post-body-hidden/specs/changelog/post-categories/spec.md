## MODIFIED Requirements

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
