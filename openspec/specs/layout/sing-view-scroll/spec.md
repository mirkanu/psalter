# layout/sing-view-scroll Specification

## Purpose

Covers how the sing view occupies the viewport: the fixed-height region that scrolls its own content, the chrome and gestures that depend on that region, and the iOS Safari URL-bar behaviour that follows from it.

## Requirements

### Requirement: The sing view does not scroll the document
The sing view SHALL present its content in a region of a fixed height that scrolls internally, and the document SHALL NOT scroll on the sing view. The sing view's region SHALL be sized from the dynamic viewport, so that it stays the height of what is left of the screen under the site's chrome.

#### Scenario: A visitor scrolls the sing view
- **WHEN** a visitor scrolls on the sing view
- **THEN** the content inside the notation region moves
- **AND** the document's own scroll distance stays negligible, and the page itself does not move

#### Scenario: A visitor scrolls a listing page
- **WHEN** a visitor scrolls a page that is not the sing view, such as the psalm listing or the tune list
- **THEN** the document scrolls, and the page's own content moves with it

#### Scenario: The sing view's region is measured
- **WHEN** the sing view's viewport behaviour is measured at a phone's width and height
- **THEN** the document's maximum scroll distance on the sing view is a negligible number of pixels
- **AND** the notation region is an element that scrolls its own content

### Requirement: The chrome and gestures that depend on the sing view's region keep working
The sing view's fixed-height region SHALL remain the site's design, because the sticky chrome, the fixed bottom bar, the auto-hiding header and the stanza swipe all depend on it. The sing view's document scroll behaviour SHALL NOT be changed to make the document scroll, and any such change SHALL be a deliberate piece of work in its own right, with the chrome and the gestures reworked and re-tested with it.

#### Scenario: The header hides as the visitor scrolls the notation
- **WHEN** a visitor scrolls the notation inside the sing view
- **THEN** the site's header hides and the region's height grows to take its place
- **AND** the bottom bar stays fixed at the bottom of the screen

#### Scenario: A stanza swipe changes the stanza
- **WHEN** a visitor swipes the notation on the sing view
- **THEN** the sing view moves to the next or previous group of stanzas

#### Scenario: A change to the sing view's scrolling is proposed
- **WHEN** a change is proposed that makes the sing view's document scroll
- **THEN** the sticky chrome, the fixed bottom bar, the auto-hiding header and the stanza swipe are reworked and re-tested as part of that change
- **AND** the change is not made as a side effect of an unrelated fix

### Requirement: The sing view's iOS Safari URL bar stays expanded
iOS Safari collapses its bottom URL bar when the document scrolls. Because the sing view's document does not scroll, the URL bar on the sing view SHALL stay expanded, and the site SHALL NOT attempt to collapse it by making the sing view's document scroll.

#### Scenario: A visitor scrolls the sing view on an iPhone
- **WHEN** a visitor scrolls the notation on the sing view in iOS Safari
- **THEN** the URL bar stays in its expanded form
- **AND** the sing view's content, chrome and gestures work as they do on every other browser

#### Scenario: The behaviour is documented rather than discovered
- **WHEN** the sing view's viewport behaviour is written down
- **THEN** the URL bar's behaviour on the sing view is stated, with the measurement and the reasoning behind it
- **AND** the next person to meet it does not have to re-investigate it

### Requirement: The sing view's region subtracts every piece of chrome above it

The sing view's region SHALL be sized from the dynamic viewport minus the height
of every piece of chrome stacked above it: the site header, the top bar, and
the precenting bar where one is present. The precenting bar's height SHALL be
carried by a CSS custom property that the precenting route sets and every other
page leaves at zero.

A page that does not carry the precenting bar SHALL have the same geometry it
had before this requirement.

#### Scenario: The precenting route stacks a bar above the sing view

- **WHEN** the precenting route's sing view is rendered
- **THEN** the region's bottom is above the fixed bottom bar's top
- **AND** the last line of the lyrics is not covered by that bar

#### Scenario: The document does not scroll on the precenting route

- **WHEN** the precenting route's sing view is measured at a phone's width and height
- **THEN** the document's scroll height does not exceed the viewport's height
- **AND** the region's own scroll height does

#### Scenario: A page without the precenting bar

- **WHEN** a psalm page that is not the precenting route is rendered
- **THEN** its region's geometry is unchanged

#### Scenario: The bar's height is one number

- **WHEN** the precenting bar, the loading skeleton and the layout arithmetic
  are read
- **THEN** they all name the same height for the bar

### Requirement: The region's height is a number the server can read

The height of the precenting bar SHALL be carried in a module that both the
client and the server can import, and the precenting route SHALL write that
number into the sing view's inset.

A server module SHALL NOT import a value across the client boundary: a value
imported from a module marked `'use client'` is a client reference, not the
value, and a reference written into a custom property makes the whole
`calc()` invalid — which leaves the region's height unset and the region grows
to the height of its content.

#### Scenario: The precenting route carries the bar's height

- **WHEN** the precenting route is rendered
- **THEN** the sing view's inset is the bar's height in pixels
- **AND** the sing view's region is the height the arithmetic asks for

#### Scenario: A value is imported across the client boundary

- **WHEN** a server module imports a constant or a hook from a module marked `'use client'`
- **THEN** the check reports it
- **AND** the check fails the build
