# Proposal

## Why

The psalm listing's search box finds a psalm only when the keyword is in the
psalm's **first line** (or in the first 120 characters of the KJV text). A
visitor who remembers a word from verse three — "how long", "the daughter of
Zion", anything — gets "no psalms match", because the word is not in the first
line.

That is not how the site searches elsewhere. The header's global search already
matches the psalm's **whole text** (`/api/search` runs `ILIKE` over
`lyricsImportedRaw` and returns a snippet around the match), so the same word
finds the psalm there and not in the listing. Two searches, two answers, for
the same question.

The reason the listing cannot simply search the whole text locally is size:
the 184 versifications hold 270,707 characters of text. Shipping all of it to
the browser would multiply the payload of the page the congregation opens on a
phone, on the route the site treats as a fast, static list.

## What Changes

- **The psalm listing's keyword search covers the whole psalm.** A word
  anywhere in the text finds the psalm, and the listing shows a snippet of the
  match, the way the global search already does.
- **The listing asks the server for the full text.** The page keeps its
  existing, fast, local filtering over the first line and the KJV excerpt —
  that stays instant and needs no network — and asks the site's existing
  search endpoint for the matches that live deeper in the text. The two sets
  are merged, with the first-line matches first.
- **A numeric query still means a psalm number**, unchanged.

No breaking changes.

## Capabilities

### New Capabilities

- `psalms/full-text-search`: what the psalm listing's keyword search covers,
  where the answer comes from, and what the visitor sees for a match that is
  not in the first line.

### Modified Capabilities

None.

## Impact

- **`src/components/PsalmListingGrid.tsx`** — the search gains a server-side
  half: a debounced request to the existing `/api/search` endpoint, merged
  with the local matches.
- **`src/lib/search-utils.ts`** — the merge rule (which row wins, how a
  snippet is chosen) becomes a pure, testable function.
- **`src/app/api/search/route.ts`** — unchanged if it can serve the listing's
  needs as it stands; a limit or a field may change if it cannot.
- **No database change. No new dependency. No change to the page's payload.**
