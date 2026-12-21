# Changes in flight

The ordered plan is [`docs/roadmap.md`](../../docs/roadmap.md) — OpenSpec's unit is a
single change, so it cannot sequence changes; this file carries the dependency map
between the changes that are open at the same time, so that the order of application is
readable without inferring it.

Each workstream in the roadmap gets its own change here. A change names the tracker
items it covers, and its tasks carry those identifiers.

## Workstream 5 — Recordings

| Change | Covers | Depends on |
|---|---|---|
| [`recordings-provider-agnostic`](archive/2026-12-21-recordings-provider-agnostic/) | #192 — play the YouTube recordings the site already holds, provider-agnostically, and on a phone — **delivered and archived** (2026-12-21) | nothing |
| [`tune-fit-feedback-and-usage`](tune-fit-feedback-and-usage/) | #138 — capture "this tune does not fit this psalm" feedback; #96 — surface tune usage so unused tunes are visible | nothing |

**The map.** The two changes are independent: neither's work needs the other's. They
are planned as two changes because they are two outcomes — *a tune's recording
survives the loss of one provider*, and *the evidence for revising a recommended
tune* — and each can be reviewed, verified and reverted on its own.

**The order of preference.** `recordings-provider-agnostic` first. It is the larger
user-visible win and it touches the surface every visitor uses; the fit-feedback
change is an instrument the operator needs, and its value grows as it collects
reports. It is now done — implemented, merged, previewed and archived on 2026-12-21 —
so `tune-fit-feedback-and-usage` is the only change in flight. **It is implemented
too** (merged, previewed and verified on 2026-12-21); it waits to be archived, and it
waits for the operator's test before production, as the change before it does.

**Inside the second change.** #138 is implemented before #96, because the reports are
the new information and the usage figures are what makes them actionable — a report
that "Ostend does not fit Ps 10" means little without knowing where else Ostend is
sung.

**#96 is re-scoped**, and the reason is recorded in that change's design (D1): the
`referencedBy` JSONB column the issue proposed is obsolete, because the reference
graph it would hold already exists in `psalm_version_tunes` and is already surfaced.
What survives is the visibility half: what was really sung, what precentors chose,
and which tunes nothing references.
