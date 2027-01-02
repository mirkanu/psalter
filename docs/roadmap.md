# Roadmap — CPRC Psalter

**This file is the ordered plan.** It exists because OpenSpec cannot hold it:
OpenSpec's unit is *a change* — one proposal, one spec delta, one set of
tasks — and it has no concept of "these changes, in this order". Every
workstream below gets its own OpenSpec change under `openspec/changes/`, and
this file says which one comes next and why.

Read it before proposing anything. `openspec/config.yaml` points here, so
every proposal written by an agent inherits this context.

## The three layers

| Layer | Holds | Lifecycle |
|---|---|---|
| **This file** | The order, the decisions, the gates | Updated as work lands; every change PR touches it |
| **OpenSpec change** (`openspec/changes/<date>-<name>/`) | One workstream: proposal, spec delta, tasks | Archived when the work is done; its spec delta is synced into `openspec/specs/` |
| **GitHub issue** | The per-item durable record: claim, findings, outcome | Closed when the work lands |

`.planning/` is **not** used — it is frozen GSD history, readable, never
written.

## The gate on everything

Merge to `master` via PR → deploy to the preview (`psalter-preview deploy`
on the gsd-dev box) → **the operator tests it in a browser and says it is
good** → only then `bash scripts/deploy.sh` on the production VPS.

A green test suite or a successful preview deploy is not sign-off. Until the
operator has tested on the preview, production is left alone.

## Decisions on the table

| Item | Decision | Why |
|---|---|---|
| **#30** — 35 of 172 tunes have no `score_jpg_url` | **Deferred, not worked.** Not in any workstream | Requires significant human input (which tunes, which image source). Deferred by the operator, 2026-12-19 |
| **#28** — melisma decisions: 21 NULL, 77 `not_approved` | **Deferred, not worked.** Not in any workstream | Requires significant human input (per-tune editorial decisions). Deferred by the operator, 2026-12-19 |
| **#204** — a recording can die between two audits | **Delivered** — close the issue | Implemented by the archived change `2026-12-16-catalog-recording-failsafe` (failsafe + once-per-recording email) |
| **#26** — Airtable exit verification | **Verified in runtime; needs a subscription decision** | No Airtable API call remains in `src/` — only in one-off backfill scripts (`migrate-airtable.ts` and friends). The Airtable subscription is still a cost line; cancelling it is the operator's call |
| **#33** — REQUIREMENTS.md traceability rows | **Stale, close** | It refers to the GSD `requirements.mark-complete` tooling and `REQUIREMENTS.md`, which no longer exist. Planning is OpenSpec now |
| **#41** — re-wire OCR solfège with a Vercel-stored key | **Stale, close** | Superseded by **#42**, which is itself deferred (needs a fresh Anthropic key — a cost decision). The Vercel/Neon framing no longer matches the VPS/Postgres deployment |
| **#192** — the site never plays the YouTube recordings it holds | **Implemented and archived** — `openspec/changes/archive/2026-12-21-recordings-provider-agnostic/` | Verified 2026-12-19: `TuneAudioPlayer` (the only YouTube-capable player) is rendered nowhere, and `YouTubeEmbed` is used only by `/dev/notation-compare`. 108 of 172 tunes hold a `youtube_url` that is never played — 95 of them YouTube links that resolve, 13 addresses that are not YouTube links at all. No tune holds a YouTube recording *without* a SoundCloud one, so the win is resilience: the recording survives the loss of one provider. Implemented, merged and archived (2026-12-21); the preview is deployed and the operator's phone test is the gate before production |
| **#42** — OCR re-enable | **Deferred** | Needs a fresh psalter-scoped Anthropic key: a spend decision, not a build decision |
| **#60** — bot protection | **Open question, not planned** | Answer it deliberately, with the zone's own posture in mind (`cprc.co.uk` runs `security_level = medium` with `browser_check`, which already challenges non-browser clients) |

## Workstreams, in order

### Workstream 1 — Tracker hygiene (no code change)

*Smallest work, and it makes the rest of this file trustworthy.*

- Verify and close **#26** (record the verification, leave the subscription
  decision to the operator).
