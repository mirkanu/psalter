# Changes in flight

The ordered plan is [`docs/roadmap.md`](../../docs/roadmap.md) — OpenSpec's unit is a
single change, so it cannot sequence changes; this file carries the dependency map
between the changes that are open at the same time, so that the order of application is
readable without inferring it.

Each workstream in the roadmap gets its own change here. A change names the tracker
items it covers, and its tasks carry those identifiers.

**Two changes are in flight.** The next batch is the reader's own account and
library (#325) — the account first, then the library that needs it. A third
change, the operator's own hands-on test of the library (#339), follows the
library.

## Workstream 8a — The reader's own account and library

| Change | Covers | Depends on |
|---|---|---|
| [`2027-01-02-reader-marks-and-tune-picker`](2027-01-02-reader-marks-and-tune-picker/) | #339 — the operator's hands-on test of the library: the ⚙ menu's tune rows speak in the reader's words ("Change tune" opens the tune picker, "Your tune: …" names the tune, "Make active" puts it in play, "Unset" clears the pairing), and the psalm listing shows the reader's own marks with three options in Advanced Filters — **in flight** | [`2027-01-01-reader-personal-library`](2027-01-01-reader-personal-library/) |
| [`2027-01-01-reader-personal-library`](2027-01-01-reader-personal-library/) | #325 — the reader's own library: a heart in the ⚙ menu, notes on psalms and tunes, a tune kept for a psalm versification, and the choice about how their psalms open — and #337, the follow-ups after the operator's hands-on test: the navigation order, the question that sticks once asked, and the ⚙ menu shown to a visitor who is not signed in — **in flight** | [`2027-01-01-reader-accounts`](2027-01-01-reader-accounts/) |
| [`2027-01-01-reader-accounts`](2027-01-01-reader-accounts/) | #325 — public user accounts: a visitor makes their own account with a first name and a last name, and the operator is emailed about every account — **in flight** | nothing |

**The map.** The library needs the account: it is stored against the
reader's own id, and the reader's own id comes from the account. The
account change therefore lands first. Its spec delta adds the `accounts`
capability; the library change adds `reader-library`, which depends on it.

**#339 comes after the library.** It changes the library's own ⚙ menu rows
and adds what the reader's marks look like on the psalm listing, so it
needs the library's rows to be there. Its spec delta adds requirements to
the same `reader-library` capability the library change introduced, so the
library change's delta is synced into the main specs before this one is
archived — the order the main spec reads in.

## Workstream 8 — The reader's own plan

| Change | Covers | Depends on |
|---|---|---|
| [`custom-plan-in-the-daily-tab`](archive/2027-01-01-custom-plan-in-the-daily-tab/) | #329 — the plan is displayed in the custom version tab of the daily plan's page, not on a page of its own; the plan's own address leads to the tab — **delivered and archived** (2027-01-01) | [`custom-plan-redesign`](archive/2027-01-01-custom-plan-redesign/) |
| [`custom-plan-redesign`](archive/2027-01-01-custom-plan-redesign/) | #326 — the redesign of the reader's own plan after the operator's hands-on test: Build mode first, the options behind "Edit plan", a stepper for the stanza count, a limit to one psalm a day, ten days at a time, the last three sung days at the top, a tick that opens the psalm, a reset, and the two tabs on the daily plan's page — **delivered and archived** (2027-01-01) | [`custom-daily-plan`](archive/2027-01-01-custom-daily-plan/) |
| [`custom-daily-plan`](archive/2027-01-01-custom-daily-plan/) | #322 — a precentor's own plan of the Psalter: the standard 365 days, or the same material cut into days of at most *x* stanzas, with the progress kept against the reader's account — **delivered and archived** (2027-01-01) | nothing |

**The map.** The redesign came after the plan it redesigns: it changes how
the plan page reads and what the reader may choose, and it needs the plan's
material, its cut and its stanza-keyed ticks to already be there. Its spec
delta modifies `daily/custom-plan`, which the first change introduced, so the
first change's delta is synced into the main specs before the second is
archived — which is the order the main spec now reads in.

**This change came last.** It puts the plan where the reader is to find it —
in the tab — and it needs the tab the redesign added, and the plan the
redesign shaped.

**All three are on the preview; none is on production.** The operator's
hands-on test on the preview approved the work, and production was left
alone at their word.

| Change | Covers | Depends on |
|---|---|---|
| [`daily-plan-verse-selection`](archive/2026-12-22-daily-plan-verse-selection/) | #303 — the daily reading plan should open the psalm on that day's verses — **delivered and archived** (2026-12-22) | nothing |

**No change is in flight.** The last two — `llm-syllabification` and
`syllabification-port-and-display` — were implemented, previewed, approved by
the operator and archived on 2026-12-27. Their spec deltas are synced into the
main specs.

| Change | Covers | Depends on |
|---|---|---|
| [`llm-syllabification`](archive/2026-12-27-llm-syllabification/) | #311 — the sung syllables of every line, kept permanently and used by the site instead of the automatic splitter — **delivered and archived** (2026-12-27) | [`syllabification-port-and-display`](archive/2026-12-27-syllabification-port-and-display/) |
| [`syllabification-port-and-display`](archive/2026-12-27-syllabification-port-and-display/) | #308 — port the open-1650 syllabifier and keep a permanent backup of the current syllabification; #309 — show syllabified lyrics in the sing view — **delivered and archived** (2026-12-27) | nothing |

**The map.** The port came first: it added the `singing/syllabification`
capability, and the LLM change modified the same requirements. The port was
therefore archived — and its delta synced into the main specs — before the LLM
change's delta was applied, which is the order the main spec now reads in.

The changes before it — `precenting-layout-inset`, `verse-selector-polish`,
`precenting-region-height` and `verse-selector-apply-and-keyboard` — were
implemented, previewed, verified and archived on 2026-12-22.

## Workstream 6 — The verse selector

| Change | Covers | Depends on |
|---|---|---|
| [`precenting-region-height`](archive/2026-12-22-precenting-region-height/) | #296 — in precenting mode the lyrics can no longer be scrolled: the first fix exported the bar's height from a `'use client'` module, so the server got a client reference, the invalid custom property made the region's `calc()` invalid, and the region grew to the height of its content — **delivered and archived** (2026-12-22) | nothing |
| [`verse-selector-apply-and-keyboard`](archive/2026-12-22-verse-selector-apply-and-keyboard/) | #297 — the dash and the comma beside the verse-range field close the keyboard, and "Choose these verses" does not open the psalm — **delivered and archived** (2026-12-22) | nothing |

**The map.** The two are independent: the first is in the precenting route's
layout, the second in the selector's typed range, and neither needs the other.

### Delivered

| Change | Covers | Depends on |
|---|---|---|
| [`precenting-layout-inset`](archive/2026-12-22-precenting-layout-inset/) | #289 — in precenting mode the bottom line of the lyrics is covered by the bottom bar, because the sing view's fixed-height region does not subtract the precenting bar's 36 px — **delivered and archived** (2026-12-22) | nothing |
| [`verse-selector-polish`](archive/2026-12-22-verse-selector-polish/) | #290 — the verse selector's own seven: the interface says "stanza" where the visitor knows verses, the range field cannot be typed on a numeric keypad, a psalm with many stanzas does not lay out, the drag gesture is undiscoverable, a swipe selects only the boxes the finger crossed, and the grid takes half a second to appear empty — **delivered and archived** (2026-12-22) | nothing |

**The map of the delivered pair.** The two are independent: the layout fix is
in the sing view's geometry, the polish is in the modal's copy and gestures, and
neither change needs the other. They are two changes because they are two outcomes — *the
precenting route's lyrics are not covered* and *the selector works on a
phone* — and each could be reviewed, verified and reverted on its own.

The change before them — `stanza-selector`, the feature itself — is delivered
and archived at
`archive/2026-12-22-stanza-selector/`.

## Workstream 5 — Recordings

| Change | Covers | Depends on |
|---|---|---|
| [`recordings-provider-agnostic`](archive/2026-12-21-recordings-provider-agnostic/) | #192 — play the YouTube recordings the site already holds, provider-agnostically, and on a phone — **delivered and archived** (2026-12-21) | nothing |
| [`tune-fit-feedback-and-usage`](archive/2026-12-22-tune-fit-feedback-and-usage/) | #138 — capture "this tune does not fit this psalm" feedback; #96 — surface tune usage so unused tunes are visible — **delivered and archived** (2026-12-22) | nothing |

**The map.** The two changes are independent: neither's work needs the other's. They
were planned as two changes because they are two outcomes — *a tune's recording
survives the loss of one provider*, and *the evidence for revising a recommended
tune* — and each could be reviewed, verified and reverted on its own.

**The order of preference.** `recordings-provider-agnostic` first. It is the larger
user-visible win and it touches the surface every visitor uses; the fit-feedback
change is an instrument the operator needs, and its value grows as it collects
reports. Both are now delivered and archived.

**Inside the second change.** #138 was implemented before #96, because the reports are
the new information and the usage figures are what makes them actionable — a report
that "Ostend does not fit Ps 10" means little without knowing where else Ostend is
sung.

**#96 is re-scoped**, and the reason is recorded in that change's design (D1): the
`referencedBy` JSONB column the issue proposed is obsolete, because the reference
graph it would hold already exists in `psalm_version_tunes` and is already surfaced.
What survives is the visibility half: what was really sung, what precentors chose,
and which tunes nothing references. The public half of that — the usage figures on
the tune page and in the tune list — was withdrawn at the operator's word on
2026-12-21; the query behind it stays, because the report reads it.
