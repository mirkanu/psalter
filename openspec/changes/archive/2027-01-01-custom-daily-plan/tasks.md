# Tasks

## 1. The material and the cut (pure)

- [x] 1.1 `src/lib/custom-plan.ts` — the material model and the cut. Pure
      functions, no database, no React: a reading (psalm, verse range), the
      stanza it resolves to, the day's (psalm, stanzas) pairs, and the two
      groupings (one reading per day; at most `x` stanzas per day).
- [x] 1.2 The resolution of a reading to stanzas: derive the stanza labels of
      the psalm version the reading belongs to, and resolve the reading's verse
      range to the stanzas it covers — using the site's existing
      `deriveStanzaLabels` and `resolveVerseRangeToStanzas`, not a second
      implementation of either.
- [x] 1.3 Which version a reading belongs to: the canonical versification
      (`resolveCanonicalVersion`), and for Psalm 119 the section whose label
      carries the reading's range.
- [x] 1.4 The fallback for the two Psalm 148 readings whose range resolves to
      no stanzas: the whole of the psalm's stanzas, once, not twice.
- [x] 1.5 A stanza counted once: where two readings claim the same stanza, it
      belongs to the reading that claims it first.
- [x] 1.6 `src/lib/custom-plan.test.ts` — the cut, the grouping, the fallback,
      the once-only count, and the two ways of cutting holding the same
      material in the same order.

## 2. The database

- [x] 2.1 `src/db/schema.ts` — the two new tables: `custom_plans` (user id,
      plan, stanza count, updated at) and `custom_plan_ticks` (user id, psalm
      version id, stanza index, ticked at), with the unique index that keeps a
      stanza ticked once.
- [x] 2.2 `src/lib/custom-plan-schema.ts` — the idempotent DDL that creates
      them on demand, following `src/lib/tune-fit-feedback-schema.ts`: the
      deploy path does not push the schema, and the Drizzle definitions and
      the DDL are the same table written twice.
- [x] 2.3 `src/db/queries/custom-plan.ts` — the reader's settings and ticks,
      and the material the plan is cut from.

## 3. The API

- [x] 3.1 `src/app/api/custom-plan/route.ts` — `GET` the reader's settings and
      ticks, `POST` the settings and the tick state. Both behind a session,
      using `getSessionOr401`.
- [x] 3.2 A tick is written against a stanza (psalm version id, stanza index),
      so it survives a change of the stanza count. Ticking a day is a loop
      over that day's stanzas.
- [x] 3.3 The endpoint recomputes the plan from the same pure module the page
      uses, so the server and the browser agree about which stanzas a day
      holds.
- [x] 3.4 `src/app/api/custom-plan/route.test.ts` — 401 without a session, a
      reader's ticks are their own, a tick is stored against a stanza and
      survives a regrouping.

## 4. The page

- [x] 4.1 `src/app/daily/custom/page.tsx` — the server component. Reads the
      session (redirecting to `/login` with a return path when there is none),
      reads the settings and the ticks, computes the plan, renders the days.
      `force-dynamic`.
- [x] 4.2 The plan's shape: the two ways of cutting, the stanza count, and the
      list of days.
- [x] 4.3 Each day's line: the psalms it holds, the stanzas of each, a link
      per psalm carrying the stanzas that day holds for it, and the tick-off.
- [x] 4.4 The tick-off client island — `'use client'`, whole-row target, at
      least 44 px tall, posting to the API and updating what it shows.
- [x] 4.5 A day that is partly done is shown as such, and ticking it ticks the
      rest of it.
- [x] 4.6 Where the reader is: how many days are done, how many are left, and
      the next day to sing. A finished plan says so.
- [x] 4.7 Changing the stanza count keeps the ticks already made and regroups
      the unfinished material.
- [x] 4.8 `src/components/CustomPlan*.tsx` — the client components, and their
      tests.

## 5. The entry point

- [x] 5.1 `src/app/daily/page.tsx` — the link to the custom-plan page, saying
      that signing in is required. The standard calendar is unchanged.

## 6. Verification

- [x] 6.1 `npm test` — the suite passes, with the new tests among them.
      (24 pre-existing failures on `master` are unchanged by this work: the
      sung-syllables and tune-data tests, and the `headers`-outside-a-request
      failure in the precent API tests. Verified by stashing this change and
      re-running.)
- [x] 6.2 `node scripts/repro-typecheck.mjs` — the type check passes. (The
      build is not the verification path on the gsd-dev box; see AGENTS.md.)
- [x] 6.3 The plan page is checked in a browser at 390, 768 and 1440 px: the
      tick-off is reachable with a thumb, the days list scrolls, and a day
      holding two psalms shows both.
- [x] 6.4 The plan's arithmetic is checked against the live data: 365 days in
      the year plan; every day at or under `x` stanzas in the other; the same
      2,044 stanzas in both, in the same order; and the 4-stanza plan at 511
      days.
- [x] 6.5 A signed-in reader ticks a day, reloads, signs in on another device,
      and sees the tick; changing `x` keeps it.

## 7. The paper trail

- [x] 7.1 `docs/roadmap.md` — the workstream this change is, and where it sits
      in the order.
- [x] 7.2 `openspec/changes/README.md` — the change in the map of what is in
      flight.
- [x] 7.3 Issue #322 — the outcome comment: what changed, what was measured,
      what was verified, and what was deliberately left out.
