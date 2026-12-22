# Spec Delta

## Purpose

Covers the Stanza Selector — the modal a visitor uses to choose which verses of
a psalm to sing — where it is opened from, what it offers, the preference to stop
seeing it, the onboarding tour's steps about it, and the sing view's page counter.

## MODIFIED Requirements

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

Those controls SHALL NOT take the focus from the field, so that the keyboard
stays open while the visitor types.

Choosing the range SHALL apply the selection and close the selector, which
opens the psalm — the same as the selector's own confirm button.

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

#### Scenario: The keyboard stays open

- **WHEN** a visitor taps the dash or the comma beside the field
- **THEN** the field keeps the focus
- **AND** the keyboard stays open

#### Scenario: Choosing the range opens the psalm

- **WHEN** a visitor chooses the verses a typed range resolves to
- **THEN** the selection is applied
- **AND** the selector closes, and the psalm is opened
