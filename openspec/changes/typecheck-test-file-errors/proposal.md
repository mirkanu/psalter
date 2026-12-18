# Proposal

## Why

`npx tsc --noEmit` reports 85 errors, and every time it runs, somebody has to read a list that is too long to be a signal any more. The issue this change closes describes the complaint exactly: *"Every time we run typecheck, we get e.g. 'None of the typecheck errors are from GearPopover.tsx — all are pre-existing (changelog, daily.test, tests/precent-*, DesktopOptimisedBanner).' Let's fix this permanently."*

Two things are wrong with that list. First, most of it is not what it looks like: 40 of the 85 errors come from **one** mistake repeated across eight Playwright script files, which share a single global scope and therefore redeclare each other's `chromium`, `BASE`, `results` and `TestResult`. Second, nothing stops the list from growing again — the production build deliberately ignores `*.test.*` and `*.spec.*` diagnostics, so a broken test file never fails anything, and there is no type check in CI at all.

One of the 85 is worse than the rest: `src/components/DeployStatus.tsx` imports `@/generated/build-info.json`, a file that is generated at build time and gitignored. On a fresh checkout that file does not exist, so the **production build's** type check fails there — it only passes on the build machines because the file survives from a previous build.

## What Changes

- The type errors are fixed **by root cause, not by file**: the shared global scope in the script-style test files; the props a component has gained since its test fixtures were written; the Drizzle query mocks whose return type is inferred as `never[]`; the test helper types that no longer match; and the handful of one-offs.
- The generated build-info file is produced **before** the type check rather than after the build, so a fresh checkout type-checks and builds.
- A CI workflow runs the type check over the whole repository, **test files included**, so the errors cannot come back.

## Capabilities

### New Capabilities

- `tooling/typecheck-gate`: the repository type-checks cleanly, test files included, and a type error fails CI.

### Modified Capabilities

None.

## Impact

- **Test and script files** — `tests/e2e/*.spec.ts`, `tests/*.spec.ts`, and the vitest files that fail to type-check. Mostly one-line changes (making a script file a module) and a few fixture corrections.
- **`src/components/DeployStatus.tsx`** and **`scripts/capture-deploy-info.ts`** — the generated build-info file is written in the prebuild step, so it exists when the type check runs.
- **`.github/workflows/typecheck.yml`** — a new workflow: install, generate the build-info file, `tsc --noEmit`.
- **`package.json`** — a `typecheck` script, so the same command runs locally and in CI.
- **No application behaviour changes.** Nothing under `src/` changes behaviour; the only `src/` file touched is the one whose import is made resolvable at type-check time.
