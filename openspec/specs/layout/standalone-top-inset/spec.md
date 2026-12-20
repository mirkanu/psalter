# layout/standalone-top-inset Specification

## Purpose

Covers the band at the top of the screen in the iOS installed app: who owns
it, what the site paints there, and how the chrome that stacks below the
site header shares one reserved value.

## Requirements

### Requirement: The installed app's status bar band belongs to iOS

Where the site is running as an installed app on an iPhone, the iOS status
bar band SHALL be drawn by iOS, and the site SHALL NOT paint in it. The site's
own chrome SHALL begin below the band, with no empty strip of the site's
background above it.

#### Scenario: The installed app is opened on an iPhone

- **WHEN** a visitor opens the site from the iOS home screen
- **THEN** the site's header begins below the iOS status bar
- **AND** no strip of the site's own background sits above the header's content

#### Scenario: The header's top edge

- **WHEN** the site header is measured in the installed app
- **THEN** the space reserved above the header's content is the device's safe-area inset, which is none when iOS draws the band itself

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

### Requirement: An overlay is never drawn under the status bar

Where the site draws an overlay — the mobile navigation menu, the psalm
picker, the tune picker — the overlay's own content SHALL start below the
iOS status bar band, so that the first entry of the menu and a modal's
grabber and close button are never hidden by the clock.

#### Scenario: The mobile menu is opened in the installed app

- **WHEN** a visitor opens the navigation menu in the installed app
- **THEN** the menu's first entry is fully visible

#### Scenario: The psalm picker is opened in the installed app

- **WHEN** a visitor opens the psalm picker in the installed app
- **THEN** the picker's grabber and its close button are fully visible

### Requirement: A frosted surface does not blur its own content

Where a surface carries a frosted layer — the sing view's bottom bar, the
recording bar — the blur SHALL be applied to a layer behind the surface's
content, and NOT to the surface that holds the content. On iOS, a blur
applied to the content's own surface also softens that content.

No surface at the TOP of the viewport SHALL be frosted. iOS samples the
backdrop at the scroll boundary, and a frosted surface there renders a soft
smear of the page's top edge.

#### Scenario: The site header in the installed app

- **WHEN** a visitor looks at the site header on an iPhone
- **THEN** the logo and the icons in the header are crisp
- **AND** the top of the header shows no soft smear of the page's edge

#### Scenario: The sing view's chrome in the installed app

- **WHEN** a visitor looks at the sing view's top bar and bottom bar on an iPhone
- **THEN** their text and controls are crisp
- **AND** the top of the sing view's top bar shows no soft smear of the page's edge

### Requirement: The installed app is not blurred at its top edge

Where the site is running as an installed app on an iOS 26 or later device,
the top of the page SHALL NOT be blurred by the platform. iOS draws a
progressive blur over the top of an installed app — about 40pt past the
status bar, at rest — and no status bar style turns it off. The site SHALL
carry a fixed, full-width strip with a background at the top edge, which is
the box the platform looks for; the strip SHALL paint nothing and SHALL NOT
take any taps.

#### Scenario: The installed app is opened on an iOS 26 device

- **WHEN** a visitor opens the site from the iOS home screen on an iOS 26 device
- **THEN** the top of the page, including the site header, is crisp
- **AND** the strip that stops the blur takes no taps

### Requirement: A browser tab is not changed

Where the site is running in a normal browser tab, the space reserved at the
top SHALL be exactly the device's safe-area inset, and no extra space SHALL
be added.

#### Scenario: The site is opened in a browser on a phone

- **WHEN** a visitor opens the site in a browser tab on a phone
- **THEN** the header sits exactly where it does today
- **AND** no additional gap is added above it
