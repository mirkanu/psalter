# Design

## The gap

Thirty-three tunes hold no recording link: no link because the tune never
had one, and no link because the recording it had was deleted and the
search that followed found nothing to replace it. The site offers nothing
for them, which is honest — the failsafe shows a plain notice rather than a
player that cannot play.

The congregation has no SoundCloud account. Every recording the site offers
is somebody else's upload, so a recording for one of these tunes can only
come from somewhere else. SoundCloud's own search page reaches every track
on the service, and the script that searches it
(`scripts/find-tune-recordings.ts`) judges each candidate twice more: that
SoundCloud's oEmbed endpoint resolves it, and that its **title** names the
tune.

## What the search found

Thirty-three tunes were searched. Seven have a recording:

| Tune | The recording | Why this one |
|---|---|---|
| Ebenezer | `scottishpsalmody/psalm-85-ebenezer-sing-psalms` — "Psalm 85 - Ebenezer [Sing Psalms] (8.7.8.7 D)" | The title names the tune and its metre, which is the metre the site holds Ebenezer in. |
| Gabe | `kingsport-sovereign-grace/psalm-121-gabe-november-2018` — "Psalm 121 - Gabe November 2018" | The title names the tune and the psalm; the site holds no notation for Gabe, so the name is the whole of it. |
| Norwich | `daniel-poe-317497902/psalm-140-v7-13-tune-norwich` — "Psalm 140 v7-13 (Tune: Norwich)" | The site's Psalm 140 is sung to Norwich. Same psalm, same tune. |
| Penitence | `psalm37/penitence-2019` — "penitence (2019)" | The title names the tune, and the account is a psalm account. The site holds no notation for Penitence. |
| Rockingham | `scottishpsalmody/psalm-145-ii-v-4-10-rockingham` — "Psalm 145(ii) V 4 10 Rockingham [1650 SP] (LM)" | The title names the tune and long meter, which is the metre the site holds Rockingham in. |
| St. James | `user-330254637/psalm-145-vv10-19-st-james` — "Psalm 145 vv10-19 St. James 2020" | The title names the tune and the psalm. |
| Stuttgart | `scottishpsalmody/psalm-135-v-13-21-stuttgart` — "Psalm 135 v 13-21 - Stuttgart (Sing Psalms)(8.7.8.7)" | The title names the tune and its metre, which is the metre the site holds Stuttgart in. |

The other twenty-six have nothing. They are recorded here so that the search
is not repeated blind:

| Tune | What the search found | Why it is not the tune |
|---|---|---|
| Agawam | — | Nothing. |
| Aspurg | — | Nothing. |
| Brian's mystery tune ("Ballymena") | — | Nothing. |
| Clarkeville | — | Nothing. |
| Comfort | 47 candidates | Every one of them is a song whose title contains the word "comfort". |
| Elrig | — | Nothing. |
| Evangel | — | Nothing. |
| Forest Green | 27 candidates | Electronic music and covers of Flyingfish. |
| Going Home (?) | 41 candidates | Songs and remixes. |
| Holly | 6 candidates | "Holly Trance", "Holly Bertolini", "DJ Buddy Holly", "Holly Wright". |
| Kathrine | 12 candidates | People called Katherine. |
| Lafayette | 8 candidates | "Palm Trees ft Lafayette Stokely", and Palm Sunday sermons. |
| Lynton | 9 candidates | Lenton (a place), and people called Lyndon. |
| Maitland | — | Nothing. |
| Norwich (also) | `bycchoir` and `norwichcathedralchoir` recordings | They name Norwich as a **place** — "at Norwich", "Peterborough Cathedral" — not the tune. |
| Old 29th | 12 candidates | Dates ("29th of the month"), and one track whose title is a date. |
| Peterborough | 4 candidates | They name Peterborough as a **place**. |
| Ravensburg | — | Nothing. |
| Rutherford | — | Nothing. The site holds a brethrenarchive.org page for it, which is not a recording the player can play. |
| Silchester | — | Nothing. |
| Southwold | — | Nothing. |
| St Louis (Redner) | 2 candidates | Neither is a psalm. |
| St. Mary | 24 candidates | Coptic psalms and churches called St Mary; the tune is not named. |
| Traditional | 12 candidates | The word "traditional" is in every title; none of them names this tune. |
| Webb | 8 candidates | People called Webb. |

## Why the record is keyed by tune name

The existing record (`RECORDING_URL_REPLACEMENTS`) is keyed by the **dead
address**: it says "this link is dead, and this other one stands in for it".
That key does not exist for a tune that never held a link, so the new
record is keyed by the **tune**: it says "this tune has no recording, and
this is the one to give it".

The two records are separate for that reason, not for tidiness. The repair
script reads both: the first for rows that hold a dead link, the second for
rows that hold none.

## What the repair does

The repair script already knows how to match a row that holds no link — it
matches those rows by tune name, because a link cleared by an earlier run
can be given a recording found later. The new record uses that same path:
a row with no link whose tune is in the record gets the recording.

The script stays what it is: it reports before it writes, it writes only
when asked (`--apply`), and it is idempotent — a second run finds the
database in order and writes nothing.

## The site's behaviour

None of it changes. The site plays whatever address the database holds, and
the failsafe watches the ones that die. A recording that dies here is
handled exactly as a recording that died before: the player is replaced by a
notice, and the congregation is told once.
