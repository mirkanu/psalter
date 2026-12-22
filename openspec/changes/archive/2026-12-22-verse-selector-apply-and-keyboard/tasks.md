# Tasks

Covers tracker issue **#297** — *The verse range field: the dash and comma
close the keyboard, and the range does not open the psalm*.

## 1. The field's keypad

- [x] 1.1 Keep the keyboard open when the dash and the comma are tapped: prevent the default focus change on `mousedown`, and hand the focus back to the field after the character is inserted. Verify with a component test that the buttons prevent the default of a `mousedown`.
- [x] 1.2 Record in the change's design that iOS offers no way to put a dash or a comma on the numeric keypad, so the buttons are the whole answer on a phone.

## 2. Choosing a typed range

- [x] 2.1 Make "Choose these verses" apply the selection and close the selector, which opens the psalm. Verify with a component test that the selection is confirmed, and on the preview that the psalm opens.
- [x] 2.2 Check that the button still works from the sing view's top bar, where the psalm is already open: the selection is applied to the psalm being shown.

## 3. Verification

- [ ] 3.1 Check the type check and the full test suite against the `master` baseline: no new failures.
- [ ] 3.2 Re-run the selector probes on the preview.
