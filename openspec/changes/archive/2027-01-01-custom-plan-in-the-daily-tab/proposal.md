# Proposal

## Why

The daily plan's page has two tabs — the standard calendar and the reader's own
version — but the second tab only offers a button that takes the reader to a
separate page to see the plan. The operator asked for the plan to be
*displayed in the tab*: one place, no step in between.

## What Changes

- **The custom tab shows the plan.** `/daily?tab=custom` renders the plan
  itself — the build mode, the day list, the tick-off, the reset — in the
  tab's panel, instead of a summary and a button that navigates elsewhere.
- **`/daily/custom` becomes a way in, not a second copy.** The address keeps
  working and takes the reader to the tab, so old links, bookmarks and the
  sign-in callback land in the one place the plan lives.
- **The home page's "Build your own" pill goes to the tab**, because that is
  where the plan is.
- The plan's own breadcrumb trail goes with its page; the daily plan's page
  keeps its own.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `navigation/daily-plan`: the custom tab of the daily plan's page shows the
  plan; the home page's way to the plan goes to that tab; the old plan
  address leads to it.
- `daily/custom-plan`: the plan is displayed in the daily plan's page.

## Impact

- `src/app/daily/page.tsx` — the custom tab's panel.
- `src/app/daily/custom/page.tsx` — becomes a redirect.
- `src/components/daily/CustomVersionPanel.tsx` — replaced by the tab's plan.
- `src/app/api/custom-plan/plan/route.ts` — new: the reader's plan, as data.
- `src/lib/custom-plan-view.ts` — new: the one place the plan's data is
  assembled, shared by the page and the endpoint.
- `src/components/custom-plan/CustomPlanView.tsx` — tells its host when the
  plan has changed, so the tab can fetch the new days.
- `src/components/TodayPsalmBadge.tsx` — the pill's target.
- The daily plan's page stays `force-static`; the plan is fetched when the
  tab is opened.
