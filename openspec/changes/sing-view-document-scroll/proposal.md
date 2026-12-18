# Proposal

## Why

On iOS Safari the bottom URL bar does not collapse when a visitor scrolls the sing view. That has been reported, investigated and re-investigated, and each attempt has failed to fix it — because there is nothing broken to fix.

iOS Safari collapses its URL bar when the **document** scrolls. The sing view does not scroll the document: the page is an app-like surface with a fixed-height region and its own scroller inside. Measured on the preview at 390×844, the sing view's document can scroll 2 px, while `/psalms` scrolls 1,505 px and `/tunes` scrolls 10,045 px. The sing view's content scrolls inside a region of its own, so the document stands still, and the URL bar stands with it.

The cost is about 50 px of URL bar on an iPhone. The alternative is reworking the sing view's layout, and that layout is what makes the sticky chrome, the fixed bottom bar, the auto-hiding header and the stanza swipe work — all of which would have to be reworked and re-tested, on a screen whose behaviour cannot be verified without a real iPhone.

So the fix is not to fix it. The fix is to write down what the behaviour *is*, make it part of the contract, and answer the question once so the next person who finds it does not spend months on it.

## What Changes

- The sing view's viewport behaviour becomes an explicit requirement: the sing view presents its content in a fixed-height region that scrolls internally, and the document does not scroll.
- The consequence for iOS Safari is stated as part of that requirement: the URL bar stays expanded on the sing view, and the site does not make the document scroll in order to collapse it.
- The decision, its reasoning and the measurements behind it are recorded in `docs/research/visitor-workflows.md`, with the measurement kept reproducible by a script.
- **No application code changes.** The layout stays exactly as it is.

## Capabilities

### New Capabilities

- `layout/sing-view-scroll`: how the sing view occupies the viewport — its fixed-height, internally scrolling region, the chrome that depends on it, and the iOS Safari URL-bar consequence.

### Modified Capabilities

None.

## Impact

- **`docs/research/visitor-workflows.md`** — a new section recording the sing view's viewport behaviour, the measurements, and the decision.
- **`scripts/measure-document-scroll.mjs`** — a new script that measures whether a page's document scrolls and what scrolls instead, so the numbers in the doc can be re-checked rather than trusted.
- **`AGENTS.md`** — one line in the mobile-first section pointing at the behaviour, so the next agent does not re-investigate it.
- **No application code.** The sing view's layout, its chrome and its gestures are untouched.
- **Issue #19** is closed with the decision and its rationale. The one thing that remains is a question only the operator can answer: whether the URL bar is a real annoyance on a real iPhone in use.
