# singing/note-highlight Specification

## Purpose

Covers which note is marked on the staff while the site's own digital player
plays, so that a visitor singing from the screen can see the note they are
about to sing.

## ADDED Requirements

### Requirement: The note being played is marked on the visible staff

When the site's own digital player plays a tune in the sing view, and the
sing view is showing a live staff for that tune, the note that is sounding
SHALL be marked on that staff.

The mark SHALL be the one the site's own player already draws — the same
highlight, so that the two places a visitor can hear the tune look the same.

#### Scenario: The digital player plays in the sing view

- **WHEN** a visitor plays the digital player in the sing view while the staff is shown
- **THEN** the note that is sounding is marked on the staff
- **AND** the mark moves as the tune goes on

#### Scenario: The player is stopped

- **WHEN** the digital player is stopped or the tune ends
- **THEN** the mark is removed from the staff

### Requirement: Only a staff that corresponds to the sound is marked

The site SHALL mark a staff only where the staff shows the same notes, in the
same order, as the sound being played. Where it cannot tell that they
correspond — because the staff shows a different number of notes — the site
SHALL NOT mark anything, rather than mark a note that is not the one playing.

A view that shows a scan of the printed page rather than live notation SHALL
NOT be marked, because a scan cannot carry a mark.

#### Scenario: A scan of the printed page

- **WHEN** the sing view shows the scanned page of a tune
- **THEN** no note is marked
- **AND** nothing on the page changes

#### Scenario: A staff that does not correspond to the sound

- **WHEN** the staff on screen does not show the same notes as the sound being played
- **THEN** no note is marked

### Requirement: The mark follows the sound, not the printed key

The Key control SHALL change the sound only, as it always has; it SHALL NOT
move the notation. The mark SHALL still point at the note being played, since
changing the key does not change the order of the notes.

#### Scenario: The Key control is changed while the tune plays

- **WHEN** a visitor changes the Key while the digital player is playing
- **THEN** the sound moves to the new key
- **AND** the notation on the staff does not move
- **AND** the mark stays on the note that is sounding
