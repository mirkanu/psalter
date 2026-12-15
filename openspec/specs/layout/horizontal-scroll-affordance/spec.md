# layout/horizontal-scroll-affordance Specification

## Purpose

Covers how the site tells a visitor on a phone that a strip of content is
meant to be read sideways. Content that continues off-screen must read as
"there is more" rather than "this is missing".

## Requirements

### Requirement: Horizontal overflow is announced

Where a row of items is read horizontally on a phone — a tab strip, a chip row
— and it does not fit the screen, the site SHALL show that it continues — an
edge fade at the trailing edge, and a short "swipe for more" hint.

The cue SHALL appear only while there is content beyond the edge, and SHALL
disappear once the strip has been scrolled to its end or once everything fits.

#### Scenario: A tab strip that does not fit

- **WHEN** a visitor opens a page whose tab strip is wider than the phone screen
- **THEN** the trailing edge of the strip is faded
- **AND** a short hint says that the strip can be swiped

#### Scenario: A control cluster in a fixed-height bar

- **WHEN** a control cluster scrolls inside a bar of a fixed height
- **THEN** no hint is added to it, because the bar's height cannot change

#### Scenario: A chip row

- **WHEN** a visitor opens a page whose row of filter chips is wider than the phone screen
- **THEN** the trailing edge of the row is faded
- **AND** a short hint says that the row can be swiped

#### Scenario: A strip that fits

- **WHEN** a visitor opens the same page on a screen wide enough for the whole strip
- **THEN** no fade and no hint are shown

#### Scenario: The strip has been scrolled to its end

- **WHEN** the visitor has swiped the strip to its last item
- **THEN** the fade and the hint are gone

### Requirement: The cue does not hide the content

The cue SHALL NOT cover the content it describes, and SHALL NOT change the
layout at widths where the content fits.

#### Scenario: A phone

- **WHEN** a visitor views a horizontally scrolling strip at 390 px
- **THEN** every item remains readable
- **AND** the hint sits in the page's own space, not on top of an item

#### Scenario: A tablet and a desktop

- **WHEN** a visitor views the same page at 768 px and at 1440 px
- **THEN** the layout is unchanged from its current behaviour
