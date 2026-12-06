---
id: fl-srjf
title: "First guide pack: Vitest with Claude worktrees (exclude .claude/ from test discovery; Node 25+ localStorage fix)"
kind: feature
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-j4dn]
related: [fl-j4dn]
---

## The ask

A trial project asks flume to ship setup guides for common stacks as installable packs, starting with a Vitest pack. Its first guide is "Vitest with Claude worktrees". Agents' worktrees live under `.claude/worktrees/` inside the project, so Vitest on main also runs every worktree's copy of the tests, and React tests there fail with duplicate-React hook errors. The guide also covers Node 25+ hiding jsdom's `localStorage`. This ticket supplies the first pack's content; the pack mechanism itself is fl-j4dn (held). Filed from an external issue (the trial workspace).

## Design

- **Waits for fl-j4dn**, the pack mechanism (held). When packs exist, ship a `vitest` pack whose first guide is `vitest-worktrees`, with the text below as its starting point.
- **Until then:** nothing is built. The trial keeps its copy in `flume/workspace/guides/vitest-worktrees.md`, which passes `flume check`.

## Discussion (for reference, not authoritative)

External issue, filed by the human's trial workspace (`~/work/flume-trial-work/trial-flume/docs/issues/guide-packs-vitest.md`, flume 0.0.7). The request:

- Packs are browsable and installable at `flume init` / `flume project add`.
- Installing one copies its guides into `workspace/guides/` (or `projects/<p>/guides/`) and commits them, like `flume workflow install`.

The guide as the trial wrote it (copied so it outlives the trial):

````markdown
---
name: vitest-worktrees
description: Configure Vitest so npm test on main skips the copies of tests inside Claude worktrees under .claude/ (and the Node 25+ localStorage fix).
---

# Vitest with Claude worktrees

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
import { configDefaults } from 'vitest/config';

export default defineConfig({
  test: {
    // Agent worktrees live under .claude/; don't run their copies of the tests.
    exclude: [...configDefaults.exclude, '.claude/**'],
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
````

The human, 2026-12-06 (via aide, verbatim): "Can you read these issues that were filed by the trial project and create tickets for them?"
