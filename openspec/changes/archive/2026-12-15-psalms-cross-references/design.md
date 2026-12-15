# Design — psalms-cross-references

## Context

The Study tab's cross-references come from two Nave's tables in the
database: `verse_naves_topics` (the topics a verse belongs to) and
`verse_doctrines` (the doctrines it illustrates). For each verse the
section renders a badge per topic and per doctrine; a topic badge links to
its Explore page.

The topic table holds **"Psalms"** (id 119), and 779 verses are linked to
it. Every one of those verses is a psalm verse — the link carries no
information. On 368 verses it is the *only* topic, so those verses appear
in the cross-references as a single "Psalms" chip.

## Goals / Non-Goals

**Goals:**

- The cross-references show cross-references.

**Non-Goals:**

- Deleting the data. The issue allows it ("potentially from db if it doesn't
  break anything"), and the database is the imported Airtable corpus: a
  re-import would put the rows back, and the fix would be undone silently.
  A filter at the point of display is not undone by a re-import.
- Touching Explore. "Psalms" as a browse facet is harmless — it is one
  topic among 479, and a reader who follows it gets a list of psalms.
- Changing the doctrines, or the other topics.

## Decisions

### The topic is filtered by name, not by id

`naves_topics.id` is 119 in this database, but ids differ between
environments (the development copy is a restore of production's, and a
future import would renumber). The topic's *name* is what the reader sees
and what the issue is about, and it is unique in the table.

### The section disappears when nothing is left

The section renders only when at least one verse has something to show. If a
psalm's verses carry only "Psalms", the section has nothing to say and is
not rendered — rather than rendering an empty section under the Study tab's
other sections.

## Risks / Trade-offs

- **[A reader who wanted the "Psalms" topic link]** → The Explore page
  still has the topic, and the psalm's own pages are unchanged. What is
  removed is the chip that said "this verse is in a psalm".
- **[A future topic named "Psalms" that means something else]** → The
  filter is by exact name, and the table has one topic with that name.
