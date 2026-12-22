# Tasks

Covers tracker issue **#296** — *In precenting mode the lyrics can no longer be
scrolled*.

## 1. The height, and the boundary

- [x] 1.1 Move the precenting bar's height into `src/lib/precenting-bar.ts`, a plain module, and import it from the bar, the precenting page and the precenting route's loading skeleton. Verify by reading the rendered page: the custom property carries `36px`, not a function.
- [x] 1.2 Write `scripts/check-client-boundary-imports.mjs`: no server module may import a value across the client boundary. Verify by re-introducing the mistake and watching the check fail.
- [x] 1.3 Run the same rule as a test (`tests/lib/client-boundary.test.ts`), so `npm test` catches it too.

## 2. Verification

- [x] 2.1 Measure the **real** precenting route on the preview with `scripts/probe-precenting-route.mjs`: the region's height is the arithmetic's height, the document does not scroll, and the lyrics scroll inside the region. Verify against the same psalm on its own page.
- [x] 2.2 Check the type check and the full test suite against the `master` baseline: no new failures.
