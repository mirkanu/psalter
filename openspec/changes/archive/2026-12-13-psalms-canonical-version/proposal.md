# Proposal

## Why

The Scottish Psalter carries 13 psalms in two versifications — two different texts of the same psalm, one of which the Church has recommended. The site knows which one is recommended: the recommendation lives in `psalm_versions.psalter_number` as the free text `"45 (Second Version, Recommended)"`. **No code reads it that way.**

Every surface that has to answer "which versification of this psalm?" currently answers it by accident, and the accidents do not agree:

| Surface | What it does today | What it should do |
|---|---|---|
| `/explore/messianic` | `SELECT DISTINCT ON (mp.psalm_id) … ORDER BY mp.psalm_id, pv.id` — the **lowest version id** wins | the recommended versification |
| `/explore/authors` | the same `DISTINCT ON` + `ORDER BY pv.id` pattern | the recommended versification |
| prev/next navigation | `buildOrderedSlugs()` pushes **every** versification, so Psalm 45 occupies two consecutive stops (45a, then 45b) | one stop per psalm, on the recommended versification |
| `/psalms/45` (bare numeric slug) | resolves to the **first** version by id | the recommended versification |
| the psalm listing | shows both versifications, with the recommended one starred | unchanged — both are real texts, and the star is already correct |

The consequence is concrete and visible. On `/explore/messianic` today, **Psalm 45 is listed with the wrong text**: "My heart brings forth a goodly thing…" in CM, when the recommended versification is "My heart inditing is…" in SM. Everywhere else on the site the recommendation wins. A precentor stepping through the psalms with the next/prev buttons walks 44 → **45a** → **45b** → 46, so the non-recommended text of Psalm 45 gets its own stop in the middle of the sequence. And the bare URL `/psalms/45` — the one a visitor types, or a link from outside the site points at — lands on the non-recommended text.

These are not three separate bugs with three separate causes. They are one bug: **the site has no notion of a psalm's canonical versification**, so each surface invents one.

This change gives the site that notion, in one place, and makes every surface use it.

## What Changes

- A single rule that resolves a psalm to its canonical versification: the versification whose `psalter_number` is marked `Recommended`. The rule lives in one module and is the only place that knows what "recommended" means.
- The explore surfaces that list a psalm — Messianic Psalms and Psalms by Author — show the canonical versification's first line and meter.
- The prev/next navigation steps over **psalms**, not versifications: from Psalm 44 the next stop is the canonical Psalm 45. The non-recommended versification stays reachable by its own URL and stays in the listing, but it is no longer a stop in the sequence.
- The bare numeric slug `/psalms/45` resolves to the canonical versification, so the URL a visitor types or an outside link points at lands on the recommended text.
- Psalm 119's 22 verse-range sections are **not** versifications and are unaffected: they remain 22 distinct stops in the navigation.

## Capabilities

### New Capabilities

- `psalms/canonical-version`: how the site resolves a psalm to one canonical versification, and the rule every surface that shows or links a psalm follows.

### Modified Capabilities

None.

## Impact

- **New module** — `src/lib/canonical-psalm-version.ts` (the rule), with unit tests.
- **`src/db/queries/explore.ts`** — `fetchMessianicPsalms` and `fetchPsalmsByAuthor` (and any other query that resolves a psalm to a single versification) follow the rule.
- **`src/lib/psalm-navigation.ts`** — `buildOrderedSlugs()` emits one stop per psalm for a/b psalms, and maps the bare numeric slug to the canonical versification.
- **`src/app/psalms/[id]/page.tsx`** — a slug with no version letter resolves to the canonical versification.
- **`src/app/psalms/[id]/page.tsx` `generateStaticParams`** — still emits the bare numeric slug for backward compatibility, and the canonical versioned slug continues to exist.
- **No database change.** The recommendation is already in the data; this change only reads it properly.
- **No ISR invalidation concern for the explore pages** — they are edge-cached with a one-year TTL, so this change's effect on `/explore/messianic` reaches the edge only after a production deploy. The preview must be checked by hand (the preview's cache is separate).

## Out of scope

- **Issue #137** (Psalm 6b says "unknown meter" instead of "no default tune", and the tune picker should open proactively). That is the *tune availability* problem, not the versification problem, and it is planned as its own change. The two are adjacent only because both surface on the same page.
- **Issue #108** (the "Psalms" entry in cross-references). That is a data-cleanup problem, planned with the other catalog data work.
- Removing the non-recommended versification from the listing, or from the database. Both are reachable and both are legitimate texts.
