# Spec Delta

## ADDED Requirements

### Requirement: A reader can mark a psalm as theirs

The system SHALL let a signed-in reader mark a psalm versification as a
favourite and unmark it, and SHALL show the mark in the psalm's own ⚙ (Gear)
menu.

#### Scenario: The reader marks the psalm

- **WHEN** a signed-in reader marks the psalm they are reading
- **THEN** the psalm is marked as the reader's favourite
- **AND** the ⚙ menu shows the mark

#### Scenario: The reader unmarks the psalm

- **WHEN** a signed-in reader unmarks the psalm they are reading
- **THEN** the psalm is no longer marked
- **AND** the ⚙ menu no longer shows the mark

#### Scenario: The psalm is already marked

- **WHEN** a signed-in reader marks a psalm they have already marked
- **THEN** the psalm stays marked
- **AND** the mark is not recorded twice

#### Scenario: A reader who is not signed in

- **WHEN** a visitor who is not signed in reads a psalm
- **THEN** the psalm is not marked for anybody
- **AND** the ⚙ menu offers the marking, and says that signing in is what it
  takes

### Requirement: A reader can mark a tune as theirs

The system SHALL let a signed-in reader mark a tune as a favourite and
unmark it, and SHALL show the mark on the tune's own page.

#### Scenario: The reader marks the tune

- **WHEN** a signed-in reader marks a tune on the tune's page
- **THEN** the tune is marked as the reader's favourite
- **AND** the tune's page shows the mark

#### Scenario: The reader unmarks the tune

- **WHEN** a signed-in reader unmarks the tune on the tune's page
- **THEN** the tune is no longer marked
- **AND** the tune's page no longer shows the mark

### Requirement: A reader can write a note

The system SHALL let a signed-in reader write a note on a psalm
versification and on a tune, SHALL keep the note, and SHALL show it where
the reader wrote it and in the reader's library.

#### Scenario: The reader writes a note on a psalm

- **WHEN** a signed-in reader writes a note on a psalm from the ⚙ menu
- **THEN** the note is kept
- **AND** the ⚙ menu offers the note again next time

#### Scenario: The reader writes a note on a tune

- **WHEN** a signed-in reader writes a note on a tune from the tune's page
- **THEN** the note is kept
- **AND** the tune's page shows the note

#### Scenario: The reader clears the note

- **WHEN** a signed-in reader empties a note and saves it
- **THEN** the note is no longer kept
- **AND** the reader's library no longer shows it

#### Scenario: The note belongs to the reader

- **WHEN** a reader writes a note
- **THEN** no other reader can read it

### Requirement: A reader can keep their own tune for a psalm

The system SHALL let a signed-in reader keep one tune of their own for a
psalm versification, and SHALL replace it when they keep another.

#### Scenario: The reader keeps a tune

- **WHEN** a signed-in reader keeps a tune for the psalm versification they
  are reading
- **THEN** that versification is paired with that tune for that reader

#### Scenario: The reader keeps another tune

- **WHEN** a signed-in reader keeps a different tune for a versification they
  have already paired
- **THEN** the versification is paired with the new tune
- **AND** the old pairing is gone

#### Scenario: The reader stops keeping a tune

- **WHEN** a signed-in reader stops keeping a tune for a versification
- **THEN** that versification is no longer paired for that reader

#### Scenario: The pairing is for the exact versification

- **WHEN** a reader keeps a tune for one versification of a psalm
- **THEN** the other versifications of that psalm are not paired with it

### Requirement: The reader is shown how to keep a pairing

The system SHALL show a signed-in reader a hint, the first time they change
a psalm's tune, that the pairing can be kept in the ⚙ menu.

#### Scenario: The first change

- **WHEN** a signed-in reader changes a psalm's tune for the first time
- **THEN** a hint tells them the pairing can be kept in the ⚙ menu

#### Scenario: A later change

- **WHEN** the same reader changes a psalm's tune again
- **THEN** the hint is not shown again

#### Scenario: A reader who is not signed in

- **WHEN** a visitor who is not signed in changes a psalm's tune
- **THEN** no hint is shown

### Requirement: The reader is asked how they want their psalms to open

The system SHALL ask a signed-in reader, the first time they open a psalm
they have a tune of their own for, whether psalms should open with the
reader's own tune or with the recommended one, SHALL keep the answer, and
SHALL say in the question that it can be changed in the ⚙ menu.

