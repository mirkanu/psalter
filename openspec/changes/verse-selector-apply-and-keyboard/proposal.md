# Proposal

## Why

Two things the operator found while using the verse selector on a phone, on
2026-12-22.

**1. Tapping the dash or the comma closes the keyboard.** The two characters
are offered as buttons beside the field, because a numeric keypad has
neither of them — and a tap on a button blurs the field, and a blurred field
loses the keyboard. On iOS that means the visitor taps a dash, the keyboard
closes, and the digits they were about to type have nowhere to go.

**The question behind it: does iOS offer a way of putting a dash or a comma on
the numbers keyboard?** No. iOS's numeric keypad has digits, and in some
locales a decimal separator, and no API to add anything to it — a page cannot
ask for a key the platform does not have. The buttons are the whole answer on
a phone, which is why they have to work properly.

**2. "Choose these verses" does not open the psalm.** The button sets the
selection and leaves the modal open, so choosing a typed range takes two
steps — choose the verses, then press "Sing N verses". The footer's button
already does the whole thing; the range's button should too.

## What Changes

- The dash and the comma buttons **keep the keyboard open**: the default
  focus change is prevented on `mousedown`, and the focus is handed back to
  the field after the character is inserted.
- **"Choose these verses" applies the selection and closes the selector**,
  which opens the psalm — the same as the footer's button. From the sing
  view's top bar, where the psalm is already open, it applies the selection
  to the psalm being shown.

## Capabilities

### Modified Capabilities

- `singing/stanza-selector`: the typed verse range's button and the field's
  keypad.

## Impact

- **Changed**: `src/components/singing/StanzaSelectorModal.tsx` — the two
  buttons and the "Choose these verses" button.
- **No schema change**, **no data change**, **no route change**.
- The selection is unchanged: still a set of 1-based stanza indices in
  `?stanzas=2,5`, still never stored.
