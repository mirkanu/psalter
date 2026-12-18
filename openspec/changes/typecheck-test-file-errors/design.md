# Design

## Context

**The errors.** 85 errors from `npx tsc --noEmit` on `master` (2026-12-18), grouped by file:

| File | Errors | Root cause |
|---|---|---|
| `tests/e2e/{abc-player,explore-rebuild,play-mini-bar,split-leaf}.spec.ts` | 35 | one shared global scope |
| `tests/{precent-detail,precent-reorder,precent-sing,tune-notation}.spec.ts` | 14 | one shared global scope |
| `src/db/queries/daily.test.ts` | 6 | Drizzle mocks typed as `never[]` |
| `tests/components/no-default-tune.test.tsx` | 6 | props gained; `@ts-expect-error` now unused |
| `tests/components/audio-persistence.test.tsx` | 5 | implicit `any`; `@ts-expect-error` now unused |
| `src/app/api/changelog/{route,[id]/route}.test.ts` | 5 | auth and query mocks typed narrowly |
| `src/components/singing/GearPopover.points-2-3.test.tsx` | 4 | props renamed; `"music"` is not a `ViewMode` |
| `tests/components/{SingingView,recording-health}.test.tsx` | 4 | props gained |
| `tests/tune-quality-phrase-count.test.ts` | 2 | `doubleLength` is not a column of `tunes` |
| `tests/psalm-23-crimond-regression.test.ts` | 1 | a boolean passed where a string array is expected |
| `tests/components/PlayMiniBar.test.tsx` | 1 | a toast mock cast that is no longer safe |
| `src/lib/changelog-broadcast.test.ts` | 1 | a procedure mock whose return type no longer matches |
| `src/components/DeployStatus.tsx` | 1 | **imports a generated, gitignored file** |

**Why the e2e errors all look like different problems.** `tests/e2e/abc-player.spec.ts` and `tests/tune-notation.spec.ts` each declare their own `interface TestResult`, their own `const results`, their own `pass()`/`fail()` helpers. They are *script* files — no top-level `import`/`export` — so TypeScript puts them all in the **global scope** of the program. Every declaration in one file is therefore visible in every other file, and they collide:

- `Cannot redeclare block-scoped variable 'chromium' | 'BASE' | 'BASE_URL' | 'PSALM_URL' | 'TEST_SET_ID' | 'results'`
- `Duplicate function implementation` — the `pass`/`fail` helpers
- `Argument of type '{ name: string; passed: true; }' is not assignable to parameter of type 'TestResult'` — one file's `TestResult` (requiring `id`, `meter`, `svgFound`, `pathCount`) is applied to another file's `results.push({ name, passed })`

One cause, forty errors, eight files.

**Why the generated file matters more than the rest.** `src/components/DeployStatus.tsx` imports `@/generated/build-info.json`. That file is written by `scripts/capture-build-id.ts` in the **`postbuild`** step, and it is gitignored. So on a fresh checkout it does not exist, and `tsc` reports `TS2307: Cannot find module '@/generated/build-info.json'` — in a **non-test** file, which the production build's type check does not ignore. The build machines pass only because the file survives from a previous build. This is the one error here that is a latent build break rather than a tidiness problem.

**Why the errors came back once already.** `next build` filters out diagnostics whose file matches `__tests__`/`__mocks__`/`*.spec.*`/`*.test.*` (`next/dist/lib/typescript/runTypeCheck.js`), so a test file that does not type-check cannot fail the build. The 78 errors this issue originally recorded had already been fixed once and had come back — because nothing checked them.

## Goals / Non-Goals

**Goals:**

- `npx tsc --noEmit` reports nothing.
- A type error in a test file fails CI.
- A fresh checkout type-checks and builds.
- The fixes are grouped by root cause, so the same mistake is fixed once.

**Non-Goals**

