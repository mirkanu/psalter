# Spec Delta

## Purpose

Covers what changing the sing view's view does to the visitor's place in the
psalm, and what the onboarding tour tells the visitor about it.

## MODIFIED Requirements

### Requirement: Changing the view keeps the visitor's place
Changing the sing view's view SHALL keep the visitor's place in the psalm. A view that shows the whole psalm SHALL show every verse of what is being shown, and a view that paginates the psalm into groups of stanzas SHALL return the visitor to the group of stanzas they were on when they come back to it. Where a selection of stanzas is in force, the whole psalm means the selected stanzas, and the place kept is a place within the selection.

#### Scenario: The visitor switches to a view that shows the whole psalm
- **WHEN** a visitor who is on a group of stanzas changes the view to one that shows the whole psalm
- **THEN** every verse of the psalm is shown
- **AND** no position is displayed, because there is nothing to navigate between

#### Scenario: The visitor switches back
- **WHEN** a visitor who is on a group of stanzas changes the view back to the view that paginates
- **THEN** the group of stanzas they were on is the one they are shown

#### Scenario: The behaviour is the same for every view
- **WHEN** a visitor changes between any two views
- **THEN** the place they were on is the place they return to
- **AND** no view resets the position and no view moves it to a different place without the visitor's own navigation

#### Scenario: The behaviour is measured rather than assumed
- **WHEN** the view-change behaviour is checked
- **THEN** the position before the change and the position after switching back are the same

#### Scenario: A selection is in force
- **WHEN** a selection of stanzas is in force and the visitor changes the view to one that shows the whole psalm
- **THEN** every verse of the selected stanzas is shown
- **AND** no verse outside the selection is shown

#### Scenario: A selection is in force and the visitor switches back
- **WHEN** a selection of stanzas is in force and the visitor changes the view back to the view that paginates
- **THEN** the group of stanzas they were on is the one they are shown
- **AND** that group is a group of the selected stanzas
