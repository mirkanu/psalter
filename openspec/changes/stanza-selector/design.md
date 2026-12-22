# Design

## Context

The site already knows everything this change needs, in two places that are not
currently connected.

**The stanza model.** `src/lib/lyrics-structured.ts` parses
`psalm_versions.lyrics_imported_raw` into `Stanza[]`, where a stanza's
`lines.length` equals the metrical line count for the version's meter (CM = 4,
CMD = 8) and `bibleVerseRef` marks the line on which a Bible verse begins. A
verse may begin mid-stanza and may run past the end of one, so a stanza's verse
coverage is not a single verse — `docs/research/scottish-psalter-structure.md`
§3 calls the relationship N-to-N. That doc is the binding source and it is the
reason the labels are derived rather than typed.

**The precenting verse range.** `set_items.verse_range` is a nullable free-text
column. `SetItemRow.tsx` lets a precentor edit it, `PastePsalmsDialog` writes it
from a pasted list, and `PsalmTopBar.tsx:179` renders it as `vv. {range}` between
the psalm label and the tune label. Nothing else reads it: the sing view is shown
every verse of the psalm whatever the range says.

**The two routes.** `/psalms/[id]` is `force-static` with `revalidate = false`,
prerendered for every psalm and cached at the edge for a year.
`/precent/[id]/sing/[pos]` is `force-dynamic` and reads the set item. The sing
view itself (`SingingView.tsx`) is a client component in both cases, and it
already reads `useSearchParams()` for the `?tune=` parameter — so a URL-borne
selection can be read and applied on the client on either route.

**The counter that is not a counter.** `NotationRenderer.tsx:236` sets
`CYCLES_PER_PAGE = 3`, and every "stanza" counter in the sing view counts
`cyclePage + 1` of `totalStanzaPages` — pages of three stanzas. `GlassBottomBar`
prints `Stanza {n} / {m}`; the two pagination groups in `NotationRenderer` print
`Stanzas {n}/{m}`; `StanzaDotIndicator` labels itself "Stanza group X of Y".

## Goals / Non-Goals

**Goals:**

- A selection is expressed once, as a set of stanza indices within one psalm
  version, and is carried in the URL so it is shareable and reload-safe.
- The sing view shows only the selected stanzas, on either route, and the
  precenting set's stored verse range becomes functional.
- Every stanza is labelled by the verses it carries, derived from the data
  already in the database.
- The Stanza Selector works on a 390 px phone: the boxes are reachable, the
  drag gesture does not fight the scroll, and the modal dismisses the way the
  site's other modals do.

**Non-Goals:**

- Making a selection persist against a psalm, or against a precenting set, in
  the database. The precenting set keeps its verse range and gains no column.
- Changing how the inline staff's music is grouped or how the notation is
  rendered. The alignment machinery in `docs/research/lyric-to-note-alignment.md`
  is untouched; the selection only changes *which* stanzas reach it.
- Changing the precenting set's editor, or the paste flow's behaviour.

## Decisions

### The selection lives in a query parameter, not the path

`/psalms/45?stanzas=2,5`.

**Alternative considered: a path segment** (`/psalms/45/stanzas/2-5`). Rejected —
`generateStaticParams` would have to enumerate every subset of every psalm's
stanzas, or the route would have to become dynamic, and either way the psalm
page's ISR and edge-cache behaviour changes for a page every visitor reads.

**Alternative considered: a slug suffix.** Rejected for the same reason, and
because the slug space is already taken (`119-1-8` is a Psalm 119 section;
`45a`/`45b` are versifications). A query parameter cannot collide with either.

The query parameter also keeps the selection out of the static page's identity:
the prerendered HTML is the same for every selection, and the selection is
applied by the client. That is what makes the psalm page's cache untouched.

### Stanza indices are canonical; a verse range is an input

A selection is `number[]` of 1-based indices into one psalm version's stanzas. A
verse range is an *input* that resolves to a set of indices.

This makes the precenting set work with no schema change: `verse_range` stays a
verse range, and is resolved to stanzas at render time by the same resolver the
selector's text field uses. The consequence — a precentor cannot express a
non-contiguous set of stanzas in the set editor — is accepted; the set editor
still edits verse ranges, and this change does not touch it.

