# Proposal

## Why

The Study tab's **Cross-References** section lists, for each verse, the
Nave's topics and the doctrines that apply to it. One of the topics is
called **"Psalms"** — and it appears on 779 verses, because every psalm verse
is, by definition, in a psalm.

It tells the reader nothing. A verse that carries only "Psalms" and one
other topic ("Praise", say) reads as if the psalm were one cross-reference
among others, when "Psalms" is not a cross-reference at all — it is the
subject of the page.

The issue (#108) asks for the "Psalms" entry to be removed from the
cross-references completely.

## What Changes

- The cross-references no longer show the "Psalms" topic. Every other topic
  and every doctrine is unchanged, and the section still appears when a
  verse has a real cross-reference.

No database change, no new dependency.

## Capabilities

### New Capabilities

- `psalms/study-cross-references`: what the Study tab's cross-references
  show, and what they leave out.

### Modified Capabilities

None.

## Impact

- **`src/components/PsalmTabs.tsx`** — the cross-references filter the
  "Psalms" topic out.
- **`src/components/PsalmTabs.study-section.test.tsx`** — the test that
  pins it.
- **No database change. No new dependency.**
