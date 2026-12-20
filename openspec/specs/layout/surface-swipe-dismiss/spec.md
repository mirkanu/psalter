# layout/surface-swipe-dismiss Specification

## Purpose

Covers dismissal of a popup surface by a swipe gesture. The gesture is an addition to the dismissals a surface already has — a button, a backdrop tap, the Escape key — never a replacement for one of them.

## Requirements

### Requirement: A surface can be dismissed by a swipe

A popup surface SHALL be dismissible by a downward swipe on touch devices, in the direction the platform convention uses for a sheet.

#### Scenario: A deliberate downward swipe

- **WHEN** a visitor swipes downward across the surface on a touch device
- **THEN** the surface closes

#### Scenario: The three surfaces

- **WHEN** the swipe dismissal is available
- **THEN** it works on the onboarding tour's bubble, the psalm picker modal and the tune picker modal
- **AND** the same mechanism serves all three

### Requirement: The dismissals that already exist keep working

A surface that can be dismissed by a swipe SHALL remain dismissible by every other means it supported before, and SHALL keep its visible close control.

#### Scenario: The close button

- **WHEN** a visitor uses the surface's close button
- **THEN** the surface closes

#### Scenario: The keyboard

- **WHEN** a visitor presses the Escape key while the surface is open
- **THEN** the surface closes

#### Scenario: The backdrop

- **WHEN** a visitor taps outside a surface that is dismissed by tapping outside
- **THEN** the surface closes

### Requirement: A swipe does not dismiss by accident

A swipe SHALL dismiss a surface only when it is deliberate. A swipe that is too short, too slow, or in a direction other than the dismiss direction SHALL leave the surface open.

#### Scenario: A short swipe

- **WHEN** a visitor swipes across a surface for a shorter distance than the gesture requires
- **THEN** the surface stays open

#### Scenario: A slow swipe

- **WHEN** a visitor swipes across a surface too slowly to be a dismissal
- **THEN** the surface stays open

#### Scenario: A swipe in the wrong direction

- **WHEN** a visitor swipes across a surface upward, or sideways
- **THEN** the surface stays open

### Requirement: Scrolling inside a surface does not dismiss it

A scroll gesture inside a panel that scrolls SHALL scroll the panel and SHALL NOT dismiss the surface.

#### Scenario: Scrolling a long list

- **WHEN** a visitor scrolls a scrollable panel inside a surface
- **THEN** the panel scrolls and the surface stays open

### Requirement: The gesture is touch-only and does not fight the page

The swipe dismissal SHALL apply only on touch devices, and SHALL NOT prevent the page from scrolling normally.

#### Scenario: A device without touch

- **WHEN** a visitor uses a device with no touch input
- **THEN** the swipe dismissal does not apply and the surface's other dismissals are unaffected

#### Scenario: Scrolling the page behind a surface

- **WHEN** a visitor scrolls the page
- **THEN** the page scrolls as it does without the gesture

### Requirement: The dismissal is visible, and the surface says it can be swiped away

A surface that can be dismissed by a swipe SHALL show the platform's grabber — the small centred handle that marks a sheet as draggable — on the devices where the swipe works, and the dismissal SHALL be visible: the surface follows the finger while it is dragged, returns to where it was if the gesture is not completed, and moves away before it closes.

#### Scenario: A surface that can be swiped away

- **WHEN** a visitor is on a touch device and a surface that can be swiped away is open
- **THEN** the surface shows a grabber
- **AND** the surface's close control stays where it was

#### Scenario: A surface with no touch

- **WHEN** a visitor is on a device with no touch
- **THEN** the grabber is not shown
- **AND** the surface's close control is unaffected

#### Scenario: A drag that is let go early

- **WHEN** a visitor drags a surface downwards and lets go before the gesture is complete
- **THEN** the surface returns to where it was
- **AND** the surface stays open

#### Scenario: A completed swipe

- **WHEN** a visitor completes a downward swipe on a surface
- **THEN** the surface moves away before it closes

### Requirement: The gesture does not break the surface's accessibility
Adding a swipe dismissal SHALL NOT reduce a surface's accessibility: focus SHALL still be trapped and restored as before, and the surface SHALL still be dismissible without a gesture.

#### Scenario: Focus is restored on dismissal

- **WHEN** a surface is dismissed by a swipe
- **THEN** focus returns to the element that opened it

#### Scenario: The surface is still operable without a swipe

- **WHEN** a visitor does not use a swipe
- **THEN** every dismissal the surface had before is still available
