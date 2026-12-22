# Spec Delta

## Purpose

Covers how the sing view occupies the viewport: the fixed-height region that
scrolls its own content, the chrome and gestures that depend on that region, and
the iOS Safari URL-bar behaviour that follows from it.

## ADDED Requirements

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
