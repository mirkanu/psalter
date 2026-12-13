# Tasks — psalms/canonical-version

## 1. The rule

- [ ] 1.1 Add `src/lib/canonical-psalm-version.ts` — `isRecommendedVersionLabel(psalterNumber)`, `isVerseRangeSection(psalterNumber)` and `resolveCanonicalVersion(versions)`. The rule: the versification whose label is marked `Recommended`; failing that, the lowest version id. Pure functions, no DB access, no `server-only`.
- [ ] 1.2 Unit-test the rule: the recommended versification wins; a psalm with no marker falls back to the lowest id; the fallback is stable across calls; a Psalm 119 section is not a versification; the two kinds of multi-version psalm are told apart.
- [ ] 1.3 Add a test that asserts the rule and `deriveVersionSlug()` agree about which version is recommended — the star in the slug and the canonical version must be the same version.
- [ ] 1.4 Add a data-shape test over the live database: all 13 multi-version psalms have exactly one `Recommended` versification. If a future data change breaks that, the test says so rather than the site silently changing which text a psalm shows.

## 2. The surfaces that list a psalm (issue #113)

- [ ] 2.1 Fix `fetchMessianicPsalms()` in `src/db/queries/explore.ts` so the row `DISTINCT ON` keeps is the canonical versification's.
- [ ] 2.2 Fix `fetchPsalmsByAuthor()` in the same file — same `DISTINCT ON` + `ORDER BY pv.id` shape, same bug.
- [ ] 2.3 Audit every other query that resolves a psalm to a single versification (`fetchPsalmsByMeter`, the daily-reading queries, the topics queries, anything else using `DISTINCT ON (p.id)` or a first-row-wins join). Fix the ones that present "the psalm" to a visitor; list the ones that deliberately do not, with a one-line reason.
- [ ] 2.4 Test: `/explore/messianic` lists Psalm 45 with "My heart inditing is…" and meter SM; the author's listing agrees with it.

## 3. The navigation (issue #115)

- [ ] 3.1 In `buildOrderedSlugs()` (`src/lib/psalm-navigation.ts`), emit **one** stop per psalm for a psalm with two versifications — the canonical one. Psalm 119's 22 sections each remain a stop.
- [ ] 3.2 Fix the `numericToCanonical` map so the bare numeric slug maps to the **canonical** versification, not the first by id.
- [ ] 3.3 Test: the ordered stop list contains `45b` and not `45a`; the list still contains all 22 Psalm 119 section slugs; the list contains one entry per psalm plus the Psalm 119 sections.
- [ ] 3.4 Test the neighbours: `getPsalmNeighbors('44')` returns the canonical Psalm 45; `getPsalmNeighbors('45b')` returns Psalm 46.

## 4. The bare numeric slug

- [ ] 4.1 In `src/app/psalms/[id]/page.tsx`, resolve the active version to the canonical versification when the slug carries no version letter. A slug with `a` or `b` keeps resolving to that versification exactly as it does today.
- [ ] 4.2 Check `generateStaticParams` in the same file: the bare numeric slug is still emitted for every psalm (it is a published URL), and the canonical versioned slug is emitted too.
- [ ] 4.3 Test: `/psalms/45` and `/psalms/45b` resolve to the same versification; `/psalms/45a` still resolves to the First Version; `/psalms/23` (no versifications) is unaffected.

## 5. Verify

- [ ] 5.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures, verified by running the identical set against `origin/master`).
- [ ] 5.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 5.3 `openspec validate psalms-canonical-version --strict` — valid.
- [ ] 5.4 Deploy to the preview and check by hand: `/explore/messianic` shows Psalm 45 with the recommended text; prev/next from Psalm 44 lands on `/psalms/45b`; `/psalms/45` shows the recommended text; Psalm 119 still walks through all 22 sections; the psalm listing still shows both versifications with the star on the recommended one.
- [ ] 5.5 Screenshot at 390 / 768 / 1440 — no layout change is expected anywhere, so any difference is a defect.
- [ ] 5.6 Review the change against `specs/psalms/canonical-version/spec.md`, requirement by requirement.

## 6. Ship

- [ ] 6.1 Open a PR against `master`, referencing issues #113 and #115, with the verification above in the body.
- [ ] 6.2 Merge, delete the branch, archive this change (which writes `openspec/specs/psalms/canonical-version/spec.md`), and comment the outcome on both issues.
- [ ] 6.3 Deploy to production **only after the operator has tested it on the preview** (`AGENTS.md`, "Preview first"), and confirm the edge cache is purged so `/explore/messianic` stops serving the old versification.