#### Scenario: The question is asked

- **WHEN** a signed-in reader opens a psalm they have a tune of their own
  for, and has not answered the question yet
- **THEN** they are asked whether psalms should open with their own tune or
  with the recommended one
- **AND** the question says it can be changed in the ⚙ menu
- **AND** the question names the tune the reader keeps

#### Scenario: The reader chooses their own tune

- **WHEN** the reader answers that psalms should open with their own tune
- **THEN** psalms they have a tune of their own for open with that tune

#### Scenario: The reader chooses the recommended tune

- **WHEN** the reader answers that psalms should open with the recommended
  tune
- **THEN** psalms they have a tune of their own for open with the
  recommended tune

#### Scenario: The question is asked once

- **WHEN** the same reader opens another psalm they have a tune of their own
  for
- **THEN** the question is not asked again

#### Scenario: The reader dismisses the question

- **WHEN** the reader closes the question without answering it — with the X,
  or with Escape
- **THEN** the question is not asked again
- **AND** the preference is left as it was

#### Scenario: The question is not asked when the pairing is made

- **WHEN** a reader keeps a tune for the psalm they are reading
- **THEN** the question is not asked at that moment
- **AND** it is asked the next time they open a psalm they have a tune of
  their own for

#### Scenario: The answer can be changed

- **WHEN** the reader changes the answer in the ⚙ menu
- **THEN** psalms open the way they have now asked for

### Requirement: The reader's own tune is marked in the tune selector

The system SHALL show a signed-in reader's own tune for the psalm in the
tune selector, marked as the reader's own.

#### Scenario: The reader opens the selector

- **WHEN** a signed-in reader opens the tune selector for a psalm they have a
  tune of their own for
- **THEN** their own tune is shown in the selector
- **AND** it is marked as the reader's own

#### Scenario: There is no pairing

- **WHEN** a reader opens the tune selector for a psalm they have no tune of
  their own for
- **THEN** the selector shows no "Your tune" section

#### Scenario: A reader who is not signed in

- **WHEN** a visitor who is not signed in opens the tune selector
- **THEN** the selector shows no "Your tune" section

### Requirement: The reader can see their library

The system SHALL show a signed-in reader one page holding the psalms and
tunes they have marked, their notes, and their pairings.

#### Scenario: The reader opens their library

- **WHEN** a signed-in reader opens their library
- **THEN** their marked psalms are shown
- **AND** their marked tunes are shown
- **AND** their notes are shown
- **AND** their pairings are shown

#### Scenario: A reader who is not signed in

- **WHEN** a visitor who is not signed in opens their library
- **THEN** they are sent to the sign-in page
- **AND** they are brought back to their library after signing in

#### Scenario: The library is the reader's own

- **WHEN** the reader's library is shown
- **THEN** nothing in it belongs to another reader

### Requirement: The reader's own things are advertised to a visitor who is
### not signed in

The system SHALL show a visitor who is not signed in the same reader rows in
the ⚙ (Gear) menu that a signed-in reader sees, and SHALL say, when one of
them is used, that an account is what it takes, offering the visitor both
signing in and making an account.

#### Scenario: The visitor sees what the site can do

- **WHEN** a visitor who is not signed in opens the ⚙ menu on a psalm
- **THEN** the rows for a favourite, a note and a tune of their own are shown

#### Scenario: The visitor is asked to sign in

- **WHEN** a visitor who is not signed in uses one of those rows
- **THEN** they are told that signing in is what it takes
- **AND** they are offered signing in and making an account
- **AND** nothing is saved

#### Scenario: The visitor is brought back

- **WHEN** the visitor signs in, or makes an account, from that prompt
- **THEN** they are brought back to the page they were on

#### Scenario: The tune page says the same

- **WHEN** a visitor who is not signed in opens a tune's page
- **THEN** the card for a favourite and a note is shown
- **AND** using it says that signing in is what it takes

### Requirement: The reader's library comes before the way out

The system SHALL place the reader's own library in the site's navigation
before the control that signs the reader out, in both the desktop
navigation and the mobile menu.

#### Scenario: A signed-in reader reads the navigation

- **WHEN** a signed-in reader looks at the navigation
- **THEN** "My Psalter" comes before "Log Out"

#### Scenario: A signed-in reader opens the mobile menu

- **WHEN** a signed-in reader opens the navigation on a phone
- **THEN** "My Psalter" comes before "Log Out" there too
