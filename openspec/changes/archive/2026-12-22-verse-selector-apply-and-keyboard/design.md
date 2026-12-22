# Design

## D1 — iOS offers no way to put a dash or a comma on the numeric keypad

The field's keypad is numeric, because the field is mostly digits and a
numeric keypad is the right one. But a numeric keypad has no dash, and a
range needs one — so the dash is offered as a button.

The question the operator asked is worth answering plainly: **there is no
supported way to add characters to iOS's numeric keypad.** iOS shows digits,
and in some locales a decimal separator, and it offers no API to put
anything else on it. A page cannot ask for a key the platform does not have.
(In some European locales the decimal separator *is* a comma, which is why a
comma sometimes appears on the keypad and a dash never does.)

So the buttons are the whole answer on a phone — which is why they have to
work properly rather than as an afterthought.

**Alternative rejected**: `inputMode="text"`, which gives a full keyboard with
a dash on it. It also gives the visitor letters to type a number with, and
the field would then accept text the parser has to reject. The numeric keypad
with two buttons is the smaller, more predictable surface.

## D2 — The buttons prevent the focus change

A tap on a button blurs the field, and a blurred field loses the keyboard.
On iOS that is the whole problem: the visitor taps a dash, the keyboard
closes, and the digits they were about to type have nowhere to go.

The default action of `mousedown` is the focus change, so preventing it
(`onMouseDown={(e) => e.preventDefault()}`) keeps the focus — and the
keyboard — where they are. The click still fires, the character is inserted,
and the field is focused again explicitly afterwards, for the case where the
keyboard was already closed.

**Alternative rejected**: remembering the field's focus and restoring it. That
is what the explicit `focus()` call does, and it is not enough on its own:
between the blur and the restore the keyboard has already begun to close,
and on iOS the restore is ignored while the keyboard is dismissing.

## D3 — "Choose these verses" is the same as the footer's button

The button set the selection and left the modal open, so choosing a typed
range took two steps. The footer's button already applies the selection and
closes; the range's button does the same thing now.

It matters where the selector was opened from:

- **from the listing** — the psalm is not open yet, so applying the selection
  opens it, with `?stanzas=` carrying the choice;
- **from the sing view's top bar** — the psalm is already open, so applying
  the selection replaces the query on the psalm being shown.

Both are the `onConfirm` the modal already has, so no new plumbing is
needed: the button calls `onConfirm(selection)` and then `onClose()`, exactly
as the footer's button does.
