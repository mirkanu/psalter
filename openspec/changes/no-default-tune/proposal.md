# Proposal

## Why

Psalm 6b — the second versification of Psalm 6 — opens with a banner that
says **"Meter shape unknown — this tune has no meter recorded"**. There is no
tune at all for that versification. The banner is describing a tune that does
not exist, and it is wrong twice over: the versification's own meter is
recorded (CM), and the thing that is missing is a *tune*, not a meter.

The visitor is left with a warning about a shape they cannot act on, and no
way forward: nothing on the page says "pick a tune", and the tune picker does
not open. The issue (#137) says it plainly: the warning should be a **"no
default tune"** warning, and for any psalm without a default tune the tune
picker should open by itself, with the explanation shown there.

## What Changes

- **The banner says what is actually missing.** With no tune at all, it reads
  "No default tune" and points at the picker; the "Meter shape unknown" copy
  stays for a tune that exists but whose meter is not recorded.
- **The tune picker opens by itself** for a psalm with no default tune, and
  carries the explanation. The exception is Lyrics Only: a visitor who has
  asked for the words alone is not asking for a tune, and a modal in the way
  is an interruption.
- **The "not recommended" toast stays** where it is true — a versification
  that is not the recommended one still says so.

No breaking changes.

## Capabilities

### New Capabilities

- `psalms/no-default-tune`: what the site says and does when a psalm has no
  default tune — the banner, the picker, and the explanation in it.

### Modified Capabilities

None.

## Impact

- **`src/components/notation/NotationRenderer.tsx`** — the "Meter shape
  unknown" banner learns the difference between "no tune" and "a tune with no
  meter".
- **`src/components/singing/SingingView.tsx`** — opens the tune picker for a
  psalm with no default tune, outside Lyrics Only.
- **`src/components/tune-picker/TunePickerDialog.tsx`** — takes an optional
  explanation and shows it at the top of the dialog.
- **No database change. No new dependency.**
