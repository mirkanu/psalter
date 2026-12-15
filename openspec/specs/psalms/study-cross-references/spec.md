# psalms/study-cross-references Specification

## Purpose

Covers what the Study tab's cross-references show for a psalm's verses.

## Requirements

### Requirement: The cross-references show cross-references

The Study tab's cross-references section SHALL list, for each verse, the
topics and doctrines that apply to that verse. It SHALL NOT list a topic
that only restates what the page is about — a topic named "Psalms" applies
to every verse of every psalm, and says nothing about that verse.

#### Scenario: A verse whose only topic is "Psalms"

- **WHEN** a visitor opens the cross-references for a psalm
- **AND** a verse carries no topic other than "Psalms"
- **THEN** that verse is not listed with a "Psalms" chip

#### Scenario: A verse with real cross-references

- **WHEN** a verse carries the topic "Praise"
- **THEN** the cross-references list "Praise"
- **AND** they do not list "Psalms"

#### Scenario: A verse with a doctrine

- **WHEN** a verse carries a doctrine
- **THEN** the cross-references list the doctrine
- **AND** they do not list "Psalms"

#### Scenario: Every verse is only about psalms

- **WHEN** every verse of a psalm carries only the topic "Psalms"
- **THEN** the cross-references section is not shown at all
