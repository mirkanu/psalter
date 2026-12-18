# Design

## Context

The sing view (`/psalms/[id]`) is an app-like surface: a fixed-height region with the notation scrolling inside it, a sticky site header that hides as the visitor scrolls, a fixed bottom bar, and a left/right swipe between groups of stanzas. The region's height is `h-[calc(100dvh - 104px - env(safe-area-inset-top))]` with `overflow-hidden` (`src/components/singing/SingingView.tsx`).

iOS Safari collapses its bottom URL bar when the **document** scrolls. It does not collapse it when content scrolls inside a fixed-height region. So the sing view's URL bar stays expanded.

Measured on the preview at 390×844 with `scripts/measure-document-scroll.mjs` (2026-12-18):

| Page | Document scroll distance | What scrolls |
|---|---|---|
| `/psalms/1` (the sing view) | **2 px** | the notation region (`flex-1 min-h-0 overflow-y-auto overscroll-y-none`, 121 px of overflow) |
| `/psalms` (the listing) | 1,505 px | the document |
| `/tunes` | 10,045 px | the document |

The sing view's document can move 2 pixels. iOS Safari's URL bar does not respond to that.

## Goals / Non-Goals

**Goals:**

- State the sing view's viewport behaviour as part of the contract, so it is a known property rather than a mystery.
- State the iOS Safari consequence plainly, so the question has an answer.
- Keep the measurement reproducible, so the numbers can be re-checked rather than believed.
- Close the question with a decision, and name the one thing that would reopen it.

**Non-Goals:**

- Changing the sing view's layout, the chrome, or the gestures.
- Making the URL bar collapse.
- Any application code change at all.

## Decisions

**Leave the layout alone.** The fixed-height region is what the sticky chrome, the fixed bottom bar, the auto-hiding header and the stanza swipe are built on. Letting the document scroll means reworking all of them, and re-testing them on the platform the site is mostly used on — which cannot be verified from a development machine, because iOS Safari's behaviour is the thing being changed.

*Alternative considered:* give the region the full viewport height and let the document scroll behind a fixed chrome. This is how a conventional page works, and it would collapse the URL bar. Rejected for now: it is a redesign of the site's core screen, not a bug fix, and it would need a real iPhone and a human to judge.

**Write the behaviour down rather than leaving it in the code.** The behaviour is a design decision dressed as an accident. The failure mode of *not* writing it down is exactly what this issue records: several months of attempts to fix something that is working as designed.

*Alternative considered:* add a comment in `SingingView.tsx` at the `h-[calc(100dvh ...)]` line. Useful, but a comment is found only by reading that line. The doc is found by anyone with the question.

**Keep the measurement reproducible.** The doc quotes numbers. A script that re-derives them means the numbers can be re-checked after any layout change, and can be quoted in a bug report with the method attached.

*Alternative considered:* quote the numbers and cite the date only. Cheaper, and it is what the earlier comment did. It leaves the next reader with a claim they cannot check.

**Name the one thing that reopens the question.** The cost is real — about 50 px of URL bar on an iPhone, in a page the reader is holding in their hand during worship. Whether that is a real annoyance is a question about use, and only the operator can answer it, on a real device. If the answer is yes, the work that follows is a deliberate redesign with a device in the loop — a new change, not an iteration on this one.

## Risks / Trade-offs

[The URL bar is a real annoyance in use] → Not addressed by this change, deliberately. The named next step is a trial on a real iPhone; if it is judged a real problem, the redesign is opened as its own change with the device in the loop. The cost of leaving it is about 50 px on one platform, on one screen.

[A future change alters the sing view's height and breaks the measurement] → The script is in the repository, so the measurement can be re-run; the doc records the date and the viewport the numbers were taken at.

[The written contract is read as "the URL bar bug is unfixable"] → It says what the system does, not what nobody may ever do. The requirement states that a change making the document scroll is allowed, provided it reworks the chrome and gestures with it.

## Migration Plan

None. No application code changes; nothing to migrate and nothing to roll back.

## Open Questions

None that block this change. Whether the URL bar matters in practice on a real iPhone is a question for the operator, and its answer would begin a new change rather than change this one.