**Alternative considered: a new `set_items.stanzas` column.** Rejected for now —
it is a schema change and a migration, and the verse-range column already
carries the intent for the common case (a contiguous run of stanzas). It is the
obvious follow-up if non-contiguous precent selections turn out to be needed.

### The labels are derived in a pure module, not stored

`src/lib/stanza-verse-labels.ts` takes a `StructuredLyrics` and returns, for each
stanza, the verses it carries. A verse that runs into the next stanza is split
into lettered parts, counting from `a`; a stanza that carries one whole verse is
labelled with that verse's number alone; a stanza carrying several verses is
labelled with the range.

Verified against the live database (`npm run check:stanza-labels`, which checks
all 182 psalm versions that carry structured lyrics). Psalm 1
(`psalm_versions.id = 149`, CM) has verse refs on lines 1, 2, 1, 2, 1, 1 of its
six stanzas, and the labels come out as `v. 1a`, `vv. 1b-2`, `v. 3a`,
`vv. 3b-4`, `v. 5`, `v. 6`. Psalm 2's first stanza carries verses 1 and 2 whole
and is `vv. 1-2`. Psalm 119's section `161-168` has six stanzas for eight
verses, and its labels come out as `v. 161`, `vv. 162-163`, `v. 164`,
`vv. 165-166`, `v. 167`, `v. 168`.

**Alternative considered: store the label on `psalm_versions`.** Rejected — it
would be a schema change, and the label is derivable from data that is already
stored and already correct. A stored label would also be able to drift from the
lyrics it describes.

The module lives beside `lyrics-structured.ts` and imports only its types, per
that file's own rule that the alignment pipeline's modules must not modify it.

### The resolution of a verse range to stanzas is the same operation everywhere

`src/lib/stanza-selection.ts` owns three pure operations:

- `resolveVerseRangeToStanzas(range, labels)` — the verse range a visitor types,
  and the set item's stored range, resolved to stanza indices. A stanza is
  selected when it carries *any* verse in the range.
- `parseStanzaParam(value)` — the `?stanzas=` value parsed into indices.
- `formatStanzaParam(indices)` — indices back into the parameter.

Both the selector's text field and the precenting set's stored range go through
the first, so the interpretation the visitor sees under the text field is exactly
what the precenting set will show.

### The selection is applied by the client, on both routes

`SingingView` receives the psalm's `lyricsStructured` and the selection, and
passes the *selected* stanzas down to `NotationRenderer` instead of all of them.
`NotationRenderer` already builds its cycles from the `stanzas` it is given
(`groupStanzasIntoCycles`), so filtering upstream of it regroups the cycles and
the pages for free — no change to the renderer is needed to make the inline
staff show only the selected stanzas.

The alternative — filtering inside the renderer — would have to be replicated for
the lyrics view and the audio player, which read the same stanzas. Filtering
once, at the boundary, is the smaller change.

The consequence is that `/psalms/[id]`'s prerendered HTML still contains every
stanza, and the selection is applied after hydration. For a page whose purpose
is to be read by a person, that is the right trade: the cache, the ISR behaviour
and the edge TTL are all untouched, and the selection is a client-side concern
throughout. `/precent/[id]/sing/[pos]` could filter server-side, but it does not,
so that the two routes behave identically and there is one code path to reason
about.

### The top bar's label is always present

The slot between the psalm name and the tune name already exists — it is where
`precentingVerseRange` renders `vv. {range}`. It becomes a button that opens
the selector, and it renders on every psalm page, reading `all vv.` when no
selection is in force.

The alternative — showing the label only when a selection exists — was rejected:
it would move the tap target in and out of existence, and the visitor would have
to guess that the label is there at all.

### The selector's data comes from a small API route, fetched on intent

The psalm listing's rows (`fetchPsalmListRows`) carry no lyrics, and the
selector needs one version's stanza labels. `src/app/api/psalms/[id]/stanzas`
returns them.

The tile's tap therefore warms two things: the psalm's route payload (because
the selector's All option opens that psalm) and the stanza data (because the
selector needs it). Both are warmed on the pointer signal, by the same
`useTapImminentPrefetch` primitive the grid already uses — the primitive is
extended to accept a second, non-route target rather than a second mechanism
being written.

**Alternative considered: shipping every version's labels in the listing
payload.** Rejected — the listing is a static page whose payload every visitor
downloads, and 184 versions' labels is real weight for a page most visitors use
once.

### The drag-to-select gesture is a long-press, not a drag

