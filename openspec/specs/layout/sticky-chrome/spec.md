# layout/sticky-chrome Specification

## Purpose

Covers how the site's sticky chrome is positioned: the site header, the
search-and-filter bars, and the header row of a scrolling table. They are read
one after another on a phone, so they must stack without overlapping and
without leaving a gap.

## Requirements

### Requirement: Sticky chrome shares one measured offset

Where two or more pieces of the page's chrome stick to the top of the
viewport, they SHALL be positioned from the same measured value — the site's
live header height — so that they stack in the order they appear, each
directly below the one above it.

The offset SHALL be measured from the rendered header, not assumed, because a
notched phone's header is taller than a plain one.

#### Scenario: A phone with a safe-area inset

- **WHEN** a visitor scrolls a page with a sticky filter bar on a device whose header is taller than the plain header
- **THEN** the filter bar is visible directly below the site header
- **AND** the table's header row is visible directly below the filter bar
- **AND** no table row shows through a gap between the filter bar and the header row

#### Scenario: A device whose header is the plain height

- **WHEN** a visitor scrolls the same page on a device with no safe-area inset
- **THEN** the filter bar and the table's header row sit exactly as they do on such a device today

### Requirement: A sticky offset is measured before the first paint

The measured offset SHALL be applied before the page's first paint, so a
visitor never sees the chrome in the wrong place and never sees it jump.

#### Scenario: The page is loaded and scrolled immediately

- **WHEN** a visitor loads the page and scrolls straight away
- **THEN** the filter bar and the header row are already in their correct places
- **AND** neither of them moves afterwards
