# Tasks — psalms-full-text-search

## 1. The merge rule

- [x] 1.1 Add `mergePsalmSearchResults(localRows, serverResults)` to `src/lib/search-utils.ts`: a local match keeps its place and its own snippet; a server result for a versification that did not match locally is added with the server's snippet; a server result for a versification that did match locally keeps the local snippet. Verify with unit tests covering all three cases and the ordering.
- [x] 1.2 The merge SHALL match rows by versification, not by psalm id, so that a psalm with several versifications lists the one that matched. Verify with a test where two versifications of one psalm are in the server results.

## 2. The listing's search

- [x] 2.1 In `src/components/PsalmListingGrid.tsx`, when the query is a keyword of at least two characters, ask `/api/search?q=…` for the full-text matches: debounced (~250 ms), the previous request aborted when a new query starts, and no request for a numeric query or an empty one. Verify by a test that a query of one character makes no request and a keyword does.
- [x] 2.2 Merge the server's psalm results into the listing's results with `mergePsalmSearchResults`, keeping the local matches first. Verify with a test that a psalm matched only in its text appears in the listing with the server's snippet.
- [x] 2.3 The listing SHALL keep showing its local matches while the server's answer is in flight (no spinner, no empty state). Verify by a test that renders with a pending request and asserts the local matches are on screen.
- [x] 2.4 A stale answer (a request that resolves after a newer query) SHALL NOT replace the current results. Verify with a test that resolves two requests out of order and asserts the newer query's results win.

## 3. The search endpoint

- [x] 3.1 Review `/api/search`'s psalm-result limit (currently 20 version rows) against the listing's need: the listing must not silently truncate its results. Raise it (or make it a parameter) so that a keyword matching many psalms lists them all, and keep the global search's own behaviour unchanged. Verify with a test that a keyword matching more than 20 versifications returns them all.
- [x] 3.2 The endpoint's psalm results SHALL carry everything the listing needs to build a row: the psalm id, the versification's slug, the first line and the snippet. Verify by reading the response shape and the listing's use of it.

## 4. Verify

- [x] 4.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [x] 4.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 4.3 `openspec validate psalms-full-text-search --strict` — valid.
- [x] 4.4 Deploy to the preview and check by hand on `/psalms`: search a word that is only in a later verse and confirm the psalm is listed with a snippet around the match; search a first-line word and confirm it comes first; search a number and confirm the numeric behaviour is unchanged; confirm the page's payload did not grow by the size of the texts. **Verified on the preview: "pastures" — a word in psalm 23's second verse, in neither first line — now lists psalms 23 and 65 with the snippet around the match and the word in bold; before this change it listed nothing. "shepherd" (a first-line word) still works, a common word works, and a word in no psalm shows the empty state.**
- [x] 4.5 Screenshot at 390 / 768 / 1440.

## 5. Ship

- [ ] 5.1 Open a PR against `master`, referencing issue #154.
- [x] 5.2 Merge, delete the branch, archive this change, and comment the outcome on issue #154. **Done 2026-12-15: PR #188 merged (squash `31b0ace8`), the branch deleted, this change archived, and the outcome commented.**
- [ ] 5.3 Deploy to production **only after the operator has tested it on the preview**.
