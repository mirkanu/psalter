# Spec Delta

## Purpose

Covers the Stanza Selector — the modal a visitor uses to choose which verses of
a psalm to sing — where it is opened from, what it offers, the preference to stop
seeing it, the onboarding tour's steps about it, and the sing view's page counter.

## RENAMED Requirements

- FROM: `### Requirement: The Stanza Selector offers the psalm's stanzas as selectable boxes`
- TO: `### Requirement: The Stanza Selector offers the psalm's verses as selectable boxes`

## MODIFIED Requirements

### Requirement: The Stanza Selector is opened before a psalm, from the listing

When the visitor taps a psalm number on the psalm listing, the system SHALL open
the Stanza Selector for that psalm before the psalm is opened. The selector SHALL
name the psalm it is choosing verses for, and SHALL say "verses" rather than
"stanzas": a verse is what the visitor knows, and a stanza is the model's word.

#### Scenario: Tapping a psalm number

- **WHEN** a visitor taps a psalm number on the psalm listing
- **THEN** the Stanza Selector opens for that psalm
- **AND** the psalm itself has not been opened yet

#### Scenario: The selector names the psalm

- **WHEN** the Stanza Selector is open
- **THEN** its title names the psalm whose verses are being chosen
- **AND** the title says "verses"

#### Scenario: Choosing All opens the psalm

- **WHEN** the visitor chooses All in the Stanza Selector
- **THEN** the psalm opens
- **AND** no selection is in force, so every verse is shown

#### Scenario: Choosing stanzas opens the psalm with them

- **WHEN** the visitor chooses verses in the Stanza Selector
- **THEN** the psalm opens with those verses selected

### Requirement: The Stanza Selector offers a typed verse range

The Stanza Selector SHALL offer a field in which the visitor types a range of
Bible verses. As the visitor types, the system SHALL show which stanzas the
range resolves to, and SHALL offer the selection once the range is understood.

A range that names no verse in the psalm, or that is not a range at all, SHALL be
reported as such, and no selection SHALL be offered for it.

The field SHALL accept a list of ranges separated by commas, and SHALL resolve to
the union of what each range covers.

The field's keypad SHALL be numeric, and the dash and the comma SHALL be
offered as controls beside the field, so that a range and a list of ranges can
both be entered on a device whose keypad has neither character.

#### Scenario: A range that is understood

- **WHEN** a visitor types a verse range that matches verses in the psalm
- **THEN** the stanzas the range resolves to are shown
- **AND** the visitor can choose that selection

#### Scenario: A range that matches nothing

- **WHEN** a visitor types a range that matches no verse in the psalm
- **THEN** the system says the range names no verse in this psalm
- **AND** no selection is offered

#### Scenario: Text that is not a range

- **WHEN** a visitor types something that is not a verse range
- **THEN** the system says the range is not understood
- **AND** no selection is offered

#### Scenario: A list of ranges

- **WHEN** a visitor types two or more ranges separated by commas
- **THEN** the system shows the stanzas every one of them covers

#### Scenario: The range can be typed on a numeric keypad

- **WHEN** a visitor opens the verse-range field on a device whose keypad is numeric
- **THEN** the dash and the comma are offered as controls beside the field
- **AND** tapping either inserts that character into the field

### Requirement: The Stanza Selector offers the psalm's verses as selectable boxes

The Stanza Selector SHALL list the psalm's verses as boxes, each labelled with
the bare verse range it carries — `1a`, `1b-2` — and the grid SHALL be headed
"Verses". A visitor SHALL be able to select verses one at a time, and SHALL be
able to select a run of them by holding and swiping across the boxes.

A hold-and-swipe SHALL select every verse between the first box and the last one
swiped, and not only the boxes the finger happened to cross.

The gesture SHALL always be explained, whether or not a swipe has started.

A swipe to dismiss SHALL NOT be triggered by a gesture that starts inside the
box list, so that the list owns its own gestures.

The modal SHALL offer the verse-range field's controls and the grid within a
scrolling body, and SHALL keep its footer in place.

While the verses are loading, the grid SHALL show placeholder boxes.

#### Scenario: The boxes are labelled

- **WHEN** the Stanza Selector lists a psalm's verses
- **THEN** each box is labelled with the bare verse range that stanza carries
- **AND** the grid is headed "Verses"

#### Scenario: Selecting one stanza

- **WHEN** a visitor taps one box
- **THEN** that verse is selected

#### Scenario: Selecting a run by dragging

- **WHEN** a visitor holds on a box and swipes to another box
- **THEN** every box between the first and the last is selected
- **AND** a box the finger skipped over is selected too

#### Scenario: The list still scrolls

- **WHEN** a visitor drags vertically over the list of boxes
- **THEN** the list scrolls
- **AND** no run of verses is selected by that drag

#### Scenario: The gesture is explained

- **WHEN** the Stanza Selector is open
- **THEN** the grid is accompanied by the instruction to hold and swipe to
  select a range

#### Scenario: A swipe inside the grid does not dismiss the modal

- **WHEN** a visitor holds on a box and swipes
- **THEN** the modal stays open

#### Scenario: A psalm with many verses

- **WHEN** the Stanza Selector lists a psalm with more verses than fit
- **THEN** the body scrolls
- **AND** the footer is still reachable at the bottom of the modal

#### Scenario: The verses are loading

- **WHEN** the Stanza Selector is open and the verse labels are still being fetched
- **THEN** the grid shows placeholder boxes
- **AND** the modal does not look empty

### Requirement: The tour tells the visitor about the Stanza Selector

The onboarding tour SHALL tell the visitor that they can choose which verses to
sing. A visitor taking the initial tour SHALL meet the step in it, between the
step that introduces the psalm switcher and the step that introduces the tune.
A visitor who has already taken the initial tour SHALL meet it as a single-step
tour of its own, once.

The step SHALL point at the top bar's selection label, and SHALL say in one
sentence what the visitor can do with it.

#### Scenario: A first-time visitor

- **WHEN** a visitor takes the initial tour
- **THEN** one of its steps is about choosing which verses to sing
- **AND** that step comes after the step about the psalm switcher
- **AND** it comes before the step about the tune

#### Scenario: A visitor who has already taken the tour

- **WHEN** a visitor who has already taken the initial tour opens a psalm
- **THEN** the step about choosing verses is shown once, on its own

#### Scenario: The step says what to do

- **WHEN** the step about choosing verses is shown
- **THEN** it says that the visitor can choose which verses to sing
- **AND** it points at the top bar's selection label
