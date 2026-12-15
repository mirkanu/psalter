# psalms/full-text-search Specification

## Purpose

Covers what the psalm listing's keyword search finds: every word of a psalm's
text, not only its first line, and what the visitor sees when the match is
deep in the text.

## Requirements

### Requirement: The keyword search covers the whole psalm

A keyword search in the psalm listing SHALL find a psalm when the keyword
appears anywhere in that psalm's text, not only in its first line.

A match that is not in the first line SHALL be shown with a snippet of the
text around the match, so the visitor can see why the psalm was found.

#### Scenario: A word from a later verse

- **WHEN** a visitor searches for a word that appears in a psalm's third verse but not in its first line
- **THEN** that psalm is listed
- **AND** the listing shows a snippet of the text around the match

#### Scenario: A word in the first line

- **WHEN** a visitor searches for a word in a psalm's first line
- **THEN** that psalm is listed
- **AND** it is listed ahead of the psalms that matched deeper in their text

#### Scenario: A word that is in no psalm

- **WHEN** a visitor searches for a word that is in no psalm's text
- **THEN** no psalm is listed
- **AND** the listing says so

### Requirement: A number still means a psalm number

A search that is a number SHALL be treated as a psalm number, and SHALL NOT
be treated as a keyword.

#### Scenario: A number

- **WHEN** a visitor searches for "23"
- **THEN** psalm 23 is listed first
- **AND** the psalms around it are listed in order of closeness

### Requirement: The listing page does not carry the whole text

The psalm listing SHALL NOT carry every psalm's full text to the browser in
order to search it. The full-text matches SHALL come from the server.

#### Scenario: The page's payload

- **WHEN** a visitor opens the psalm listing
- **THEN** the page's data does not include the psalm texts

#### Scenario: A keyword search

- **WHEN** a visitor types a keyword into the listing's search box
- **THEN** the listing asks the server for matches in the psalm texts
- **AND** the local matches (first line, KJV excerpt) are shown without waiting for that answer
