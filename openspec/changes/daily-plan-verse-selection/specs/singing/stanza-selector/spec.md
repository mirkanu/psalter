# Spec Delta

## Purpose

Covers the Stanza Selector — the modal a visitor uses to choose which verses of
a psalm to sing — where it is opened from, what it offers, the preference to stop
seeing it, the onboarding tour's steps about it, and the sing view's page counter.

## MODIFIED Requirements

### Requirement: The Stanza Selector is opened from the top bar's selection label

The sing view's top bar label that names the current selection SHALL open the
Stanza Selector when the visitor taps it, carrying the selection currently in
force so that the visitor can change it.

The selection in force may have been carried as a verse range; the selector
SHALL show the stanzas that range resolves to as the current selection.

#### Scenario: Reopening the selector from the top bar

- **WHEN** a visitor taps the top bar's selection label
- **THEN** the Stanza Selector opens for the psalm being shown
- **AND** the stanzas currently selected are shown as selected

#### Scenario: Changing the selection from the top bar

- **WHEN** a visitor changes the selection in the Stanza Selector opened from the top bar
- **THEN** the psalm is shown with the new selection
- **AND** the label names the new selection

#### Scenario: The selection was carried as a verse range

- **WHEN** the psalm page's URL carries a verse range and the visitor opens the selector from the top bar
- **THEN** the stanzas that range covers are shown as the current selection
