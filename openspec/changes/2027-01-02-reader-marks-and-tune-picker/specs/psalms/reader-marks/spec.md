# Spec Delta

## ADDED Requirements

### Requirement: The reader's own marks are shown on the psalm listing

The psalm listing SHALL draw a heart on every psalm versification the reader
has marked as a favourite, a note on every versification the reader has
written a note about, and a tune on every versification the reader keeps a
tune of their own for.

#### Scenario: A marked psalm

- **WHEN** a signed-in reader opens the psalm listing
- **THEN** every psalm versification they have marked carries the heart
- **AND** every versification they have written about carries the note
- **AND** every versification they keep a tune for carries the tune

#### Scenario: An unmarked psalm

- **WHEN** a signed-in reader opens the psalm listing
- **THEN** a psalm versification they have marked nothing about carries none
  of the three icons

#### Scenario: A visitor who is not signed in

- **WHEN** a visitor who is not signed in opens the psalm listing
- **THEN** no psalm carries any of the three icons
- **AND** no request is made for them

### Requirement: The marks are fetched in the browser

The marks SHALL be fetched by the browser, from an endpoint that answers the
signed-in reader's own marks and answers 401 to anybody else. Nothing about a
reader SHALL be in the listing's HTML, and the listing's cached page SHALL
not change.

#### Scenario: A signed-in reader

- **WHEN** the psalm listing is open in a browser that has a signed-in
  reader
- **THEN** the browser asks the endpoint for the reader's marks
- **AND** the icons appear when the answer arrives

#### Scenario: The endpoint is refused

- **WHEN** the endpoint answers 401
- **THEN** no mark is shown
- **AND** the listing is otherwise as it was

#### Scenario: The listing's own page

- **WHEN** the psalm listing's HTML is fetched
- **THEN** it holds no mark and no reader's id
- **AND** it is the same page for every reader and for nobody

### Requirement: The marks are options in the Advanced Filters

The Advanced Filters panel of the psalm listing SHALL offer three options —
for the heart, for the note and for the tune — each of which turns that one
kind of mark on and off, and each of which is remembered. The three SHALL be
on by default, and a reader who has not touched them SHALL NOT have the
panel opened for them.

#### Scenario: The options are there

- **WHEN** a reader opens the Advanced Filters panel on the psalm listing
- **THEN** the panel offers the favourites, the notes and the own tunes
- **AND** each of the three is on

#### Scenario: A kind is turned off

- **WHEN** a reader turns the notes off in the Advanced Filters panel
- **THEN** no psalm carries the note
- **AND** the choice is remembered

#### Scenario: Nothing has been touched

- **WHEN** a reader opens the psalm listing and has never touched the
  Advanced Filters panel
- **THEN** the panel is closed
- **AND** the marks are still shown
