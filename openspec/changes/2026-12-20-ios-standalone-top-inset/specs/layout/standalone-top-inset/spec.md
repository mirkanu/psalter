# Spec Delta

## Purpose

Covers how much space the site reserves at the top of the screen, how that
differs when the site runs as an installed app on an iPhone, and how the
chrome that stacks below the site header shares that one reserved value.

## ADDED Requirements

### Requirement: The installed app keeps its content clear of the iOS status bar

Where the site is running as an installed app on an iPhone, the site's top
chrome SHALL be placed clear of the iOS status bar. The space reserved at the
top SHALL be at least the height of an iOS status bar, plus a small gap, so
that no site content sits against the clock.

#### Scenario: The installed app is opened on an iPhone

- **WHEN** a visitor opens the site from the iOS home screen and the app's top chrome is shown
- **THEN** the site's header content begins below the iOS status bar
- **AND** there is a visible gap between the status bar and the header's content

#### Scenario: The device reports no safe-area inset

- **WHEN** the installed app runs on a device where the environment reports no top inset
- **THEN** the space reserved at the top is still at least the height of an iOS status bar

### Requirement: The reserved space is decided before the first paint

The reserved space SHALL be in place when the site header is first drawn, so
that the header does not move down after it appears.

#### Scenario: The installed app is opened cold

- **WHEN** a visitor opens the installed app from cold, with no page already in memory
- **THEN** the header's content is already clear of the status bar on the first painted frame

### Requirement: The chrome below the header shares one reserved value

Every piece of chrome that stacks below the site header SHALL be positioned
from the same reserved top value: the sing view's top bar, the sing view's
own region height, and the loading placeholders. The chrome SHALL NOT overlap
the site header, and the sing view's region SHALL NOT be cut short.

#### Scenario: The sing view is scrolled in the installed app

- **WHEN** a visitor scrolls the sing view in the installed app
- **THEN** the sing view's top bar is fully visible below the site header
- **AND** no part of it is hidden behind the site header

#### Scenario: The sing view's region is sized in the installed app

- **WHEN** the sing view is shown in the installed app
- **THEN** the sing view's region is the height of the screen less the site header, the top bar and the reserved top space

### Requirement: A browser tab is not changed

Where the site is running in a normal browser tab, the space reserved at the
top SHALL be exactly the device's safe-area inset, and no extra space SHALL
be added.

#### Scenario: The site is opened in a browser on a phone

- **WHEN** a visitor opens the site in a browser tab on a phone
- **THEN** the header sits exactly where it does today
- **AND** no additional gap is added above it
