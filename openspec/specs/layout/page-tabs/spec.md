# layout/page-tabs Specification

## Purpose

Covers how prominent a page's tab strip is, and how the panel a tab controls is marked, on the tune page and the psalm page. The two surfaces share one tab style deliberately, so they are specified together.

## Requirements

### Requirement: A tab strip reads as a tab strip

A page that offers a choice of views SHALL present that choice so that a visitor can tell, at a glance on a phone, that it is a set of tabs and which one is selected.

#### Scenario: The strip on a phone

- **WHEN** a visitor opens a page with tabs on a 390 pixel wide viewport
- **THEN** the strip reads as a tab strip rather than as a row of plain text
- **AND** the selected tab is marked unmistakably, not by a subtle colour shift alone

#### Scenario: The strip on a large screen

- **WHEN** a visitor opens the same page on a 1440 pixel wide viewport
- **THEN** the strip reads as a tab strip in the same way it does on a phone

### Requirement: The panel a tab controls is visually distinguished

The content a selected tab controls SHALL be visually distinguished from the page around it, so that it is obvious which region of the page the tabs are choosing between.

#### Scenario: The selected panel

- **WHEN** a tab is selected
- **THEN** the region holding that tab's content is visually distinct from the surrounding page
- **AND** the distinction does not depend on a second panel being present

### Requirement: The two page tab strips stay consistent

The tab strip on the tune page and the tab strip on the psalm page SHALL present the same choice in the same way, because they are one style applied in two places.

#### Scenario: A visitor moves between the two pages

- **WHEN** a visitor uses the tabs on a tune page and then the tabs on a psalm page
- **THEN** the two strips look and behave the same way

### Requirement: Tab behaviour is preserved

Changing the prominence of a tab strip SHALL NOT change how the tabs behave. The selected tab SHALL remain reachable by keyboard, the selected state SHALL remain exposed to assistive technology, and a tab's state SHALL remain linkable by URL where it is today.

#### Scenario: Keyboard use

- **WHEN** a visitor uses the keyboard to move between tabs
- **THEN** the focus moves between the tabs and the selected state follows

#### Scenario: A link to a tab

- **WHEN** a URL selects a tab
- **THEN** that tab is the selected one when the page loads
- **AND** an unrecognised value falls back to the default tab

### Requirement: The daily plan's tab strip is the house tab strip

The tab strip on the daily plan's page SHALL be presented in the same style as
the tab strips on the tune page and the psalm page, because it is the same
choice presented in the same way.

#### Scenario: A visitor moves between the pages

- **WHEN** a visitor uses the tabs on the daily plan's page and then the tabs
  on a psalm page
- **THEN** the two strips look and behave the same way

#### Scenario: The strip on a phone

- **WHEN** a visitor opens the daily plan's page on a 390 pixel wide viewport
- **THEN** the strip reads as a tab strip
- **AND** the selected tab is marked unmistakably
