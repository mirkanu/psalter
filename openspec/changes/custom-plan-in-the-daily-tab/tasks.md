# Tasks

## 1. The plan's data (#329)

- [ ] 1.1 Move the plan's assembly out of `/daily/custom/page.tsx` into `src/lib/custom-plan-view.ts`, so that the reads, the material, the two cuts, the day counts and the day views are built in one place; verify that the assembled data is the same as the page's was
- [ ] 1.2 Add `GET /api/custom-plan/plan`, which answers 401 to a reader who is not signed in and otherwise the reader's plan as the page builds it; verify with a route test that it is 401 without a session and that it answers the plan with one

## 2. The tab (#329)

- [ ] 2.1 Add `onPlanChanged` to the plan component, called after a successful save in place of `router.refresh()`, and keep the refresh for a host that gives no callback; verify with a component test that the callback is called after the plan is saved
- [ ] 2.2 Replace the custom tab's panel with a client component that fetches the plan when the tab is opened, says that it is fetching it, and renders the plan; verify with a component test that the plan is shown once the fetch answers, and that a reader who is not signed in is told to sign in
- [ ] 2.3 Make `/daily/custom` lead to the tab, and point the home page's "Build your own" pill at the tab; verify that the old address ends at the daily plan's page with the custom version tab shown

## 3. The record (#329)

- [ ] 3.1 Add the workstream to `docs/roadmap.md` and the change to `openspec/changes/README.md`; verify that both name the change and the issue
- [ ] 3.2 Run the full test suite and the type check; verify that the failures are only the pre-existing ones on `master`, and check the page at 390, 768 and 1440 px
