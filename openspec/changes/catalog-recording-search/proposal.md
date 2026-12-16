# Proposal

## Why

The congregation has **no SoundCloud account of its own**. Every recording
link the site holds points at somebody else's upload — the search in the
last change covered thirteen accounts, and the congregation's own account
(`connorq`, "ThePsalmsSung.org") is not among the church's own property
either, as the operator has confirmed.

That has two consequences, and this change deals with the first:

1. **A recording can vanish without anyone at the church being able to put
   it back.** Nineteen did. The site's answer has been to look for another
   upload of the same tune.
2. **Looking only at the accounts the site happens to link to is the wrong
   search.** A recording of the tune may exist on an account the site has
   never linked to. The previous search crawled thirteen accounts — 1,662
   tracks — and found four replacements. Searching SoundCloud *itself* found
   three more, on accounts the site had never touched.

## What Changes

- **Three more tunes get a recording**, found by searching SoundCloud rather
  than a list of accounts: Kingsfold, Trentham and New Britain. Each is a
  recording of the same tune, and each plays in the player.
- **Two tunes have no recording anywhere on SoundCloud** — Elrig and
  Rutherford — and their links stay cleared.
- **The search is a script**, so it can be re-run and the answer checked
  rather than remembered.

## Capabilities

### New Capabilities

- `catalog/recording-search`: how the site looks for a recording of a tune
  that has lost one.

### Modified Capabilities

None.

## Impact

- **`src/lib/recording-health.ts`** — three more replacements.
- **`scripts/repair-tune-recordings.ts`** — a row whose link was cleared can
  be given a recording that has since been found (matched by tune name).
- **The database** — three rows. The same script runs against production's
  database as part of the deploy.
- **No new dependency.**
