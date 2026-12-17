# changelog/markdown Specification

## Purpose

TBD - created by archiving change changelog-post-presentation. Update Purpose after archive.

## Requirements

### Requirement: A post's body is written in Markdown and rendered as such

A post's body SHALL be written in Markdown, and the site SHALL render it as
Markdown: emphasis, links, lists, headings, quotes and tables SHALL appear
as themselves.

The rendering SHALL NOT let anything in the body become markup it was not:
raw HTML in a body SHALL be shown as text, not executed.

The line breaks of a plain-text body SHALL be preserved: a single newline
SHALL still be a line break, so that a body written as plain lines reads as
it did before.

#### Scenario: A body with Markdown in it

- **WHEN** a post's body contains Markdown
- **THEN** it is rendered as Markdown

#### Scenario: A body with HTML in it

- **WHEN** a post's body contains raw HTML
- **THEN** the HTML is shown as text, not rendered

#### Scenario: A body written as plain lines

- **WHEN** a post's body is plain text with line breaks in it
- **THEN** the line breaks are shown
