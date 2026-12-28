---
description: Check your own work before calling it done. Re-read the change as a reviewer and hunt for bugs, UX gaps, convention slips, missing tests and stale docs, then fix them. Use before opening or updating any PR, and before saying a task or redesign step is finished.
---

# Done check

Run this **before** you open or update a PR, or say a task is done. It exists because
second-pass reviews kept finding things the first pass should have: an editor whose Save
lost the list's place, a loading flash where the data was already there, a test retyping a
constant, docs describing the app as it was two PRs ago. Finding those yourself is cheaper
than the user finding them.

Work through every section, fix what you find, then rerun the checks. In your summary to
the user, say what this pass caught and fixed. If it caught nothing, say that too.

## 1. Re-read the diff as a reviewer

Run `git diff <base>...HEAD` (the base is `main`, or `redesign` for redesign steps) and read
all of it, including the tests, as if someone else wrote it. Read each touched file whole
where the diff alone hides context. Don't skim the parts you remember writing: those are
where the misses were.

## 2. Bugs: walk every path, not just the main one

For each screen or flow you changed, list the ways in and out of it, then check each one:

- **Leaving and coming back:** open, Back, the app's own back link, the nav, Save, Cancel,
  Delete, a reload, a deep link straight to the address. Does each keep what it should
  (filters, scroll, selection, form input)? Testing one path, like Back, says nothing about
  Save.
- **States:** loading, empty, nothing matches, error, a failed save or delete, one item,
  very many items, long names.
- **Timing:** fast typing, double clicks, a slow response arriving after a newer one, state
  updates that lag the address.
- **Data after a change:** after create, edit or delete, is every list showing it up to date?
- **Backend:** run the `owner-scoping` checklist for anything that reads or writes user data,
  and `safe-migration` for any migration. Look for N+1 queries in list endpoints.

## 3. UX gaps

- A spinner or flash where the data is already on screen.
- The user's place lost: filters, scroll position, a half-filled form.
- Highlights or selection that go stale after a filter, sort or delete.
- Keyboard: tab order, focus after an action, Escape, shortcuts that fire inside a text field.
- Accessible names: every control is findable by role and name.
- Desktop (1440), tablet (900) and phone (390) all looked at, not just the one you built on.
- Anything in the spec or mockup left out: either build it or say plainly why not.

## 4. Conventions

- **One source of truth.** No second copy of a list, label, key or breakpoint. Tests import
  constants rather than retyping them (`PHONE_QUERY`, `SCROLL_KEY`, `GLASSES`).
- **Theme tokens only.** `grep -nE '#[0-9a-fA-F]{3,6}\b|rgba?\(' <new or changed css/tsx>`.
  Every hit is either in `styles/theme.css` or has a comment saying why it can't be a token.
- **No reaching into another component's internals.** If a parent restyles a child's class,
  the child needs a prop (`Select size="sm"`).
- **Breakpoints:** window media queries mark themselves with `/* PHONE_QUERY */`. A layout that
  depends on its column's width uses a container query.
- **Dead code:** unused parameters, exports, props, CSS classes and files the change made
  obsolete. Old components replaced by new ones are deleted.
- **Placement:** components in the folder for their area, pure logic in a `.ts` beside them
  (tested on its own), shared test helpers in `src/test/`.
- Lint at baseline 0 without new `eslint-disable` lines. If you need one, the code is
  usually wrong.

## 5. Tests

- Every behaviour a person can see or do has a test (use the `frontend-test` skill).
- **Every bug fix has a test that fails without the fix.** Prove it: put the old code back,
  watch the test fail, restore. A test that passes either way isn't covering the fix.
- Error paths, not just success: failed load, failed save, failed delete.
- Query by role and name, not CSS classes, wherever the markup allows.

## 6. Docs

Check each of these against the change, and update what is now wrong or missing:

- `CLAUDE.md`: architecture, routes, patterns, conventions.
- `PROJECT_CONTEXT.md`: decisions, status of planned work.
- `backlog.md`: tick what's done, note what was left out.
- `design/redesign-spec.md` if the design changed while building.
- Your memory files, for anything about how the user wants to work.

## 7. Prove it in the browser

Tests don't catch everything: fast typing dropping letters only showed up in a real browser.
Click through the change in headless Chrome against a **copy** of the dev database (see the
local browser verification memory). Script the paths from section 2, run them at all three
widths, and look at the screenshots yourself. Fix, then rerun until it all passes.

## 8. Then finish

```bash
cd frontend && npm test && npm run build \
  && npx eslint . -f json -o eslint-report.json; node scripts/check-lint-baseline.mjs; rm -f eslint-report.json
cd ../backend && source venv/bin/activate && python manage.py test
```

Then the PR (see the PR handoff format memory), with manual-test checkboxes for the paths
in section 2.
