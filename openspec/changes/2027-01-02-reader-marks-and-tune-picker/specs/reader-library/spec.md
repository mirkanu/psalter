# Spec Delta

## ADDED Requirements

### Requirement: The reader's tune rows say what the reader would say

The ⚙ (Gear) menu on a psalm SHALL name the tune the reader keeps, SHALL
offer to change it when the reader keeps none, SHALL let the reader make
their own tune the one in play, and SHALL let them unset the pairing.

#### Scenario: No tune of the reader's own

- **WHEN** a signed-in reader opens the ⚙ menu on a psalm they keep no tune
  of their own for
- **THEN** the menu reads "Change tune"
- **AND** the row is enabled

#### Scenario: A tune of the reader's own

- **WHEN** a signed-in reader opens the ⚙ menu on a psalm they keep a tune
  of their own for
- **THEN** the menu reads "Your tune: " followed by the name of that tune
- **AND** the menu offers "Unset" for the pairing

#### Scenario: The pairing is cleared

- **WHEN** a signed-in reader presses "Unset"
- **THEN** the reader keeps no tune of their own for that psalm
- **AND** the menu offers "Change tune" again

#### Scenario: A visitor who is not signed in

- **WHEN** a visitor who is not signed in opens the ⚙ menu on a psalm
- **THEN** the menu still offers "Change tune"
- **AND** pressing it offers the sign-in prompt
- **AND** nothing is saved

### Requirement: Changing the tune opens the picker

Pressing "Change tune" SHALL open the site's tune picker modal with this
psalm's tunes, and the tune the reader chooses SHALL become the reader's own
tune for that psalm versification and the tune in play.

#### Scenario: The picker opens

- **WHEN** a signed-in reader presses "Change tune"
- **THEN** the tune picker modal opens with this psalm's tunes
- **AND** the ⚙ menu closes

#### Scenario: A tune is chosen

- **WHEN** the reader chooses a tune in the picker
- **THEN** that tune is the reader's own tune for the psalm versification
- **AND** that tune is the one in play

#### Scenario: The picker is closed

- **WHEN** the reader closes the picker without choosing a tune
- **THEN** the reader keeps no tune of their own for that psalm
- **AND** the tune in play is unchanged

### Requirement: The reader can make their own tune the one in play

The ⚙ menu SHALL offer "Make active" when the reader keeps a tune of their
own and that tune is not the one the psalm is playing, and pressing it
SHALL make that tune the one in play. The pairing SHALL be kept.

#### Scenario: The reader's tune is not in play

- **WHEN** a signed-in reader opens the ⚙ menu on a psalm whose tune in play
  is not the tune they keep
- **THEN** the menu offers "Make active", above "Unset"

#### Scenario: The reader's tune is in play

- **WHEN** a signed-in reader opens the ⚙ menu on a psalm whose tune in play
  is the tune they keep
- **THEN** the menu does not offer "Make active"

#### Scenario: The tune is made active

- **WHEN** a signed-in reader presses "Make active"
- **THEN** that tune is the tune in play for that psalm
- **AND** the reader still keeps it
