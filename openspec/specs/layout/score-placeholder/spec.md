# layout/score-placeholder Specification

## Purpose

Covers the space a tune score image occupies while it is loading, and the indication shown in that space. The score sheet is the largest thing the site loads, and the page must not jump when it arrives.

## Requirements

### Requirement: A loading score image reserves its space

While a tune score image is loading, the page SHALL reserve the space the image will occupy, so that the arrival of the image does not move the content around it.

#### Scenario: The image arrives

- **WHEN** a tune score image finishes loading
- **THEN** the content below it has not moved

#### Scenario: The image is slow

- **WHEN** a tune score image takes a while to load
- **THEN** the space it will occupy is already reserved
- **AND** the page does not reflow while it loads

### Requirement: The reserved space shows a wireframe

While a tune score image is loading, the reserved space SHALL show a wireframe that indicates an image is on its way, rather than appearing empty.

#### Scenario: The wireframe is visible

- **WHEN** a visitor looks at a page whose score image has not yet loaded
- **THEN** a wireframe stands in for the image

#### Scenario: The wireframe goes away

- **WHEN** the score image loads
- **THEN** the wireframe is no longer shown

### Requirement: A score image that will never arrive shows no wireframe

A page that has no score image to show SHALL NOT display a wireframe in its place.

#### Scenario: A tune with no score image

- **WHEN** a tune has no score image
- **THEN** no wireframe is shown in its place
- **AND** the page does not show a loading indication that never resolves

### Requirement: The placeholder does not change what is fetched

Showing a wireframe SHALL NOT change which image is fetched, how it is fetched, or when it is fetched.

#### Scenario: The image request is unchanged

- **WHEN** a page with a score image is loaded
- **THEN** the same request for the same image is made as before the placeholder existed

#### Scenario: The image is still usable

- **WHEN** the score image loads
- **THEN** it is displayed as before, with the same alternative text and the same controls over it
