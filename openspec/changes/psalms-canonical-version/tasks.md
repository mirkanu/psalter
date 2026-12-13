# Tasks — psalms/canonical-version

## 1. The rule

- [x] 1.1 Add `src/lib/canonical-psalm-version.ts` — `isRecommendedVersionLabel(psalterNumber)`, `isVerseRangeSection(psalterNumber)` and `resolveCanonicalVersion(versions)`. The rule: the versification whose label is marked `Recommended`; failing that, the lowest version id. Pure functions, no DB access, no `server-only`.
- [x] 1.2 Unit-test the rule: the recommended versification wins; a psalm with no marker falls back to the lowest id; the fallback is stable across calls; a Psalm 119 section is not a versification; the two kinds of multi-version psalm are told apart.
- [x] 1.3 Add a test that asserts the rule and `deriveVersionSlug()` agree about which version is recommended — the star in the slug and the canonical version must be the same version.
- [x] 1.4 Add a data-shape test over the live database: all 13 multi-version psalms have exactly one `Recommended` versification. If a future data change breaks that, the test says so rather than the site silently changing which text a psalm shows.

## 2. The surfaces that list a psalm (issue #113)

- [x] 2.1 Fix `fetchMessianicPsalms()` in `src/db/queries/explore.ts` so the row `DISTINCT ON` keeps is the canonical versification's.
- [x] 2.2 Fix `fetchPsalmsByAuthor()` in the same file — same `DISTINCT ON` + `ORDER BY pv.id` shape, same bug.
- [x] 2.3 Audit every other query that resolves a psalm to a single versification (`fetchPsalmsByMeter`, the daily-reading queries, the topics queries, anything else using `DISTINCT ON (p.id)` or a first-row-wins join). Fix the ones that present "the psalm" to a visitor; list the ones that deliberately do not, with a one-line reason.
- [x] 2.4 Test: `/explore/messianic` lists Psalm 45 with "My heart inditing is…" and meter SM; the author's listing agrees with it.

## 3. The navigation (issue #115)

- [x] 3.1 In `buildOrderedSlugs()` (`src/lib/psalm-navigation.ts`), emit **one** stop per psalm for a psalm with two versifications — the canonical one. Psalm 119's 22 sections each remain a stop.
- [x] 3.2 Fix the `numericToCanonical` map so the bare numeric slug maps to the **canonical** versification, not the first by id.
- [x] 3.3 Test: the ordered stop list contains `45b` and not `45a`; the list still contains all 22 Psalm 119 section slugs; the list contains one entry per psalm plus the Psalm 119 sections.
- [x] 3.4 Test the neighbours: `getPsalmNeighbors('44')` returns the canonical Psalm 45; `getPsalmNeighbors('45b')` returns Psalm 46.

## 4. The bare numeric slug

- [x] 4.1 In `src/app/psalms/[id]/page.tsx`, resolve the active version to the canonical versification when the slug carries no version letter. A slug with `a` or `b` keeps resolving to that versification exactly as it does today.
- [x] 4.2 Check `generateStaticParams` in the same file: the bare numeric slug is still emitted for every psalm (it is a published URL), and the canonical versioned slug is emitted too.
- [x] 4.3 Test: `/psalms/45` and `/psalms/45b` resolve to the same versification; `/psalms/45a` still resolves to the First Version; `/psalms/23` (no versifications) is unaffected.

## 5. Verify

- [x] 5.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures, verified by running the identical set against `origin/master`).
- [x] 5.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [x] 5.3 `openspec validate psalms-canonical-version --strict` — valid.
- [x] 5.4 Deploy to the preview and check by hand — **done on the preview, build `828TaTB6bB7a9FIN80N55`**: `/explore/messianic` lists Psalm 45 with "My heart inditing is…" and no trace of the other text; `/psalms/45` and `/psalms/45b` show the same versification, and the page header reads "Psalm 45b*"; `/psalms/45a` still shows the First Version, unstarred; prev/next from Psalm 44 lands on `/psalms/45b`; the Study tab shows "Meter: SM" (the canonical meter), not CM; Psalm 119's sections are still steps; the listing still collapses the 14 multi-version psalms into a toggle that expands to both versifications, with the star on 45b.
- [x] 5.5 Screenshot at 390 / 768 / 1440 — no layout change is expected anywhere, so any difference is a defect. Taken: `/explore/messianic` and `/psalms/45` at all three widths; the layout is unchanged.
- [ ] 5.6 Review the change against `specs/psalms/canonical-version/spec.md`, requirement by requirement.

## 6. Ship

- [ ] 6.1 Open a PR against `master`, referencing issues #113 and #115, with the verification above in the body.
- [ ] 6.2 Merge, delete the branch, archive this change (which writes `openspec/specs/psalms/canonical-version/spec.md`), and comment the outcome on both issues.
- [ ] 6.3 Deploy to production **only after the operator has tested it on the preview** (`AGENTS.md`, "Preview first"), and confirm the edge cache is purged so `/explore/messianic` stops serving the old versification.

## 7. From the review

- [x] 7.1 The **Study tab** (`/psalms/[id]/study`) resolved a bare slug to the first version by id, so the two halves of the same psalm page could show different texts. It now uses the same resolver.
- [x] 7.2 The **precenting fallback** (a set item with no recorded `psalm_version_id`) resolved to the first version by id. It now uses the rule. An explicit precentor's choice is still never rewritten.
- [x] 7.3 `isRecommendedVersion` meant "the label says Recommended" rather than "this is the canonical versification", so a psalm whose versifications carry no marker showed the canonical text and called it not recommended — and Psalm 119's sections were flagged "not recommended" at all. It now means "is the canonical versification".
- [x] 7.4 The version switcher lost its current-version highlight on the bare numeric slug. It now marks the versification actually in hand.
- [x] 7.5 The **SQL** was a re-derived rule: it ordered over all rows, the TypeScript over versification rows. The SQL now expresses the same rule (a versification beats a non-versification, then the recommended one wins, then the lowest version id), and a test asserts the two agree for every psalm in the book.
- [x] 7.6 `getPsalmNeighbors` was untested. The neighbour lookup is now a pure function (`getNeighborsFromOrdered`) and is tested, including the non-canonical versification, the bare numeric slug, and Psalm 119's sections.
- [x] 7.7 A psalm with no versification row was dropped from the navigation entirely. It keeps its bare-number stop.
- [x] 7.8 The `First`/`Second` discriminator was duplicated between `psalm-slugs.ts` and the new module. The module now owns the label space — `classifyVersionLabel` — and both use it.
- [x] 7.9 `fetchPsalmsByMeter` kept an arbitrary first row per psalm with no `ORDER BY`. It now uses the rule.
- [x] 7.10 The psalm's OpenGraph image used the first version's first line. It now uses the canonical one.
- [x] 7.11 The audit task 2.3 asked for a list of the surfaces that deliberately do not follow the rule. It is in `design.md`, with the reason for each.
