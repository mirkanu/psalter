# Proposal

## Why

**In precenting mode the lyrics can no longer be scrolled.** The operator
found it on 2026-12-22, the day after the precenting layout fix went out.

The cause is a boundary the fix crossed. `PrecentingBar.tsx` is a **client**
component (`'use client'`), and the fix exported the bar's height from it so
that the precenting page could carry that height into the sing view's region
arithmetic. A server component that imports a *value* from a client module
does not get the value: it gets a **client reference** — a proxy that throws
when it is called. The precenting page wrote that proxy's source into the CSS
custom property:

```
--psalter-precent-inset: function(){throw Error("Attempted to call
PRECENTING_BAR_HEIGHT() from the server but PRECENTING_BAR_HEIGHT is on the
client…")}px
```

An invalid custom property makes the whole `calc()` invalid, so the region's
`height` fell back to `auto`. The region grew to the height of its content —
1,248 px on an 844 px screen — the document scrolled instead of the notation,
and the scroll gate saw the lyrics "fitting" in the taller region and hid
their overflow. So the lyrics were clipped and could not be scrolled, and the
page scrolled instead.

Measured on the preview at 390×844, on `/precent/27/sing/1`:

| | region top | region height | document scroll height |
|---|---|---|---|
| should be | 142 | 704 | 844 |
| is | 142 | **1248** | **1390** |

**The check that was missing.** The fix was verified with a probe that
*simulated* the precenting bar: it inserted a 36 px strip and set the custom
property by hand. The simulation was faithful to the arithmetic and blind to
the boundary — it set the property to `36px`, which is what the page *meant*
to set. A probe that drives the real route would have caught it on the day.

## What Changes

- The bar's height moves to a plain module, `src/lib/precenting-bar.ts`, which
  both the client component and the server pages import. A plain module has
  no boundary, so the server gets the number.
- A check — `scripts/check-client-boundary-imports.mjs`, and the same rule as
  a test — that no server module imports a *value* across the client
  boundary. A component may be imported across it; a constant may not.
- The probe drives the **real** precenting route, which is de-auth-gated, and
  compares it with the same psalm on its own page.

The region's geometry does not change: it is the fixed height the fix
intended, and the fix now actually applies.

## Capabilities

### Modified Capabilities

- `layout/sing-view-scroll`: the region's height is a number the server can
  read, and no value crosses the client boundary to produce it.

## Impact

- **New module**: `src/lib/precenting-bar.ts` — the bar's height, in pixels.
- **Changed**: `src/components/precent/PrecentingBar.tsx` (imports the
  height rather than exporting it),
  `src/app/precent/[id]/sing/[pos]/page.tsx` and `.../loading.tsx` (import it
  from the plain module).
- **New check**: `scripts/check-client-boundary-imports.mjs` and
  `tests/lib/client-boundary.test.ts`.
- **No schema change**, **no data change**, **no route change**.