The selector's list of stanza boxes has to coexist with the list's own vertical
scroll and with the modal's swipe-to-dismiss (issue #171). A drag that begins on
a box and moves across boxes is a *range* gesture; a drag that begins on a box
and moves vertically is a *scroll*.

The rule: a touch that moves more than 10 px vertically before the long-press
threshold expires is a scroll, and no boxes are selected. A touch that stays
still long enough (400 ms) enters range mode, and from then on the gesture
selects the run of boxes under the finger. A plain tap on a box toggles that one
box. The gesture is implemented with pointer events on the box list, with
`touch-action: pan-y` so the browser keeps ownership of the vertical scroll
until range mode is entered.

**Alternative considered: tap-to-toggle only, with no drag.** Rejected — the
operator asked for drag-to-select, and on a phone selecting four stanzas in a
six-stanza psalm one tap at a time is the wrong shape.

### The counter is renamed, and every counter that names it is renamed with it

`Stanza x/y` becomes `Page x/y` in `GlassBottomBar`, in both of
`NotationRenderer`'s pagination groups, and in `StanzaDotIndicator`'s
accessibility label. The dot indicator's own name and its `data-` attribute stay
as they are — they are internal, and renaming them buys nothing.

`docs/research/visitor-workflows.md` §4 and
`docs/research/scottish-psalter-structure.md` §3 are updated to match.

### The tour gets a step in the initial tour and a step of its own

The initial tour's steps are `prev-next`, `psalm-label`, `tune-fit-report`,
`tune-name`, `view-controls`. The stanza step goes between `psalm-label` and
`tune-fit-report` — that is, after the psalm switcher and before the tune, which
is where the operator asked for it, and it puts the two psalm-related steps
together.

A visitor who has already taken the initial tour gets the stanza step as a
single-step tour of its own, exactly as the tune-fit step is: its own
`localStorage` key, its own trigger, its own copy. The step points at the top
bar's selection label, which — because the label is always rendered — exists on
every psalm page.

### The skip-in-future preference is a `localStorage` flag

`psalter.stanzaSelector.skip`. It is a device-level preference, not a psalm-level
one, which is what keeps it out of the database and out of the URL.

## Risks / Trade-offs

**[The prerendered psalm page still contains every stanza]** → The selection is
applied client-side, after hydration. A visitor with JavaScript disabled sees
the whole psalm. That is the same trade the site already makes for `?tune=`, and
it is what keeps the ISR and edge-cache behaviour of a hot page untouched.

**[The inline staff's melody is unaffected by the selection]** → The tune's ABC
is what it is; a selection chooses which words are sung to it. A DCM tune
(`meter_variant` includes `double_length`) is sung to two stanzas at a time, and
a selection that leaves an odd stanza at the end will under-fill the last cycle.
That under-fill is the existing `groupStanzasIntoCycles` behaviour for an odd
stanza count, so it is not a new failure mode — but it is worth seeing on the
preview.

**[The drag gesture could fight the scroll]** → The long-press rule and
`touch-action: pan-y` are the mitigation, and the gesture is verified on a real
touch device before the change leaves the preview.

**[The top bar gains an element on every psalm page]** → The bar is the tightest
place on a 390 px screen. The label is small, it sits between two existing
elements, and the tune name already truncates at `max-w-[40vw]`. Checked at 390,
768 and 1440 before the change leaves the preview.

**[The verse-range interpretation is not the selection]** → A visitor who types
`2` for a psalm whose second stanza carries verses 1 and 2 selects that whole
stanza, and the interpretation under the field says so. The interpretation line
is what prevents the surprise.

**[A stale selection in the URL]** → A selection names indices into a version's
stanzas. If the lyrics change and the version has fewer stanzas, the indices
resolve to what is there, and any index that no longer exists is dropped rather
than erroring.

## Migration Plan

No data migration. No schema change. The change is additive on the client and
ships as one PR.

Rollback is a revert: the query parameter is ignored by a build without this
change, so a link carrying `?stanzas=2,5` opens the whole psalm. The
`localStorage` flag is harmless if left behind.

## Open Questions

- Whether a precenting set needs to record a non-contiguous set of stanzas. If
  it does, `set_items` gains a column — deferred until it is actually wanted.
- Whether the selection should follow the visitor to the next psalm. The
  decision taken here is that it does not: each psalm's selection is its own, and
  only the skip preference persists.
