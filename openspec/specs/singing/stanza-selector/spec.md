# singing/stanza-selector Specification

## Purpose

Covers the Stanza Selector — the modal a visitor uses to choose which stanzas of
a psalm to sing — where it is opened from, what it offers, the preference to stop
seeing it, the onboarding tour's steps about it, and the sing view's page counter.

## Requirements

### Requirement: The Stanza Selector is opened before a psalm, from the listing

When the visitor taps a psalm number on the psalm listing, the system SHALL open
the Stanza Selector for that psalm before the psalm is opened. The selector SHALL
name the psalm it is choosing stanzas for.

#### Scenario: Tapping a psalm number

- **WHEN** a visitor taps a psalm number on the psalm listing
- **THEN** the Stanza Selector opens for that psalm
- **AND** the psalm itself has not been opened yet

#### Scenario: The selector names the psalm

- **WHEN** the Stanza Selector is open
- **THEN** its title names the psalm whose stanzas are being chosen

#### Scenario: Choosing All opens the psalm

- **WHEN** the visitor chooses All in the Stanza Selector
- **THEN** the psalm opens
- **AND** no selection is in force, so every stanza is shown

#### Scenario: Choosing stanzas opens the psalm with them

- **WHEN** the visitor chooses stanzas in the Stanza Selector
- **THEN** the psalm opens with those stanzas selected

### Requirement: The Stanza Selector is opened from the sing view's psalm picker

The sing view's psalm picker SHALL offer the Stanza Selector, so that a visitor
who navigates to another psalm from within the sing view chooses its stanzas the
same way as from the listing.

#### Scenario: Picking a psalm from the sing view

- **WHEN** a visitor picks a psalm in the sing view's psalm picker
- **THEN** the Stanza Selector opens for that psalm before the psalm is opened

### Requirement: The Stanza Selector is opened from the top bar's selection label

The sing view's top bar label that names the current selection SHALL open the
Stanza Selector when the visitor taps it, carrying the selection currently in
force so that the visitor can change it.

#### Scenario: Reopening the selector from the top bar

- **WHEN** a visitor taps the top bar's selection label
- **THEN** the Stanza Selector opens for the psalm being shown
- **AND** the stanzas currently selected are shown as selected

#### Scenario: Changing the selection from the top bar

- **WHEN** a visitor changes the selection in the Stanza Selector opened from the top bar
- **THEN** the psalm is shown with the new selection
- **AND** the label names the new selection

### Requirement: The Stanza Selector offers a typed verse range

The Stanza Selector SHALL offer a field in which the visitor types a range of
Bible verses. As the visitor types, the system SHALL show which stanzas the
range resolves to, and SHALL offer the selection once the range is understood.

A range that names no verse in the psalm, or that is not a range at all, SHALL be
reported as such, and no selection SHALL be offered for it.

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

### Requirement: The Stanza Selector offers the psalm's stanzas as selectable boxes

The Stanza Selector SHALL list the psalm's stanzas as boxes, each labelled with
the verse range it carries. A visitor SHALL be able to select stanzas one at a
time, and SHALL be able to select a run of stanzas by dragging across the boxes
on a touch screen.

The drag SHALL NOT be triggered by a plain vertical drag over the list, so that
the list can still be scrolled.

#### Scenario: The boxes are labelled

- **WHEN** the Stanza Selector lists a psalm's stanzas
- **THEN** each box is labelled with the verse range that stanza carries

#### Scenario: Selecting one stanza

- **WHEN** a visitor taps one stanza's box
- **THEN** that stanza is selected

#### Scenario: Selecting a run by dragging

- **WHEN** a visitor drags across a run of stanza boxes on a touch screen
- **THEN** every box in the run is selected

#### Scenario: The list still scrolls

- **WHEN** a visitor drags vertically over the list of stanza boxes
- **THEN** the list scrolls
- **AND** no run of stanzas is selected by that drag

### Requirement: The visitor can stop seeing the Stanza Selector

The Stanza Selector SHALL offer a control that stops the selector from opening
before a psalm. The preference SHALL persist for the visitor's browser, and
SHALL be shown in the selector when it is reopened so that the visitor can undo
it.

#### Scenario: Choosing to skip the selector

- **WHEN** a visitor chooses to skip the Stanza Selector in future
- **THEN** tapping a psalm number on the listing opens the psalm directly

#### Scenario: The preference persists

- **WHEN** a visitor has chosen to skip the Stanza Selector and returns to the listing later
- **THEN** tapping a psalm number opens the psalm directly

#### Scenario: Undoing the preference

- **WHEN** the Stanza Selector is reopened from the top bar and the visitor unchecks the skip control
- **THEN** the selector opens before a psalm again

### Requirement: The tour tells the visitor about the Stanza Selector

The onboarding tour SHALL tell the visitor that they can choose which stanzas to
sing. A visitor taking the initial tour SHALL meet the step in it, between the
step that introduces the psalm switcher and the step that introduces the tune.
A visitor who has already taken the initial tour SHALL meet it as a single-step
tour of its own, once.

The step SHALL point at the top bar's selection label, and SHALL say in one
sentence what the visitor can do with it.

#### Scenario: A first-time visitor

- **WHEN** a visitor takes the initial tour
- **THEN** one of its steps is about choosing which stanzas to sing
- **AND** that step comes after the step about the psalm switcher
- **AND** it comes before the step about the tune

#### Scenario: A visitor who has already taken the tour

- **WHEN** a visitor who has already taken the initial tour opens a psalm
- **THEN** the step about choosing stanzas is shown once, on its own

#### Scenario: The step says what to do

- **WHEN** the step about choosing stanzas is shown
- **THEN** it says that the visitor can choose which stanzas to sing
- **AND** it points at the top bar's selection label

### Requirement: The sing view's counter names pages, not stanzas

The sing view's inline staff counter SHALL be labelled as a page counter, because
it counts pages of stanzas and never stanzas. The counter in the bottom bar, the
counter in the renderer's pagination controls and the counter in the floating
page indicator SHALL all use that name.

#### Scenario: The counter is read

- **WHEN** the sing view shows the inline staff's page counter
- **THEN** it reads `Page x/y`
- **AND** it does not read as a count of stanzas

#### Scenario: Every counter agrees

- **WHEN** the inline staff's page counter is shown in more than one place
- **THEN** each of them names pages
