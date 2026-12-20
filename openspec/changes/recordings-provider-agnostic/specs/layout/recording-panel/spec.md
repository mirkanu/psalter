# Spec Delta

## Purpose

Covers the presentation of a recording that needs more room than the sing view's
mini bar provides — the full-screen surface that holds a 16:9 recording on a phone.

## ADDED Requirements

### Requirement: A recording that does not fit the mini bar is offered in a panel

Where a recording needs more room than the sing view's mini bar provides, the site
SHALL offer it in a recording panel: a surface that holds the recording and is opened
from the mini bar. The mini bar's own shape SHALL NOT change to accommodate it.

#### Scenario: A recording that fits the mini bar

- **WHEN** a visitor is offered a recording that fits the sing view's mini bar
- **THEN** the recording is played in the mini bar
- **AND** no recording panel is opened

#### Scenario: A recording that does not fit the mini bar

- **WHEN** a visitor is offered a recording that does not fit the sing view's mini bar
- **THEN** the mini bar offers it, and opening it shows the recording in a recording panel

#### Scenario: The tune page

- **WHEN** a visitor opens a tune page whose recording does not fit the mini bar
- **THEN** the same recording panel is offered there

### Requirement: The recording panel fits a phone

The recording panel SHALL present the recording at the recording's own aspect ratio,
SHALL fit within the viewport at 390 pixels wide, and SHALL be dismissible by a tap
outside the recording, by the Escape key and by a swipe. It SHALL carry the same
disclaimer about the recording's lyrics that the mini bar carries.

#### Scenario: The panel on a 390 pixel phone

- **WHEN** the recording panel is opened on a 390 pixel wide phone
- **THEN** the whole of the recording is within the viewport
- **AND** the panel can be dismissed

#### Scenario: The panel is dismissed three ways

- **WHEN** the visitor taps outside the recording, presses Escape, or swipes the panel away
- **THEN** the panel closes and the mini bar is as it was

#### Scenario: The lyrics disclaimer

- **WHEN** the recording panel is open
- **THEN** the disclaimer about the recording's lyrics is shown with it

### Requirement: Opening the panel does not disturb the singing

Opening or closing a recording panel SHALL NOT change the sing view's height, its
scroll region, or the visitor's place in the psalm, and SHALL NOT make the sing view's
document scroll.

#### Scenario: The panel opens while the visitor is on a page of stanzas

- **WHEN** the visitor opens a recording panel from the sing view's mini bar
- **THEN** the visitor's place in the psalm is unchanged
- **AND** the sing view's document still does not scroll

#### Scenario: The panel closes

- **WHEN** the visitor closes the recording panel
- **THEN** the sing view is laid out exactly as it was before the panel opened
