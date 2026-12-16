# Design — catalog-recording-data

## Context

The recording-health change (PR #191) fixed the site and left the data
alone: the repository holds the record of what works, and the site resolves
a stored link through it. The database still holds 21 links that cannot
play.

Two things were wrong with that, and this change answers both.

## Goals / Non-Goals

**Goals:**

- The database holds no known-dead recording link.
- The repair is a script, it is safe to run twice, and it runs on
  production.

**Non-Goals:**

- Deleting the record from the repository. It is the repair script's input,
  the audit's yardstick, and the safety net for a link that is put back.
- Making the site *know* that a recording died the moment it dies. That is
  what the audit script is for.

## Decisions

### The data is fixed at the source, and the record stays

Two ways to stop a dead link reaching a visitor: fix the data, or filter at
the point of use. The first change did the second. Doing the first as well
is right, because the column is the site's source of truth and every other
consumer of it — the CSV export, the dev page, an admin screen, a future
query — reads it directly. A filter at one place is a rule every other
place has to remember.

The record stays in the repository for three reasons: the repair script
needs it as its input, the audit compares the database against it, and it
is what stops a dead link being offered if one is ever put back (an
Airtable re-import, say).

### The search covers every account the site draws on

The first change looked for replacements in the congregation's own account
only. The site's recordings live across **13 accounts** — the congregation's
(`connorq`, "ThePsalmsSung.org"), `scottishpsalmody` (910 tracks),
`chris-rice-314936026`, `daniel-poe-317497902`, and a handful of
individuals. Crawling all of them (1,662 tracks) and matching on the track
**title** found four more recordings of tunes that had been given up on:

| Tune | Deleted | Found |
|---|---|---|
| St. Peter | `connorq/psalm-1-st-peter` | `scottishpsalmody/psalm-1-st-peter-1650-sp-cm` — "Psalm 1 - St Peter [1650 SP] (CM)" |
| London New | `connorq/psalm-36-tune-london-new` | `scottishpsalmody/london-new-4-parts-cm-ps-36` — "London New 4 Parts (CM) [Ps 36]" |
| Soldau | `connorq/psalm-6-tune-soldau` | `chris-rice-314936026/psalm6-mp3-soldau` — "Psalm6 - .mp3 - Soldau" |
| Tallis | `connorq/psalm-78-tune-tallis` | `scottishpsalmody/tallis-4-parts-cm-ps-78` — "Tallis 4 Parts (CM) [Ps 78]" |

Each is the **same psalm** as the deleted recording, which is a better
match than the eleven found before (those were often a different psalm set
to the same tune).

Five tunes have no recording of that tune anywhere on those accounts:
Kingsfold, Elrig and Trentham (the track is gone), and Rutherford and New
Britain (their links point at another piece). Their links are cleared.

### The cleared links are recorded, not forgotten

The old links stay in the repository's record, and in the daily database
backup. If the congregation re-uploads a track, the link is one edit away —
and the audit script reports it if the re-upload happens without one.

### The script reports before it writes

`scripts/repair-tune-recordings.ts` prints every change it would make and
writes nothing until `--apply`. It matches on the canonical URL, so a track
re-shared with a different share token is still recognised, and it is
idempotent: once the database holds the live links there is nothing left to
do.

## Risks / Trade-offs

- **[The repair runs on production]** → The same script, the same record,
  and a dry run first. Production's database is backed up daily.
- **[A recording dies the day after the repair]** → The audit script
  (`npm run check:recordings`) reports it; the record is where the fix
  goes.
- **[A replacement is a third party's recording]** → All fifteen are
  recordings the congregation's own site already links to for other tunes,
  or from accounts that host its psalms. The title names the tune, and the
  player's "lyrics may not match" notice covers a recording of another
  psalm's words.
