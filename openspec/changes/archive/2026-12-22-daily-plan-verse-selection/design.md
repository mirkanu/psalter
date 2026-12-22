# Design

## D1 — The address carries a verse range, not stanza indices

The daily plan knows the day's **verses** (`daily_readings.starting_verse` and
`ending_verse`). It does not know the day's stanzas: a stanza is a unit of the
metre, and which stanzas cover verses 3–7 depends on the psalm version's own
text.

So the link carries the verses: `/psalms/50?verses=1-8`. The psalm page
resolves that range to the stanzas it covers, with the same rule it already
uses for the precenting set's stored range — a verse that runs past a stanza
boundary selects the whole of that stanza.

**Alternative rejected**: the plan pre-computing the stanza indices for all 365
days. That would mean deriving the labels of 365 psalm versions at render
time — fetching the lyrics of the whole Psalter to build one page of links —
and the answer would be baked into a static page, wrong the moment a psalm's
text changed. The range is the fact the plan holds; the stanzas are derived
where the psalm's text is already at hand.

## D2 — The range is an input to the selection, not a second kind of selection

`resolveSelection` already takes a `verseRange` and turns it into indices; the
precenting set uses it. The URL's range goes through the same door.

The precedence is explicit: an address that carries both `?stanzas=` and
`?verses=` shows the stanzas, because those are the more specific statement.
The visitor's own choice always wins over the day's range — and choosing in
the selector *replaces* the range in the address rather than leaving it there
to fight the choice. The range is dropped from the address when the visitor
confirms a selection, including "all verses", because from then on the choice
is theirs and the day's suggestion has done its job.

## D3 — One helper for the day's address

The plan has three places that link to a day's psalm — the calendar cell, the
day's own page, and the homepage's "today's psalm" badge — and they must agree,
or a visitor reaches the psalm by one route and finds it whole.

So the address is built in one place: `dailyPsalmHref(psalmId, startingVerse,
endingVerse)` in `src/lib/daily.ts`, with `dailyVerseRange` beneath it for the
range alone. Both are pure and unit-tested, and `src/lib/daily.ts` already
holds the plan's other pure helpers (`formatPsalmRef`, `getDayOfYear`).

## D4 — A day with no range opens the psalm whole

A range needs both ends. A day with one end or neither carries no range, and
the psalm opens whole — the same as today. The plan's own display already
follows that rule (`formatPsalmRef` shows the range only when both ends are
there), so the two agree.

## D5 — The label names the verses in force

The top bar's label names the verses the selected stanzas carry. With a range
in force it names the range's stanzas — the same label it shows for a range
the visitor typed. A range that resolves to nothing in this psalm keeps its own
text, as the precenting set's range does, so the visitor can see that the
day's range did not land rather than being told nothing is selected.
