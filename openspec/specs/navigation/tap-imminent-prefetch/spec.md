# navigation/tap-imminent-prefetch Specification

## Purpose

Covers the requirement that the psalter warms the navigation target a visitor has signalled intent for, at the moment of the signal — so that the common "tap a psalm tile" transition is as fast as it was before link prefetch was switched off, without bringing back the prefetch storm that switching it off removed.

Two failure modes are covered, and they are opposite ends of the same axis:

- **No prefetch.** The payload for the target route is fetched when the navigation commits, and the visitor waits for it. This is what PR #149 left behind: the listing → psalm tap measured 140 ms against a 93 ms baseline.
- **Speculative prefetch.** Payloads for targets the visitor has not chosen are fetched in advance, so the browser issues a burst of requests on page load. This is what PR #149 removed: the psalm listing issued 213 route-payload requests covering 53 pages, all at once, all at the origin.

The requirement is the middle: exactly one target, prefetched because the visitor asked for it.

## Requirements

### Requirement: A signalled navigation target is prefetched before the navigation commits

When a visitor signals intent for a single navigation target — by pressing a pointer on it, or by moving keyboard focus to it — the system SHALL begin a prefetch for that target's route payload, and SHALL begin it at the moment of the signal rather than at page load.

The prefetch SHALL NOT prevent, delay or alter the navigation that follows it. The visitor's action SHALL result in the same navigation, at the same place, with the same result, whether or not the prefetch succeeded.

#### Scenario: Touching a psalm tile on the listing

- **WHEN** a visitor presses a psalm tile on the psalm listing
- **THEN** a prefetch for that psalm's route payload is issued
- **AND** the navigation to that psalm proceeds as it would have without the prefetch

#### Scenario: The prefetched payload serves the navigation

- **WHEN** the prefetch for a target has completed before the visitor's navigation commits
- **THEN** the navigation does not issue a second request for the same route payload

#### Scenario: A prefetch that fails does not break the navigation

- **WHEN** the prefetch for a target fails, times out or is rejected
- **THEN** the navigation to the target still happens
- **AND** no error is shown to the visitor

#### Scenario: Keyboard intent

- **WHEN** a visitor moves keyboard focus to a psalm tile
- **THEN** a prefetch for that tile's route payload is issued

### Requirement: Only the signalled target is prefetched

The system SHALL NOT prefetch a navigation target that the visitor has not signalled intent for. Rendering a page SHALL NOT by itself cause a navigation target to be prefetched.

#### Scenario: Listing load issues no prefetches

- **WHEN** the psalm listing has finished rendering
- **THEN** the browser has issued no route-payload request for any psalm on that listing

#### Scenario: One signal, one prefetch

- **WHEN** a visitor presses one psalm tile
- **THEN** one prefetch is issued, for that tile's route only
- **AND** no other route's payload is requested
- **AND** the navigation reuses that payload rather than requesting it again

#### Scenario: Repeating the signal does not multiply requests

- **WHEN** a visitor presses and releases the same tile, then presses it again
- **THEN** the route payload for that tile is not fetched more than once

### Requirement: A target that will not be visited is not prefetched

The system SHALL NOT prefetch a route for an action that does not lead to that route. A selection that only records a value — choosing a psalm to add to a precenting set, choosing a psalm to close a picker — SHALL NOT prefetch the psalm's page.

#### Scenario: Selecting a psalm to add to a precenting set

- **WHEN** a visitor selects a psalm in the modal picker's "add to set" mode
- **THEN** no route payload is prefetched, because that selection does not navigate

#### Scenario: Selecting a psalm that navigates

- **WHEN** a visitor selects a psalm in the modal picker's navigate mode
- **THEN** the route payload for that psalm's page is prefetched

### Requirement: The prefetch is invisible to the visitor

The prefetch SHALL NOT change what the visitor sees. It SHALL NOT add a visible loading state, shift the layout, change the destination, or alter the page the visitor lands on.

#### Scenario: The listing looks the same with and without the prefetch

- **WHEN** a visitor loads the psalm listing
- **THEN** the listing renders identically to a build without the tap-imminent prefetch

### Requirement: The primitive is a single reusable unit

The tap-imminent prefetch SHALL be implemented as one reusable unit rather than as logic duplicated per transition, so that the psalm tile grid, the modal psalm picker and the precenting navigation can all use the same mechanism.

#### Scenario: One implementation, several call sites

- **WHEN** the psalm tile grid and the modal psalm picker both prefetch on intent
- **THEN** both obtain that behaviour from the same unit

### Requirement: A tile that opens the Stanza Selector warms what the selector needs

When a psalm tile's tap opens the Stanza Selector rather than the psalm itself, the system SHALL warm both the psalm's route payload — because the selector's All option opens that psalm — and the data the selector needs to list that psalm's stanzas. Neither prefetch SHALL be issued at page load, and neither SHALL be issued for a psalm the visitor has not signalled intent for.

#### Scenario: The selector's data is ready when the selector opens

- **WHEN** a visitor presses a psalm tile that opens the Stanza Selector
- **THEN** the data for that psalm's stanzas has been requested
- **AND** the selector opens without waiting for a further request

#### Scenario: The psalm's payload is still warmed

- **WHEN** a visitor presses a psalm tile that opens the Stanza Selector
- **THEN** a prefetch for that psalm's route payload is issued
- **AND** choosing All in the selector opens the psalm from the warmed payload

#### Scenario: Listing load warms nothing

- **WHEN** the psalm listing has finished rendering
- **THEN** no stanza data has been requested for any psalm on the listing
