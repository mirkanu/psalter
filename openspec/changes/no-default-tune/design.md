# Design — no-default-tune

## Context

A psalm version can have **no tune at all**: the versification is not linked
to a primary tune. Psalm 6's second version (6b) is one — the first version
(6a, the recommended one) has a tune, the second has none.

Two things go wrong for the visitor there:

1. **The notice is about the wrong thing.** The notation renderer's
   "Meter shape unknown" banner is driven by the *tune's* meter
   (`tuneMeter`). With no tune there is no meter, so the banner fires — and it
   tells the visitor that "this tune has no meter recorded" about a tune that
   does not exist. The versification's own meter (CM) is recorded and is not
   the problem.
2. **Nothing moves the visitor forward.** The sing view has a tune picker, but
   it opens only when the visitor asks (the Play button, the gear, the tune
   name). A visitor who lands on a psalm with no tune sees lyrics and a
   warning, and no obvious way to get the notation.

The sing view already knows the difference between "no tune" and "a tune with
no meter": `activeTune` is null in the first case.

## Goals / Non-Goals

**Goals:**

- The notice names what is missing.
- The visitor is offered the picker, with an explanation, without having to
  find it.
- Lyrics Only is left alone.

**Non-Goals:**

- Changing which psalms have tunes (a data question — #28 and #30 own that).
- Changing the picker's behaviour or its modes.
- The "not recommended" notice, which is true and stays.

## Decisions

### The renderer learns "no tune" from the tune's name

`buildNotationRendererProps` already takes `fallbackTuneName: ''` for the
no-tune case, so the renderer receives `tuneName === ''`. An empty name means
there is no tune; a name with an empty meter means a tune with no meter
recorded. No new prop is needed, and the two cases cannot be confused.

**Alternative considered:** a new `hasTune` prop. Rejected: the empty name
already carries the meaning, and a second flag would be a second thing to keep
in step.

### The picker opens once per psalm, not once per render

The sing view opens the picker from an effect, so it needs a guard: a ref,
like the other one-shot notices in that file (`notRecommendedToastShownRef`,
`lastFallbackTuneIdRef`). The ref is keyed on the psalm, so navigating to
another psalm without a tune opens the picker again — which is right: it is a
different psalm with a different set of tunes.

### The picker opens unless the visitor's own preference is Lyrics Only

The issue asks for the picker to open "except for Lyrics-Only view". The
exception is the visitor's **own** preference: a psalm with no tune is
*forced* into Lyrics Only by the site's no-notation fallback (there is no
notation to show), and reading that forced mode as "the visitor asked for the
words alone" would mean the picker never opens for the very psalms the issue
is about.

So the exception is seeded from the visitor's stored view-mode preference: a
visitor whose stored mode is Lyrics Only is left alone, and everyone else gets
the picker. The component already tracks that preference — `readStoredViewMode`
in the mount-hydration effect — so the rule reads it rather than inventing a
second signal.

The **legacy** view is not Lyrics Only — it shows the lyrics plus an audio
embed — so the picker opens there too. That is the default view for a fresh
visitor, which means the picker opens on arrival for these psalms. That is
the intent of the issue: there is nothing to show without a tune, so the site
asks for one immediately rather than letting the visitor wonder.

### The explanation is a prop on the picker

The picker is used in several places (the sing view, the study tab, the
precent set). An optional `explanation` prop renders one line at the top of
the dialog; it is absent everywhere else, so nothing else changes.

## Risks / Trade-offs

- **[A modal on arrival]** → It is the point of the issue: without a tune
  there is no notation to show. It is opened once per psalm, it carries the
  explanation, and it closes on dismissal like any other dialog.
- **[The visitor dismisses it and lands on the same page]** → They get the
  lyrics, which is what the page has. The picker's trigger (the tune name in
  the top bar) is still there.
- **[Two notices at once]** → For a non-recommended versification with no tune
  (Psalm 6b), the "not recommended" toast and the "no default tune" notice
  both appear. Both are true, and the issue asks for both.
