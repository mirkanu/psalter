# Design — psalms/canonical-version

## The rule

One module owns the meaning of "the recommended versification":

```
src/lib/canonical-psalm-version.ts
```

It exposes:

- `isRecommendedVersionLabel(psalterNumber)` — the label carries `Recommended`.
- `isVerseRangeSection(psalterNumber)` — the label is a Psalm 119 section (`119:1-8 (1)`), not a versification.
- `resolveCanonicalVersion(versions)` — the canonical version record, and its slug.

The rule itself: **the versification whose label is marked `Recommended`; failing that, the lowest version id.** The tie-break is never reached by the current data (see below), but the rule has to be total — a surface that resolved "nothing" would be worse than one that resolved the wrong thing.

`deriveVersionSlug()` in `src/lib/psalm-slugs.ts` already encodes the same marker (it puts the `*` on the recommended label). The new module does not duplicate that knowledge; it asks the label, and the two are checked against each other by a test.

## The data this has to cope with

Queried from the live database on 2026-12-13: 150 psalms, 184 versification rows.

- **13 psalms have two versifications** — 6, 25, 45, 50, 67, 70, 100, 102, 124, 136, 143, 145, 148. Every one of them has exactly one versification marked `Recommended`. The recommendation is not consistently the *first* version: Psalm 6's is the First Version, Psalm 45's is the Second Version, Psalm 25's is the First, Psalm 102's is the Second.
- **Psalm 119 has 22 verse-range sections** (`119:1-8 (1)` … `119:169-176 (22)`). These are **not** versifications: they are the metrical sections of a single psalm, and the whole point of the navigation is to walk through them. They carry no `Recommended` marker, and they must not be collapsed.

So the two kinds of multi-version psalm have to be told apart before any rule is applied. The label is the discriminator: a versification label contains `First Version` or `Second Version`; a section label contains `NNN:AAA-BBB`.

## Why the current code gets it wrong, surface by surface

**`/explore/messianic` — `fetchMessianicPsalms()`** (`src/db/queries/explore.ts`)

```sql
SELECT DISTINCT ON (mp.psalm_id) … ORDER BY mp.psalm_id, pv.id
```

`DISTINCT ON` keeps the first row of each `psalm_id` group, and the `ORDER BY` makes that the **lowest `psalm_versions.id`** — the First Version, always. Psalm 45 is therefore listed with "My heart brings forth a goodly thing…" in CM. `fetchPsalmsByAuthor()` has the identical shape and the identical bug.

The fix is in the query, not in the rendering: the row that `DISTINCT ON` keeps has to be the recommended one. Postgres has no `Recommended` concept, so the ordering has to express it — either with a computed boolean (`psalter_number LIKE '%Recommended%'`) ordered first, or by joining to a resolved canonical version id. The computed boolean is the smaller change and keeps the query readable; the join is the more honest one if the rule ever grows beyond a marker.

**`buildOrderedSlugs()`** (`src/lib/psalm-navigation.ts`)

It walks `psalms LEFT JOIN psalm_versions` and pushes every version's slug, so a two-versification psalm contributes two consecutive stops. The nav's own doc comment already says the intent — *"for multi-version psalms we keep ONLY the versioned slug"* — but the implementation keeps both, because the slug for a versification is `45a`/`45b` and the code cannot tell a versification from a Psalm 119 section without the discriminator above.

The same function's `numericToCanonical` map takes the **first** version of a multi-version psalm as the canonical one — which is how `/psalms/45` ends up on the First Version.

**`/psalms/[id]/page.tsx`**

The page resolves the active version from the slug. With no version letter in the slug, `activeVersion` falls back to `sortedVersions[0]` — again the lowest id, again the First Version. With `45b` in the slug it resolves correctly by the `Second` marker.

## Where the rule must NOT be applied

The canonical versification answers "which text is this psalm?". It is not an
editorial judgement about every place a versification can appear:

- **A precenting set may legitimately hold a non-recommended versification.**
  `set_items.psalm_version_id` records the version the precentor chose. That
  record is explicit and must not be rewritten by the canonical rule. (The
  *fallback* — a set item with no recorded version — is a resolution, and it
  uses the rule.)
- **The version switcher on a psalm page offers both versifications**, with
  the recommended one marked. It must keep offering the other one.
- **The psalm listing shows both versifications**, with the star on the
  recommended one. Both are real texts a visitor may want; the star is already
  correct and stays.
- **A search result presents a match, not the psalm.** The global search
  (`src/db/queries/search.ts`) resolves a psalm to the versification that
  *matched the query*, and then shows that versification's first line, meter
  and snippet together. Showing the canonical versification's first line next
  to another versification's snippet would be incoherent — the snippet is the
  proof of the match. The psalm-page search widget
  (`src/app/api/search/route.ts`) goes further and emits **one result per
  versification**, each with its own slug; each result *is* a versification, so
  there is nothing to resolve.

## The audit (task 2.3)

Every surface that resolves a psalm to a versification, and what it does with
the rule:

| Surface | Before | After |
|---|---|---|
| `/explore/messianic` (`fetchMessianicPsalms`) | lowest version id | **canonical** (#113) |
| `/explore/authors` (`fetchPsalmsByAuthor`) | lowest version id | **canonical** |
| `/explore/topics` (`fetchPsalmsByTopic`) | lowest version id | **canonical** |
| `/explore/naves/[slug]` (`fetchPsalmDetailsByNavesTopic`) | lowest version id | **canonical** |
| `fetchPsalmsByMeter` (psalms by a meter) | arbitrary first row, no ORDER BY | **canonical** |
| prev/next navigation (`buildOrderedSlugsFromRows`) | every versification a stop | **one stop per psalm, on the canonical one** (#115) |
| `/psalms/[id]` with a bare numeric slug | first version by id | **canonical** |
| `/psalms/[id]/study` with a bare numeric slug | first version by id | **canonical** |
| `/precent/[id]/sing/[pos]` with no recorded version | first version by id | **canonical** (an explicit set item is never rewritten) |
| the psalm's OpenGraph image | first version's first line | **canonical** |
| the psalm listing (`fetchPsalmListRows`) | every versification, star on the recommended one | **unchanged, deliberately** |
| the global search (`fetchSearchResults`) | the versification that matched | **unchanged, deliberately** — a result presents a match |
| the psalm search widget (`/api/search`) | one result per versification | **unchanged, deliberately** — each result *is* a versification |
| `getEditoriallyLinkedTuneIdsForPsalm` | every version's tunes | **unchanged** — it collects tunes, not a versification |
| `fetchPsalmsWithAuthorData`, `fetchPsalmsByNavesTopic` | no version columns | **unchanged** |

## Risks

- **`generateStaticParams` and the bare numeric slug.** `/psalms/45` must keep working — it is a published URL and an outside link target. The change alters *which text it shows*, not whether it resolves.
- **Edge caching.** `/explore/messianic` is edge-cached for a year. The change reaches the edge only on a production deploy, so the preview must be checked by hand and the production deploy must purge the edge (the deploy script does this — issue #151).
- **Static rendering of the psalm pages.** The psalm pages are statically generated; the canonical resolution happens at build time for the static params and at request time for the page body. Both must agree, or a statically generated page and a directly-requested page would show different texts.
- **A psalm with no recommendation marker.** The tie-break exists so the rule is total. A test asserts that the current 13 all have a marker, so a future data change that removes one is noticed rather than silently changing which text a psalm shows.

## What this does not touch

- The tuning data, the tune catalogue, the notation rendering.
- The `psalm_versions.psalter_number` values themselves — the recommendation is read, not written.
- Any database migration.
