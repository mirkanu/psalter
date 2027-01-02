# Design

## 1. What "has not changed tunes from default" means

The reader keeps one tune of their own for a psalm **versification**, and
that pairing is `reader_psalm_tunes`. "Has not changed tunes from default"
is therefore exactly one thing: **the reader has no pairing for this
versification** (`ownTuneId == null`).

The row the operator names is drawn only in that case — with a pairing, the
menu says "Your tune: …" instead. So:

| The reader's state | The line | The rows under it |
| --- | --- | --- |
| no pairing | "No tune of your own yet" | "Change tune" |
| a pairing, not in play | "Your tune: Crimond" | "Make active", then "Unset" |
| a pairing, in play | "Your tune: Crimond" | "Unset" |

The line for a visitor who is not signed in is unchanged: "Keep a tune of
your own", and the row under it reads "Change tune" as well. Tapping it
offers the sign-in prompt, exactly as the heart and the note do — a visitor
has no library to keep a tune in.

## 2. "Change tune" opens the tune picker

The picker is the site's own: `TunePickerDialog`, in its full-table mode,
which is what the sing view's tune switcher and the precent surface both
use. It is given this psalm's tunes — the same list the sing view's switcher
is given (`switcherTunes`: the psalm's alternate tunes, plus the tune in
play if it is not among them) — so the reader sees the tunes they would see
anywhere else for this psalm, searchable, and tiered.

The ⚙ menu closes when the picker opens, as it does when the sign-in prompt
opens.

**What choosing a tune does.** It does two things, in this order:

1. the tune becomes the reader's own tune for this versification
   (`setOwnTune`), which is what the old row did with the tune that was
   already playing;
2. the tune becomes the one in play, by the same mechanism the sing view uses
   to change a tune — the `tune` parameter of the psalm's own address.

The second is a decision, and it is the one to argue about. The row is called
"Change tune", and a reader who picks a tune in a modal and hears nothing
change would reasonably think the modal had done nothing. The pairing is
still what "Open psalms with my own tune" uses, so the reader's preference
is honoured the next time they open the psalm.

If the operator meant the picker to set the pairing only, the change is one
line: the second step is dropped, and "Make active" then does the work.

## 3. "Make active"

The row appears **only** when the reader has a pairing and that tune is not
the one the psalm is playing (`ownTuneId !== activeTuneId`). That is the
common case for a reader who has "Open psalms with my own tune" switched
off: the psalm opened with the recommended tune, and their own tune is
waiting.

Tapping it makes their own tune the one in play — the same `?tune=` change
the sing view makes. The pairing is not touched: the reader still keeps it,
and it is still what their psalms open with if they ask for that.

The row is drawn above "Unset", because making a tune active is a smaller
thing than throwing the pairing away, and the order says so.

## 4. "Unset"

The row that cleared the pairing read "Remove your tune"; it now reads
"Unset". The icon stays (the bin), the action stays: the pairing is
dropped, and the reader keeps no tune of their own for that versification.

## 5. The marks on the psalm listing

### What the reader's marks are

Three kinds, all keyed to the psalm **versification**:

| The mark | Where it is kept | What it means on the listing |
| --- | --- | --- |
| the heart | `reader_favourites` with kind `psalm` | the reader has marked this psalm as a favourite |
| the note | `reader_notes` with kind `psalm` | the reader has written a note on this psalm |
| the tune | `reader_psalm_tunes` | the reader keeps a tune of their own for this psalm |

### How they reach the listing, and what it costs

The psalm listing is **statically rendered** (`force-static`, `revalidate =
false`) and the `cprc.co.uk` zone caches it for a year at the edge, with the
edge's TTL overriding the origin's headers. Nothing about a reader may be in
that HTML — a cached page with one reader's marks in it would be served to
everybody.

So the marks are fetched **in the browser**, by a new endpoint:

```
GET /api/reader/marks
→ 200 { favourites: [12, 40], notes: [12], ownTunes: [40] }
→ 401 for a reader who is not signed in
```

The ids are psalm **version** ids, which is what the tiles carry
(`PsalmRow.versionId`).

What it costs:

- **the cached HTML does not change** — the listing is the same static page
  it was, and the edge cache is untouched;
- **an anonymous visitor pays nothing** — the fetch is made only when
  `authClient.useSession()` says there is a reader, and that session call is
  the one the site header already makes on every page;
- **a signed-in reader pays one small JSON request**, after the page is
  already on screen, and the icons appear when it answers. The listing's
  first paint is not delayed by it;
- the fetch is made **once** for the listing, not once per tile.

### The icons

Three icons from `lucide-react`, the same three the library page uses: the
heart (`Heart`), the note (`NotebookPen`) and the tune (`Music4`). They are
drawn in the tile's bottom-right corner, over the tile, and they are the
tile's only decoration — the tile's size does not change, so the grid stays
even.

Each icon carries a title and an accessible name ("You marked this psalm as
a favourite", "You have a note on this psalm", "You keep a tune of your own
for this psalm"), because an icon alone says nothing to a screen reader.

### Advanced Filters

The three icons are options in the panel that already holds "Show first
line", "Show meter" and "Show recommended tune":

| The option | What it does |
| --- | --- |
| "Show favourites" | draws the heart on the psalms the reader has marked |
| "Show notes" | draws the note on the psalms the reader has written about |
| "Show my tunes" | draws the tune on the psalms the reader keeps a tune for |

They are **on by default**, because the operator asked for the listing to
show the reader's own marks; the panel is where a reader turns them off.
They are remembered in `localStorage`, like the other three, and they do not
count as "advanced filters" for the panel's own bookkeeping — a reader who
has not touched them has not filtered anything, and the panel does not open
itself on their account.

The listing is also used inside the modal psalm picker, where the marks are
not fetched at all: the icons are the listing page's business, and the
picker's own load is left alone.
