# Spec Delta

## Purpose

Covers the requirement that the psalter warms the navigation target a visitor has
signalled intent for, at the moment of the signal — so that the common "tap a
psalm tile" transition is as fast as it was before link prefetch was switched
off, without bringing back the prefetch storm that switching it off removed.

## ADDED Requirements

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
