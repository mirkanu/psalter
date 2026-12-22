# Design

## D1 — The height lives in a plain module

`PrecentingBar.tsx` is `'use client'`. A server component may import a
*component* from such a module — that is what the boundary is for — but a
*value* it imports is a client reference: a proxy whose call throws, and
whose `toString()` is the source of that throwing function.

The bar's height therefore lives in `src/lib/precenting-bar.ts`, a plain
module with no boundary. The client component imports it for its own height,
and the server page imports it for the custom property. Both get the number.

**Alternative rejected**: making the bar a server component. It uses `useRouter`
and `useEffect` — it is a client component by nature, and moving the constant
out of it is the smaller change.

## D2 — The check, and what it checks

`scripts/check-client-boundary-imports.mjs` walks `src/app/**` — the
server-rendered tree — and reports every named import that is a *value*
exported by a module marked `'use client'`.

The rule distinguishes values from components by name: a component is
PascalCase and is legal across the boundary; a constant is
`SCREAMING_CASE` and a hook is `use…`, and neither is. The heuristic is
deliberately coarse — it would miss a lowercase exported function, and it
would flag a component named in caps — because the failure it catches is
silent and expensive.

The scan covers `src/app/**` only. A component under `src/components` may be
rendered on the server or in the browser depending on who imports it, so
scanning it would report false positives (the test files, which run in jsdom,
import client values legitimately).

The check is a test as well as a script: `tests/lib/client-boundary.test.ts`
runs the same rule, so a developer who runs `npm test` sees it.

## D3 — The probe drives the real route

The precenting route is de-auth-gated by the middleware — "contain no
confidential content (the precentor's own set)" — so it can be opened and
measured without a session. `scripts/probe-precenting-route.mjs` opens
`/precent/<set>/sing/<pos>`, measures the region, the view area and the
scroll region's geometry, and opens the same psalm on its own page for
comparison.

The probe that went with the first fix simulated the precenting bar: it
inserted a 36 px strip and set the custom property by hand. That was
faithful to the arithmetic and blind to the boundary — it set the property to
the value the page *meant* to set, so it could not see that the page set
something else. A probe that drives the real route sees the real value.
