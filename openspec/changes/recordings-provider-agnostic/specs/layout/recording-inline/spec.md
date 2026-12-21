# Spec Delta

## Purpose

Covers how a recording is presented when it is held on the second provider — the
fallback recording, played in the slot the SoundCloud recording occupies.

## ADDED Requirements

### Requirement: The fallback recording is played in the recording's own slot

Where a tune's recording cannot play on the provider it is held on, and the same tune
holds a recording on another provider, the site SHALL play that other recording in
the slot the first recording occupied: the same position in the page, the same
height, and the same surrounding chrome. The site SHALL NOT open a panel, a modal or
any other surface to play it.

#### Scenario: The recording cannot play on its own provider

- **WHEN** a visitor is shown a recording that cannot play, and the tune holds a recording on another provider
- **THEN** that other recording is played in the same slot
- **AND** no panel or modal is opened
- **AND** the lyrics remain visible

#### Scenario: The tune page

- **WHEN** a visitor opens a tune page whose recording cannot play on its own provider
- **THEN** the tune's other recording is played in the same slot on that page

#### Scenario: Every surface that plays a recording

- **WHEN** the site plays a recording in the sing view's mini bar, in the legacy view's always-on embed, in a tune row's inline player, or on the tune page
- **THEN** a fallback recording is played in that same slot on that surface

### Requirement: The fallback keeps the slot's shape and the video's own aspect ratio

The fallback recording SHALL occupy a box of the same height as the recording it
replaces, and its width SHALL follow from the video's own aspect ratio. The slot
SHALL NOT grow to accommodate the video, and the video SHALL NOT be distorted.

#### Scenario: The sing view's mini bar

- **WHEN** the fallback is played in the sing view's mini bar
- **THEN** the mini bar keeps its recording profile
- **AND** the fallback is as tall as the recording it replaces
- **AND** the fallback's width follows the video's aspect ratio

#### Scenario: A generous slot

- **WHEN** the fallback is played in a slot that is taller than the sing view's mini bar
- **THEN** the fallback is as tall as the recording it replaces
- **AND** the video is not stretched

### Requirement: The fallback does not disturb the singing

Playing a fallback recording SHALL NOT change the sing view's height, its scroll
region, or the visitor's place in the psalm, and SHALL NOT make the sing view's
document scroll.

#### Scenario: The fallback replaces a dead recording

- **WHEN** the recording the site would have played cannot play, and the site plays the tune's other recording in its place
- **THEN** the sing view's height is unchanged
- **AND** the visitor's place in the psalm is unchanged
- **AND** the sing view's document still does not scroll

### Requirement: The fallback is not loaded when the recording can play

The site SHALL NOT load the second provider's player while the recording it would
replace can play. The fallback SHALL be mounted only once the recording it replaces
is known to be dead.

#### Scenario: A recording that can play

- **WHEN** a visitor opens a tune whose SoundCloud recording can play
- **THEN** the YouTube player is not loaded
