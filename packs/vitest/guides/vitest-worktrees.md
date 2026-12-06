---
name: vitest-worktrees
description: "One-time setup: configure Vitest so npm test on main skips the copies of tests inside Claude worktrees under .claude/ (and the Node 25+ localStorage fix)."
---

# Vitest with Claude worktrees

One-time setup: configure Vitest so `npm test` on main skips the copies of tests inside Claude
worktrees under `.claude/` (and the Node 25+ localStorage fix). Do this once per project, not on
every change.

Flume agents make code changes in git worktrees. Claude Code puts them under
`.claude/worktrees/<name>/`, inside the project folder. Vitest looks for tests
from the project root and skips only `node_modules` and a few other folders, so a
`npm test` on main also runs every worktree's copy of the tests.

## The symptom

`npm test` on main reports more test files than the project has, with paths
starting `.claude/worktrees/`. React component tests in those copies fail with
hook errors such as `Cannot read properties of null (reading 'useReducer')`:
the copy loads its own `node_modules/react-dom` alongside main's `react`, and two
copies of React break hooks. The project's own tests still pass.

## The fix

Exclude `.claude/` in the `test` block of `vite.config.js` (or
`vitest.config.js`), keeping Vitest's defaults:

```js
import { configDefaults } from "vitest/config";

export default defineConfig({
  test: {
    // Agent worktrees live under .claude/; don't run their copies of the tests.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
```

Spread `configDefaults.exclude`: setting `exclude` alone replaces the defaults
and Vitest would start running tests inside `node_modules`.

## Check it

With a worktree present under `.claude/worktrees/`, run `npm test` on main. It
should list only the project's own test files.

## Related: Node 25+ and localStorage

Node 25+ has a global `localStorage` that is undefined without
`--localstorage-file`, and it hides jsdom's. Turn it off in the test workers
instead of shimming it:

```js
test: {
  poolOptions: { forks: { execArgv: ['--no-experimental-webstorage'] } },
},
```
