# Tasks

## 1. The plan's settings (#326)

- [x] 1.1 Add `built_at` and `single_psalm_per_day` to `customPlans` in `src/db/schema.ts`, and add the matching `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` statements to `src/lib/custom-plan-schema.ts`; verify with `npx tsx` that running the schema module twice against the dev database leaves both columns present and the statements idempotent
- [x] 1.2 Extend `fetchCustomPlan` and `saveCustomPlan` in `src/db/queries/custom-plan.ts` to carry the two new settings, and add `clearCustomPlanTicks(userId)`; verify with a query test that the settings round-trip and that the clear removes only that reader's ticks
- [x] 1.3 Extend `POST /api/custom-plan` to accept `built`, `singlePsalmPerDay` and `reset`, and to return them in the plan object; verify with a route test that each is applied and that `reset` clears the ticks while keeping the plan

## 2. The cut (#326)

- [x] 2.1 Add the single-psalm rule to `cutByStanzaCount` in `src/lib/custom-plan.ts` — a day ends when it reaches `x` stanzas or when the next stanza is of another psalm — and verify with a unit test that no day holds two psalms, that the days still hold every stanza in order, and that the 365-day cut is untouched
- [x] 2.2 Compute the day count of both cuts in the plan page so the build mode can say how many days the plan will have; verify with a unit test that the count matches the number of days the cut produces

## 3. The plan page (#326)

- [x] 3.1 Add the breadcrumb trail (`Home / Daily Plan / Custom Version`) to `/daily/custom`, using the house `Breadcrumbs` component; verify that the trail renders and that the JSON-LD describes the whole trail
- [x] 3.2 Build mode: when the reader has no built plan, show the choice of plan — "365 days" and "Custom split" — with the stanza stepper (minus and plus buttons) and the "Limit to single psalm per day" toggle selected by default, and no day list; verify with a component test that the list is not rendered and that the stepper changes the count
- [x] 3.3 Confirming the plan saves it and shows the days, with the options behind an "Edit plan" control; verify with a component test that the options are hidden until "Edit plan" is used
- [x] 3.4 The list: show ten days ahead at a time behind "Load more", the last three sung days at the top, and the earlier sung days behind "Show previous"; verify with a component test that ten days are shown, that "Load more" shows more, and that the sung days are at the top
- [x] 3.5 Ticking a day marks it done and, 500 ms later, opens the psalm on the stanzas the day holds; a day holding two psalms asks which to open; unticking opens nothing; verify with a component test that the router is pushed to the day's address after the delay, that a two-psalm day opens no psalm until one is chosen, and that the day carries no hyperlink
- [x] 3.6 Add the "Reset progress" control with its confirmation dialog; verify with a component test that the reset asks first, that confirming clears every tick, and that the plan itself is kept
- [x] 3.7 Rename the mode to "Custom split" and check the whole page at 390, 768 and 1440 px; verify with screenshots that the stepper, the toggle and the day rows are usable on a 390 px phone

## 4. The daily plan's page and the home page (#326)

- [x] 4.1 Turn `/daily` into a two-tab page — "365 days" and "Custom version" — using the house tab strip, with both panels rendered by the server and the visible one chosen on the client from the URL and then from `localStorage`; verify with a component test that the tab remembered in the browser is the one shown, that `?tab=custom` selects the custom tab, and that an unknown value falls back to the standard tab
- [x] 4.2 The custom panel: show the reader's plan and a way to open it when they are signed in, and a sign-in way when they are not, without making the page dynamic; verify that `/daily` is still a static route and that the panel asks `/api/custom-plan` for the reader's plan
- [x] 4.3 Add the "Custom version" pill to the home page's Daily card, beside the psalm for today, shown to every visitor; verify that the home page is still `force-static` and that the pill leads to `/daily/custom`
- [x] 4.4 Check `/daily` and the home page at 390, 768 and 1440 px; verify with screenshots that the tab strip reads as a tab strip on a phone and that the two pills fit on the Daily card

## 5. The record (#326)

- [x] 5.1 Add the workstream to `docs/roadmap.md` and the change to `openspec/changes/README.md`; verify that both name the change and the issue
- [x] 5.2 Run the full test suite and `node scripts/repro-typecheck.mjs`; verify that the failures are only the 24 pre-existing ones on `master`

## Workflow follow-up

- The change is merged to `master` and deployed to the preview; the operator's
  phone test on `https://psalter-beta.gsdlabs.dev/daily/custom` is the gate
  before production.
- Archive the change once the operator has signed off, and sync its spec
  delta into the main specs.
