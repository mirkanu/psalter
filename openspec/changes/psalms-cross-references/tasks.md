# Tasks — psalms-cross-references

## 1. The filter

- [ ] 1.1 In `src/components/PsalmTabs.tsx`, the cross-references leave out the topic named "Psalms", and a verse with nothing else left is not listed.
- [ ] 1.2 The section itself is not rendered when no verse has anything to show.
- [ ] 1.3 The excluded topic is named by its name, not its id, so a re-import cannot bring it back by renumbering.
- [ ] 1.4 Tests: a verse whose only topic is "Psalms" is not listed; a verse with "Praise" is listed with "Praise" and without "Psalms"; a doctrine is still listed.

## 2. Verify

- [ ] 2.1 `npm test` — the new tests pass, and the pre-existing failure set is unchanged from `master` (29 failures).
- [ ] 2.2 `node scripts/repro-typecheck.mjs` — type check passes.
- [ ] 2.3 `openspec validate psalms-cross-references --strict` — valid.
- [ ] 2.4 Deploy to the preview and check by hand on a psalm's Study tab: the "Psalms" chip is gone, and the other chips are unchanged.

## 3. Ship

- [ ] 3.1 Open a PR against `master`, referencing issue #108.
- [ ] 3.2 Merge, delete the branch, archive this change, and comment the outcome on issue #108.
- [ ] 3.3 Deploy to production **only after the operator has tested it on the preview**.
