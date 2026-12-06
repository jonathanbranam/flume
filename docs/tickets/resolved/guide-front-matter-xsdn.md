---
id: fl-xsdn
title: "Guide front matter: document its fields in flume help, and clearer flume check messages for an empty block and a missing name"
kind: fix
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-06T17:12:46Z
---

## The ask

Neither `flume help usage` nor `flume help setup` says which front matter a guide file (`guides/<name>.md`) needs. A trial project had to work it out one `flume check` error at a time, and two of those errors are misleading: an empty `---` block reports "front matter missing", and a missing `name` prints a raw JavaScript `undefined`. Document the fields with an example, and fix the two messages. Filed from an external issue (the trial workspace).

## Design

- **`flume help usage`, "Changing the workflow":** a short section on guide front matter, with this example:
  ```markdown
  ---
  name: vitest-worktrees        # required; equals the file name without .md
  description: One line shown by flume guide.   # required
  ---

  # Vitest with Claude worktrees
  ```
  The section also says whether a guide that overlays one in a lower layer needs its own front matter (state what the code does today).
- **`flume help setup`:** points to that section where it lists "guides".
- **`flume check` messages:**
  - An empty block: "front matter is empty (needs name, description)".
  - A missing `name`: "front matter field name missing". No `undefined` in any message.
  - The other messages stay.
- The specs for guide files and check messages, and the tests (empty block, missing name), are updated to match.

## Discussion (for reference, not authoritative)

External issue, filed by the human's trial workspace (`~/work/flume-trial-work/trial-flume/docs/issues/guide-front-matter-help.md`, found on flume 0.0.7). The aide copied the issue's own steps and fixes here. The client will re-verify on the version that lands this.

The `flume check` messages, in order, as the trial hit them:
1. No front matter: `front matter missing (a --- block at the top)`
2. An empty `---`/`---` block: the same message.
3. `name` only: `front matter field description missing`
4. `description` only: `front matter name undefined differs from the file name vitest-worktrees`
5. A wrong `name`: `front matter name other differs from the file name vitest-worktrees`

The human, 2026-12-06 (via aide, verbatim): "Can you read these issues that were filed by the trial project and create tickets for them? ... Great first trial, these things are expected."