- Close **#33** and **#41** as stale, with the reason above.
- Close **#204** as delivered, pointing at the archived change.
- Re-word **#30** and **#28** so they carry the verified current numbers
  (35 NULL JPGs; 21 NULL / 77 `not_approved` melisma decisions) and the
  "deferred — needs human input" state, so no session re-opens them.
- Milestone the 18 open "Beta enhancements (not started)" issues into named
  sprints so the order below is visible in GitHub too.
- Tidy the repo and bring `README.md` up to date (**#75**).

### Workstream 2 — The browser cache (the last real defect) — **DONE 2026-12-19**

*OpenSpec change: `openspec/changes/browser-cache-revalidation/` (PR #237).*

After any deploy, a returning visitor's own browser could serve the pre-deploy
HTML for a year: its JS chunks are gone, the client throws `ChunkLoadError`,
and the page shows "Could not load this psalm".

**Verified live 2026-12-19 on the production domain:**

- Origin, direct to the VPS (`127.0.0.1:3005`): `Cache-Control: public,
  s-maxage=31536000, stale-while-revalidate=604800` — **no `max-age`**.
- Through Cloudflare (`psalter.cprc.co.uk`): `Cache-Control: public,
  max-age=31536000, s-maxage=31536000, stale-while-revalidate=604800`,
  `cf-cache-status: MISS`.

The browser's one-year cache was imposed by the cache rule's `browser_ttl` in
`override_origin` mode — the rule overrode the origin's own header. The edge
half of this was fixed at deploy time (**#151**: the deploy purges the
`cprc.co.uk` edge cache with `PSALTER_CF_CPRC_CACHE_PURGE_TOKEN`); the browser
half was explicitly out of scope then and is now closed.

**What was done.** All seven psalter rules in the `cprc.co.uk` zone's *psalter
cache settings* ruleset now carry `browser_ttl: {"mode": "respect_origin"}`.
`edge_ttl` is unchanged; the precenting rule is unchanged; every rule in the
ruleset carries `http.host eq "psalter.cprc.co.uk"`, so the apex and `www` are
untouched.

**Measured, not assumed** — in a real Chromium, A/B'd on the same URL: the old
value gave `fromDiskCache: true` on the second visit (the browser served the
year-old document without asking), the new value gives `fromDiskCache: false`.
The edge still answers `cf-cache-status: HIT`.

**The credential.** `PSALTER_CF_CPRC_CACHE_RULES_TOKEN` — Cache Settings Read +
Write on the `cprc.co.uk` zone only — minted 2026-12-19. The purge token holds
Cache Purge only and cannot even read the ruleset. Cloudflare **Access**
service tokens carry no zone API permissions at all, so they cannot do this
work; the account's global key is what can mint the token.

**Still open in this area (not this workstream):** the edge holds T2 HTML for a
year even when the *content* changes rather than the code — a psalm's study page
edited in the database stays stale at the edge until the next deploy's purge.
That is a content-freshness question, not a deploy-correctness one, and it is
recorded in `docs/research/cache-tactics.md` §6.

### Workstream 3 — The operator-suggested features — **DONE 2026-12-19**

*All four were asked for by Emily-Kate while using the beta preview, all are
small, all are checkable on the preview. Planned as one OpenSpec change —
`openspec/changes/operator-suggested-features/` (PR #239) — with four
capability deltas, built in this order, and implemented in PR #240.*

1. **#169** — breadcrumbs on the section pages (Tunes, Explore, Psalms).
   **Done:** one shared `src/components/Breadcrumbs.tsx` — a `<nav>` with an
   ordered list, the last crumb the current page and not a link — used by
   the section pages, the tune page and the four explore sub-pages (which
   had hand-written copies of the same trail). It emits a `BreadcrumbList`,
   costs no request (ordinary links through `src/components/Link.tsx`), and
   fits a 390 px phone: the middle crumb truncates, and an over-long trail
   collapses to `Home / …` where the `…` links to the section.
2. **#170** — make the single-tune page tabs prominent, and mark the active
   tab's content. The psalm page's tabs change with it: the two surfaces
   share one tab style deliberately. **Done:** the strip is a segmented
   control (a filled, rounded container with an inset selected segment, the
   3 px active underline kept), and the active panel gets a surface
   background and a border, so the region below the strip reads as a panel.
   The `?tab=` contract, the keyboard and the ARIA behaviour are unchanged.
3. **#171** — dismiss popup surfaces with a swipe gesture, not only a button,
   a backdrop tap or Escape. One shared mechanism across the onboarding-tour
   bubble, the psalm picker modal and the tune picker modal; a downward
   gesture, which cannot collide with the sing view's horizontal stanza swipe.
   **Done:** a vertical mode on the repo's own `useSwipeGesture` hook
   (same direction lock, same commit threshold) plus
   `src/hooks/useSwipeToDismiss.ts`, which makes the gesture touch-only,
   leaves a scroll inside a panel to the scroller, refuses a swipe that is
   too short or too slow, and honours `prefers-reduced-motion`. The two
   modals dismiss through the controlled `open` / `onOpenChange` path, so
   Base UI still runs its close animation and restores focus.
4. **#155** — a wireframe placeholder while the tune score JPG loads (it is
   the slowest thing on a psalm page). The images reserve no space today, so
   this needs an aspect box as well as the wireframe. **Done:**
   `src/components/ScoreImageFrame.tsx` — an `aspect-[4/3]` box that reserves
   the image's place, a wireframe shaped like a scanned page (a wide band,
   ruled lines, a caption) until the image arrives, and `object-contain` so
   the eight tunes whose scans are not 4:3 are letterboxed rather than
   cropped. The request itself is unchanged, and a tune with no scan shows no
   wireframe at all.

**Verified:** the test suite and the type check pass (the 24 failures the
suite reports are the same 24 `master` reports — DB- and request-scope
dependent tests, unrelated to this work); the breadcrumbs, the tab strips
and the score placeholder were checked in a browser at 390 / 768 / 1440 on
both pages; the swipe dismissal was driven in a browser with touch
emulation — a deliberate downward swipe dismisses the psalm picker, the tune
picker and the tour bubble, while a short, upward, sideways or
scroll-inside-the-list gesture does not. The operator's own test on the
preview (`https://psalter-beta.gsdlabs.dev`) was the last gate before
production. **The operator tested it on their phone and approved it on
2026-12-20**, so task 3.9's iOS Safari check is done, and the change is
archived (`openspec/changes/archive/2026-12-20-operator-suggested-features/`,
its four deltas synced into the main specs). The four issues (#169, #170,
#171, #155) are closed, each with a comment saying what changed and what
was verified.

**Production deploy is deliberately still outstanding.** The operator asked
for this batch to be closed out without deploying; the deploy is a separate
step and needs its own word. Production still serves the build from before
this work.

**One correction after the operator’s test (PR #242).** On iOS Safari the
picker modals were taller than the area the phone could show — `vh` is the
*large* viewport there — so the header, and with it the close button, sat
off the top of the screen, and the only thing on screen was the scrolling
psalm list, where a gesture belongs to the scroller. The modal could then
be closed neither by swipe nor by any other way. The modals now size
themselves against the *dynamic* viewport and start 5dvh from the top, and
a gesture that begins inside a scroller no longer moves the surface at all.
On a desktop nothing moves.

**And one more from the same test (PR #244).** The swipe worked but looked
like nothing happened: the surface did not move under the finger, a drag let
go early snapped rather than returned, and the modal simply disappeared.
The dismissal is now visible — the surface follows the finger, springs back
when the gesture is let go early, and slides off the screen before it closes
— and the surfaces that can be swiped away now say so, with the platform’s
grabber: a short centred bar, on touch devices only, clear of the ✕ in the
corner.

### Workstream 4 — The two urgent bugs of 2026-12-20 — **DONE 2026-12-20**

Two bugs raised on 2026-12-20, both `bug` + `priority:high`, both planned as
their own OpenSpec change — they are unrelated, and one change is one
coherent outcome.

1. **#249** — `/psalms/143` raises a red "Meter mismatch" banner although the
   psalm and the tune agree. Psalm 143 Second Version carries the doubled
   meter `66 66 D`; its primary tune (*I Need Thee*) carries `66 66`; the
   shared comparison in `src/lib/meter-mismatch.ts` reads the raw strings.
   Change: `openspec/changes/2026-12-20-meter-mismatch-doubled-meter/` —
   normalise the doubled-meter suffix on both sides of the comparison.
2. **#247** — in the iOS "Add to Home Screen" build the site's chrome sits at
   the very top of the phone, hard against the status bar. The site lays out
   under the status bar on purpose (`viewportFit: cover`,
   `statusBarStyle: black-translucent`), so it owns that band — and it
   reserves it only as far as `env(safe-area-inset-top)` reports, while
   three other places (the sing view's top bar, the sing view's height, the
   loading placeholders) each express the inset their own way. Change:
   `openspec/changes/2026-12-20-ios-standalone-top-inset/` — one reserved
   top value, guaranteed in standalone mode, used by every dependent piece
   of chrome.

Both are claimed on their issues, both are merged, both were tested on the
preview by the operator, and both are **deployed to production** (build
`azUMAyziXlXkx0S8vkc4j`). Verified on production: `/psalms/143` shows no
meter mismatch banner, while a genuine disagreement still warns
(`/psalms/119-153-160`, CM against *Aurelia*'s `76 76 D`); the sing view still
does not scroll the document.

**#247 took four passes, and the cause was not ours.** The first reserved the
status-bar band inside the site (a guaranteed 47px plus an 8px gap, marked
before the first paint). The operator tested it on their phone: it cleared
the clock, but the band was still painted by the site — "the website top
menu is now only 10% or so shaded" — and the drawer and the modals were still
drawn under the clock. The second handed the band to iOS (`statusBarStyle:
'default'`, so iOS draws the status bar and starts the web view below it).
The third removed the frost from the surfaces at the top of the viewport,
because the operator's observation — pulling the page down a little made the
softness disappear — pointed at the scroll boundary. **The fourth found the
real cause by searching rather than guessing:** *iOS 26 and later draw a
progressive blur over the top of an installed web app*, about 40pt past the
status bar, at rest, and **no meta tag turns it off** (WebKit bug 325807;
the same bug in gravesisme/planestro#558, fixed and confirmed on an iPhone in
November 2026). WebKit leaves the blur out when the box it finds 4px under
the middle of the top edge is fixed or sticky, nearly as wide as the page,
and has a background — so the site now carries a fixed, full-width strip at
the top edge with a background clipped to text (it paints nothing, and takes
no taps), shown only in an installed app on iOS.

What the site keeps: the opaque status bar, the site painting nothing in the
band, one shared value (`--psalter-top-inset`) read by the chrome that
stacks below the header, and the overlays carrying the inset themselves.
iOS caches the status bar style when the app is added to the home screen,
so the operator had to remove the app and add it again — worth remembering
for any future change to the status bar.

### Workstream 5 — Recordings

*Planned as two OpenSpec changes, both open:*
`openspec/changes/archive/2026-12-21-recordings-provider-agnostic/` (issue **#192**, delivered and archived) and
`openspec/changes/tune-fit-feedback-and-usage/` (issues **#138** and **#96**).
The dependency map between them is in
[`openspec/changes/README.md`](../openspec/changes/README.md). They are independent
of each other; **#192 first**, because it is the larger user-visible win.

1. **#192** — play the YouTube recordings the site already holds. A
   provider-agnostic recording source (SoundCloud widget when the SoundCloud
   recording plays, YouTube embed when it does not), with a layout decision
   as well as a wiring one: the sing view's mini bar is 80 px tall in
   recording mode and a 16:9 embed does not fit that profile — it has to
   work on a phone.
   *Change: `openspec/changes/archive/2026-12-21-recordings-provider-agnostic/`. The 16:9 embed is
   played **inline, in the very slot the SoundCloud embed occupies** — the same
   position, the video's own aspect ratio — rather than in a panel, because a
   panel covers the lyrics the visitor is there to sing. It is never played
   below the provider's smallest working player (248×140, measured on the
   preview: below that the embed is a poster with the video positioned
   off-screen, so it looks like a recording and does nothing when it is
   tapped), so the sing view's mini bar grows from 80 px to 160 px to hold
   it — 80 px of the sing view's scroll region, against the whole screen the
   panel covered. The `youtube_url` column also holds 13 addresses that are
   not YouTube links; they are recorded and excluded, and five of them (four
   duplicates of the tune's own SoundCloud recording, and one link to another
   tune) are cleared by the existing repair script.*
   *Status: implemented and merged (PRs #266, #267), deployed to the preview,
   awaiting the operator's phone test before production.*
2. **#138** — capture "this tune does not fit this psalm" feedback. This is
   the input to a recommended-tune revision, and it feeds **#96**
   (`referencedBy` metadata on psalm rows, so unused tunes are visible and
   cheaply evictable).
   *Change: `openspec/changes/archive/2026-12-22-tune-fit-feedback-and-usage/`, with #96 — **delivered and archived** (2026-12-22).
   **#96 is re-scoped**, and the reason is recorded in that change's design:
   the `referencedBy` JSONB column the issue proposed is obsolete twice over —
   the Neon storage rationale died with Neon, and the reference graph it would
   have held already exists in `psalm_version_tunes` and is already surfaced by
   the tune list and the tune page. What survives is the visibility half: what
   was really sung (`service_items`), what precentors chose (`set_items`), and
   which tunes nothing references — **69 of the 172** today.*
   *Status: implemented and merged (PRs #274–#282), **deployed to production on
   2026-12-22** with a changelog post, and archived. The reports are read at
   `/admin-only/tune-fit-feedback`; the tunes nothing references are at
   `/admin-only/unreferenced-tunes`. **The usage figures on the public pages were
   withdrawn** at the operator's word (2026-12-21) — "Used in 25 recorded
   services" on the tune page and the Usage column in the tune list said little
   to a visitor; the query behind them stays, because the report reads it. The
   admin menu those three pages need is issue **#278**.*

### Workstream 6 — The verse selector

*Planned as three OpenSpec changes: one delivered, two in flight.*

**#284** — a visitor cannot choose which stanzas of a psalm to sing. The site's
only verse-selection surface was the precenting set's free-text `verse_range`,
which is display-only. Change:
`openspec/changes/archive/2026-12-22-stanza-selector/` — **delivered and
archived** (2026-12-22). The selection is a set of stanza indices carried in
`?stanzas=2,5`, the labels are derived and never stored, and the notation
renderer is untouched: the filter happens upstream of it.

Two changes followed, both planned on 2026-12-22 from what the operator found
while using it:

1. **#289** — in precenting mode the bottom line of the lyrics is covered by
   the bottom bar. The sing view's region is a fixed height that subtracts the
   chrome stacked above it — the site header and the top bar — and the precenting
   route stacks a third piece of chrome above that: the green precenting bar,
   36 px, whose height was never subtracted. The region's bottom ran 36 px past
   the viewport, and the document became scrollable by the same 36 px, which
   breaks the sing view's own rule that its document does not scroll
   (`docs/research/visitor-workflows.md` §5). Change:
   `openspec/changes/archive/2026-12-22-precenting-layout-inset/` — the bar's
   height carried as `--psalter-precent-inset`, subtracted by the region's
   arithmetic and by the route's loading skeleton.
2. **#290** — the verse selector's own seven: the interface says "stanza" where
   the visitor knows verses, the verse-range field cannot be typed on a numeric
   keypad, a psalm with many stanzas does not lay out, the drag gesture is
   undiscoverable, a swipe selects only the boxes the finger crossed, and the
   grid takes half a second to appear empty. Change:
   `openspec/changes/archive/2026-12-22-verse-selector-polish/`.

The two are independent: the layout fix is in the sing view's geometry, the
polish is in the modal's copy and gestures, and neither needs the other.

**Both are delivered, merged and deployed to the preview** (PRs #291 and #292).
The layout fix was measured on the preview at 390×844: the region's bottom is
now at the viewport's bottom instead of 36 px past it, and the document's
scroll height is the viewport's height. The selector's seven were verified the
same way — the modal scrolls with Psalm 18's 42 verses on a 360×640 phone and
the footer stays put, a hold-and-swipe selects the whole run (1–4, not 1 and
4), a swipe inside the grid leaves the modal open and a swipe outside it
dismisses it, and the grid shows twelve placeholder boxes while the labels
load.

**Then the operator found a regression in the layout fix** — in precenting mode
the lyrics could no longer be scrolled — and two things in the selector: the
dash and the comma closed the keyboard, and "Choose these verses" did not open
the psalm. Two more changes, both planned on 2026-12-22:

3. **#296** — the precenting layout fix crossed a client boundary. The bar's
   height was exported from a `'use client'` module, so the server page got a
   client reference instead of the number; the invalid custom property made the
   region's `calc()` invalid, the region grew to the height of its content, and
   the lyrics were clipped instead of scrolled. Change:
   `openspec/changes/archive/2026-12-22-precenting-region-height/` — the
   height in a plain module, and a check that no server module imports a
   *value* across the boundary. The probe that caught it drives the **real**
   route: the probe that went with the first fix simulated the bar, so it set
   the property to the value the page *meant* to set and could not see that
   the page set something else.
4. **#297** — the dash and the comma closed the keyboard, and "Choose these
   verses" did not open the psalm. Change:
   `openspec/changes/archive/2026-12-22-verse-selector-apply-and-keyboard/`.

5. **#303** — the daily reading plan should open the psalm on that day's
   verses. The plan knows the day's verses and not the day's stanzas, so the
   day's link carries the range — `/psalms/50?verses=1-8` — and the psalm page
   resolves it against its own text. Change:
   `openspec/changes/archive/2026-12-22-daily-plan-verse-selection/`.

**Production is untouched**, and stays that way until the operator says so.

### Workstream 7 — The syllabification (the words the site sings)

*OpenSpec change: `openspec/changes/syllabification-port-and-display/` (PR
#310). Issues **#308** and **#309**.*

The syllables the site prints were split by `nlp-syllables` plus a hand-written
override table, and were only ever visible under the notes. Two things change:

- **The splitter.** The metrical syllabifier from [Dieuwe de Boer's
  open-1650](https://github.com/kadencartwright/open-1650) (MIT) is ported into
  `src/lib/syllables/`. It is given a number of syllables and works out where
  the boundaries inside a word fall. Only the *code* was taken — none of the
  upstream corpus, whose underlay layer is CC0-intended but not formally
  dedicated and whose text is not ours.
- **A permanent backup.** Every distinct word's split before the change is in
  `data/syllabification/legacy-word-splits.json`, and the old splitter stays
  behind one switch. A revert is one edit, and it is exact: the legacy
  rendering is byte for byte what it was.
- **A toggle.** The sing view's settings menu gains a **Syllables** row
  (`Off | On`), remembered on the visitor's device, which prints the split in
  the lyrics of every view except the inline ones — which already print the
  syllables under the notes.

The count of a line placed under notes cannot move: the splitter is asked for
the count the site already has, and `npm run check:syllabification` measures
that over the whole corpus — **no** line of the 8,814 draws a different
number of syllables, before the metre or after it, and the letters of every
line are the same. 112 lines draw their syllables differently, and every one
of them is a fix ("ever- las- ting" → "ever- last- ing", "she- pherd" →
"shep- herd").

Where the split is only printed, it is **not** fitted to the metre: 2,219 of
the 8,814 lines do not add up to their metre's count, and fitting them means
dividing a word that is not divided in the singing. The lyrics show the
syllables the site sings.

**Open for the operator:** the hyphenation patterns the upstream splitter uses
(`hyphenation.en-us`) carry no licence statement, so they are not used — the
port keeps a seam where a licensed pattern source would go.

### Workstream 7a — The sung syllables, kept (the LLM's division)

*OpenSpec change: `openspec/changes/archive/2026-12-27-llm-syllabification/`.
Issue **#311**. Delivered and archived 2026-12-27; **not yet in production**.*

The ported splitter is still an algorithm, and the operator's own hand-setting
of Psalm 1 (`data/syllabification/hand-setting-psalm-1.txt`) shows what an
algorithm cannot know: it divides "si-tteth", "a-ppear", "as-sembly" and
"un-god-ly", and it fits CM 8.6.8.6 exactly, line for line. No splitter
reproduces it.

The hand-setting also shows why the unit has to be the **line**: the metre
counts a line, not a word, so the same word is sung differently in two lines
of the same psalm. So:

- **A permanent store, one row per metrical line**
  (`psalm_line_syllables`), holding the line's words divided into their sung
  syllables — one entry per word, so that no word is lost and the elided
  forms are marked as elided.
- **The stored division is what the site sings and prints.** The automatic
  splitter stays behind its switch, for a line with no stored division.
- **A generator that asks a model and keeps only what it can check**: the same
  number of words, in the same order, with the same letters, and the
  punctuation of each word on the last of its syllables. A line whose
  syllables do not come to the metre's count is asked for again.

**What it delivered.** 8,042 of the corpus's 8,814 lines carry a division, and
**7,674 of them (95.4%) come to the number of syllables their metre asks for**
— against 74.4% for the legacy splitter and 74.6% for the ported one. Against
the operator's hand-setting, 23 of Psalm 1's 24 lines are reproduced exactly.
The record is `data/syllabification/model-line-divisions.json`; the report over
the whole corpus is `data/syllabification/corpus-report.md`.

**Open for the operator:** the change is approved and archived but **not
deployed to production** — the operator's word is still to come. The 772 lines
the model could not answer, and the 264 words it divided more than one way,
are also still open.

**And the record is now public.** The divisions are published as a repository
of their own —
[**mirkanu/scottish-psalter-syllables**](https://github.com/mirkanu/scottish-psalter-syllables)
— so that they can be corrected by hand and by others, and so that the
record is not ours alone. It is in three layers: the words as plain text,
one file per psalm; the divisions in a JSON that names the file each belongs
to; and the two together, for reading. The README carries the background,
the reference to the open-1650 splitter this work improves on, and the
plain statement that **human review is still needed**.

The site does not consume the public repository yet — it reads its own
table, which holds the same divisions. That is the next step of the loop,
and the proposal is in
[`docs/proposals/public-psalter-syllables-repository.md`](docs/proposals/public-psalter-syllables-repository.md).

### Workstream 8 — The reader's own plan — **on the preview, not on production**

- **#322** — a precentor wants the Psalter in a plan they can actually sing: the
  standard 365-day plan, or the same material cut into days of at most *x*
  stanzas, with their progress kept against their account.
  - Change: `openspec/changes/archive/2027-01-01-custom-daily-plan/`.
  - The plan is **derived**, never stored: the material is the daily plan's own
    365 readings, and the cut is recomputed from them, so a change to a psalm's
    text moves the plan with it.
  - A tick is recorded against a **stanza** — a psalm version and a stanza
    index — and not against a day's position in the plan. That is what makes the
    progress survive a change of *x*: the stanzas stay the same when the plan is
    regrouped around them.
  - Measured against the live data: 365 readings, 2,044 stanzas of material,
    365 days in the year plan, and 511 days at *x* = 4. The two cuts hold the
    same stanzas in the same order — checked, not assumed.
- **#326** — the operator's hands-on test of #322 found that the plan page does
  not yet read as a plan a reader *uses*.
  - Change: `openspec/changes/archive/2027-01-01-custom-plan-redesign/`.
  - The page now opens in **Build mode** — the reader is offered the choice
    before there is a list of days to look at — and the options hide behind
    "Edit plan" once the plan is confirmed. A "built" flag on `custom_plans`
    records the confirmation.
  - The list is short: ten days ahead at a time, the last three sung days at
    the top, and the days before those behind "Show previous".
  - Ticking a day marks it done and, half a second later, opens the psalm. The
    day no longer carries a hyperlink.
  - A new option, "limit to a single psalm a day", on by default. It applies
    to the custom split only: the 365-day plan's days are the daily plan's own
    readings, and splitting its two-psalm days would make it longer than 365.
  - `/daily` is now two tabs — the standard calendar and the custom version —
    and the reader's browser remembers which one they last used. The home
    page's Daily card offers the custom version beside the psalm for today.
- **#329** — the plan is shown *in* the tab, not on a page of its own.
  - Change: `openspec/changes/archive/2027-01-01-custom-plan-in-the-daily-tab/`.
  - The daily plan's page is a static route, and the plan's days are computed
    on the server, so the plan cannot be in the page's HTML: the tab fetches
    it when it is opened, and only for a reader who opens it.
  - `/daily/custom` keeps working as an address and leads to the tab, so the
    home page's pill, the sign-in callback and any bookmark all end up in the
    one place the plan lives.

### Workstream 8a — The reader's own account and library — **on the preview, not on production**

- **#325** — public user accounts: a visitor makes their own account, and
  keeps their own things with it.
  - Changes: `openspec/changes/2027-01-01-reader-accounts/` (the account) and
    `openspec/changes/2027-01-01-reader-personal-library/` (the library). The
    library depends on the account, and the map is in
    `openspec/changes/README.md`.
  - The account: a first name and a last name are both asked for and both
    kept apart, and the operator is emailed with the account's details the
    moment it is made. The reader is signed in at once and may confirm their
    address afterwards — the confirmation is a courtesy, not a gate.
  - The library: a heart in the ⚙ menu marks a psalm; a note may be written on
    a psalm or a tune; a tune may be kept for a psalm versification; and the
    reader's psalms may open with their own tune or with the recommended one.
  - Everything a reader keeps is keyed to the psalm **versification** — 45a and
    45b are different texts with different tunes — and to the tune's id.
  - The unit of a favourite is the versification; the whole library is at
    `/my-psalter`.
  - **#337** — the follow-ups after the operator's hands-on test: "My Psalter"
    before "Log Out" in the navigation; the question about how psalms open
    sticks once it has been asked (closing it counts as being asked) and is
    asked when a psalm with a pairing is opened rather than at the moment the
    pairing is made; and the ⚙ menu shows the reader's own things to a
    visitor who is not signed in, with a prompt that says an account is what
    it takes.
  - **#339** — the operator's own hands-on test, again: the ⚙ menu's tune rows
    speak in the reader's words — "Change tune" opens the site's tune picker,
    "Your tune: Crimond" names the tune, "Make active" puts the reader's own
    tune in play, and the row that clears the pairing reads "Unset" — and the
    psalm listing shows the reader's own marks, a heart, a note and a tune,
    with three options in Advanced Filters that turn them off.
    Change: `openspec/changes/2027-01-02-reader-marks-and-tune-picker/`. The
    listing is statically rendered and edge-cached, so the marks are fetched
    in the browser and only for a reader who is signed in; the cached HTML
    does not change.

### Workstream 9 — Larger work, later

- **#22** — expand admin inline-edit to cover all tune and psalm metadata.
- **#20** — full audit of syllable-to-note alignment across approved tunes,
  against `docs/research/lyric-to-note-alignment.md`.
- **#86** — Messianic features on both `/explore` and `/psalms/[id]`.
- **#4** — auto-crop white margins from tune score JPGs.
- **#3** and **#1** — staff split-leaf digital notation and inline staff
  zoom: history and future direction. Code paths are preserved on `master`;
  these are decisions to revisit, not bugs.
- **#23**, **#152**, **#35**, **#68**, **#9**, **#7** — also in the
  "Beta enhancements" milestone, and also not yet in a workstream of their
  own. They are candidates for the next planning round.

## Open issues not yet in a workstream

Nothing open is dropped silently. These are open and unassigned; each needs a
decision — into a workstream, deferred, or closed.

| Issue | What it is |
|---|---|
| **#224** | The homepage "New" banner should link to the major changelog only, ignoring minors |
| **#223** | A new precenting set should default to PM if the user's last selection was PM |
| **#198** | The share thumbnail is wrong (Facebook and friends) |
| **#201** | Every recording the site plays is another congregation's upload — should the church host its own? A decision, not a build |
| **#60** | Bot protection — see the decisions table above |
| **#11** | Discussion: a separate revision-tracked repo for CPRC recommended-tune decisions |
| **#42** | OCR re-enable — deferred, needs a fresh Anthropic key |
| **#26** | Airtable subscription — the code is clear of Airtable; the cost line is not |
| **#27** | Phase 14 Launch Polish — historical closure record |
| **#30**, **#28** | Deferred for human input — see the decisions table |

## How a workstream ends

1. The OpenSpec change's tasks are ticked and its spec delta is synced into
   `openspec/specs/`.
2. The change is archived under `openspec/changes/archive/`.
3. This file moves the workstream down (or marks it done) and records what
   was deliberately left out.
4. The GitHub issue is closed with what changed, what was measured, what was
   verified, and what was deliberately left out.

**Last updated: 2026-12-23.**
