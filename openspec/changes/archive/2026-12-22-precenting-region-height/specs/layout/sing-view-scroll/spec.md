# Spec Delta

## Purpose

Covers how the sing view occupies the viewport: the fixed-height region that
scrolls its own content, the chrome and gestures that depend on that region,
and the iOS Safari URL-bar behaviour that follows from it.

## ADDED Requirements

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
