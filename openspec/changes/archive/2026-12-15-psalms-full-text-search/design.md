# Design — psalms-full-text-search

## Context

The psalm listing (`/psalms`) is a **static** page (T1, `force-static`,
`revalidate = false`) that ships one row per versification — 184 rows — with
the first line, the meter, a 120-character KJV excerpt and the recommended
tune. Its search box filters those rows **in the browser**:

```ts
const firstLineSnippet = buildSnippet(p.firstLine, trimmedQuery)
const kjvSnippet = buildSnippet(p.kjvExcerpt, trimmedQuery)
const snippet = firstLineSnippet ?? kjvSnippet
…
.filter((p) => p.snippet !== null)
```

So a word that appears only in a later verse finds nothing.

The site's global search (`/api/search`) already answers the same question
properly: it runs `ILIKE` over `psalmVersions.lyricsImportedRaw` as well as
`firstLine`, and returns a snippet built from the matched text. The listing
and the global search therefore disagree.

The constraint that decides the shape: the psalm texts are **270,707
characters** across 184 versifications. Shipping them to the browser to search
locally would multiply the payload of the route the congregation opens on a
phone — the route `docs/research/visitor-workflows.md` treats as fast.

## Goals / Non-Goals

**Goals:**

- The listing finds a psalm by any word of its text.
- A match deeper in the text is shown with a snippet around the match.
- The page's payload does not grow by the size of the texts.
- The first-line matches stay instant — they need no network.

**Non-Goals:**

- Changing the global search's behaviour.
- Search by psalm title, author or topic — a separate question.
- A search index, a search engine, or a new dependency.

## Decisions

### The server answers the deep matches; the browser answers the shallow ones

The listing keeps its local filter exactly as it is — it is instant and it
covers the first line, which is what most searches are for. Alongside it, a
debounced request to `/api/search?q=…` returns the matches that live deeper
in the text, and those rows are merged in.

**Alternative considered:** ship the texts and search locally. Rejected: it
adds ~270 KB of text to a page the congregation opens on a phone, and it does
not fix the snippet problem any better.

**Alternative considered:** move the whole search server-side (the listing
page becomes a search results page). Rejected for now: it would make the
common case (a word in the first line) wait for a round trip, and it is a
bigger change to a page that works.

### The existing `/api/search` endpoint is reused, not duplicated

The endpoint already does the full-text match, already builds the snippet,
and already resolves the canonical versification (the work of #113/#115). A
second search implementation would be a second set of rules about which
versification of a psalm is the one to show — the exact drift the
`psalms/canonical-version` change exists to prevent.

The endpoint also searches **tunes**, which the listing does not want. Its
response is filtered to the psalm results, so the tunes are ignored.

**Consequence:** the endpoint's result limit applies to the listing too. It
currently limits to 20 psalm version rows. The listing shows every versification
of a matching psalm, and a keyword can match many psalms ("the LORD"), so the
limit has to be reviewed: the listing's search must not silently truncate its
results. The change therefore raises the limit for the psalm branch of the
endpoint, and the merge keeps the listing's own ordering for the rows it
already had.

### The merge is a pure function

`mergePsalmSearchResults(localRows, serverResults)` decides which rows appear
and in what order:

- a row that matched locally comes first, in the listing's own order;
- a server result whose versification is not already listed is added, with
  the server's snippet;
- a server result for a versification that matched locally keeps the local
  snippet (the first line is the better excerpt for a first-line match).

It is a pure function in `src/lib/search-utils.ts`, so the rule is testable
without a browser and without a database.

### A numeric query never reaches the server

"23" means psalm 23. The listing's numeric handling (sort by closeness) is
unchanged, and no request is made.

### The request is debounced and abortable

Typing must not produce a request per keystroke. The request is debounced
(~250 ms) and the previous one is aborted when a new query starts, so a slow
answer for an old query cannot overwrite the answer for the current one.

## Risks / Trade-offs

- **[The endpoint is shared with the global search]** → The listing's needs
  (every versification of a matching psalm, a limit that does not truncate)
  are a superset of the global search's. Any change to the endpoint must keep
  the global search's behaviour — its tests are the guard.
- **[A request per search]** → Debounced, aborted, and only for a keyword of
  at least two characters. The local results are shown immediately, so the
  request never blocks anything.
- **[The endpoint is a runtime route, so it is not static]** → That is what
  makes it able to search the database at all. It is a small, indexed query
  on 184 rows.
- **[Two sources of snippets]** → The merge rule prefers the local snippet
  for a locally-matched row, so the listing's own behaviour does not change
  for the words it already found.