- Changing the production build's behaviour towards test diagnostics. Next filters them, and that filtering is not what this change is about; the CI type check covers the gap instead.
- Restructuring the test suite, renaming files, or changing what the tests assert.
- Fixing the pre-existing test failures in `GearPopover.test.tsx` (a test-isolation problem, separate from typing — filed separately).

## Decisions

**Make the script-style specification files modules.** Adding `export {}` to a file that has no other import or export makes it a module, and a module has its own scope. The declarations stop colliding, and each file's `TestResult` is its own again. This is the standard TypeScript answer to "these files are scripts and they are colliding", and it is one line per file.

*Alternative considered:* renaming every declaration in every file to make it unique (`ABC_PLAYER_BASE`, `PLAY_MINI_BAR_BASE`, …). It works, it is what a codebase does when it cannot add a line, and it is worse: the names become noise, and the next file added repeats the problem. Module scope fixes the class, not the instance.

*Alternative considered:* excluding `tests/` from the type check. Rejected outright — it is the opposite of what the issue asks for.

**Fix the fixtures to match the components, not the components to match the fixtures.** `NotationRendererProps` gained `scoreJpgUrl`, `tuneMeter` and `doubleLength`. The test fixtures that build a props object were not updated when the component's props grew, which is why they stopped type-checking. The component's props are the contract; the fixtures are the thing that must follow.

**Type the Drizzle mocks instead of casting around them.** `daily.test.ts` mocks the database module, and the mock's `select()` was inferred as returning `Promise<never[]>` — every call site then failed. The fix is to give the mock the shape of the query it stands in for.

**Write the generated build-info file in the prebuild step.** `scripts/capture-deploy-info.ts` already runs in `prebuild` and already writes `data/deploy-info.json` with the commit and its time. It now writes `src/generated/build-info.json` too — the same commit and time, without a `buildId`. The `postbuild` step still stamps the `buildId` into it, exactly as before, so the client bundle carries the build id it always did. The difference is that the file now exists when the type check runs.

*Alternative considered:* a committed placeholder for the generated file. Rejected: the file's whole purpose is to carry the current build's id, and a committed placeholder would be stale the moment it was written.

*Alternative considered:* make `DeployStatus.tsx` import it defensively (a `try`/`require` with a fallback). Rejected: it moves the problem into the bundle and makes the client code worse to read, to fix a problem that is properly the build's.

**Add a CI workflow that runs the same command the developer runs.** `.github/workflows/typecheck.yml` installs, generates the build-info file, and runs `npm run typecheck`. The `typecheck` script in `package.json` is `tsc --noEmit`, so the local command and the CI command cannot drift.

*Alternative considered:* making `next build` check test files too. Next filters them deliberately; overriding that is upstream's decision, not this repository's.

## Risks / Trade-offs

[A test file's mock is typed more strictly and the test now fails to compile for a real reason] → That is the point. Each fix is checked by re-running the type check and the test suite; a fix that silences the type error by weakening a type is not acceptable, and the vitest run catches a mock that no longer matches what the code does.

[`capture-deploy-info.ts` now writes a second file, and the prebuild runs before the build] → The file it writes is the same shape the postbuild already updates, and the postbuild overwrites it. If the prebuild fails, the build fails — the same as before.

[The CI workflow adds minutes to every pull request] → It installs dependencies and type-checks; it does not build the app. The font download and the full build stay in the deploy path, not in CI.

[A new test file is added with a type error and nobody notices] → The workflow fails the pull request. That is the whole point of the workflow.

## Migration Plan

1. Fix the errors, by root cause, re-running the type check after each batch.
2. Move the generated build-info file's creation into the prebuild step.
3. Add the `typecheck` script and the CI workflow.
4. Confirm: `npm run typecheck` reports nothing; `npm test` passes as it did before; the preview build succeeds from the merged state.

**Rollback:** the whole change is a revert. Nothing is stored, nothing is migrated.

## Open Questions

None.
