# Tasks

## 1. One global scope (40 errors, 8 files)

- [x] 1.1 Make the script-style specification files modules — `tests/e2e/abc-player.spec.ts`, `tests/e2e/explore-rebuild.spec.ts`, `tests/e2e/play-mini-bar.spec.ts`, `tests/e2e/split-leaf.spec.ts`, `tests/precent-detail.spec.ts`, `tests/precent-reorder.spec.ts`, `tests/precent-sing.spec.ts`, `tests/tune-notation.spec.ts` — and verify the redeclaration and duplicate-implementation errors are gone.
- [x] 1.2 Verify each of those files still runs as it did before — the script-style ones are run with `node`, so the added module marker must not change how they execute; run at least one of them against the preview and confirm it behaves as before.

## 2. Fixtures and mocks (the rest, by root cause)

- [x] 2.1 Update the test fixtures that build `NotationRenderer` props so they carry the props the component now requires (`scoreJpgUrl`, `tuneMeter`, `doubleLength`) — `tests/components/SingingView.test.tsx`, `tests/components/recording-health.test.tsx`, `tests/components/no-default-tune.test.tsx` — and verify the type errors are gone and the tests still pass.
- [x] 2.2 Type the database mocks in `src/db/queries/daily.test.ts` so the mocked query returns what it stands in for, rather than `never[]`, and verify the type errors are gone and the tests still pass.
- [x] 2.3 Type the auth and query mocks in `src/app/api/changelog/route.test.ts` and `src/app/api/changelog/[id]/route.test.ts`, and verify the type errors are gone and the tests still pass.
- [x] 2.4 Correct the renamed and mistyped props in `src/components/singing/GearPopover.points-2-3.test.tsx` — the override that no longer exists, the handler that no longer exists, and the `"music"` view mode that is not one of the site's — and verify the type errors are gone and the tests still pass.
- [x] 2.5 Clear the one-off errors: the unused `@ts-expect-error` directives in `tests/components/audio-persistence.test.tsx` and `tests/components/no-default-tune.test.tsx`, the implicit `any` parameters in those two files and in `tests/e2e/explore-rebuild.spec.ts`, the `TestResult` shape in `tests/psalm-23-crimond-regression.test.ts`, the `doubleLength` column in `tests/tune-quality-phrase-count.test.ts`, the toast mock in `tests/components/PlayMiniBar.test.tsx`, and the procedure mock in `src/lib/changelog-broadcast.test.ts`. Verify the type errors are gone and the tests still pass.

## 3. A fresh checkout type-checks

- [x] 3.1 Write `src/generated/build-info.json` from `scripts/capture-deploy-info.ts` (the prebuild step) so the generated file exists before the type check, and keep `scripts/capture-build-id.ts` (the postbuild step) stamping the build id into it — verify the file exists after the prebuild step and still carries the build id after a build.
- [x] 3.2 Verify the type check reports no error for the generated file on a checkout with no previous build — remove the generated file, run the prebuild step, and run the type check.

## 4. The gate

- [x] 4.1 Add a `typecheck` script to `package.json` that runs `tsc --noEmit` over the whole repository, and verify it exits 0.
- [x] 4.2 Add `.github/workflows/typecheck.yml`: install, generate the build-info file, run the type check — verify the workflow runs and the step passes.
- [x] 4.3 Confirm the gate works: introduce a type error in a test file, confirm the type check reports it, then remove it and confirm the type check is clean again.

## 5. Verification

- [x] 5.1 `npm run typecheck` reports no errors across the whole repository, test files included.
- [x] 5.2 `npm test` passes as it did before this change — no test is weakened, skipped or deleted to make the type check quiet.
- [x] 5.3 `openspec validate typecheck-test-file-errors --strict` passes.

## Workflow follow-up

- Merge to `master` through a pull request, then deploy the preview (`psalter-preview deploy`) for the operator's sign-off. Production stays alone until the operator says so.
