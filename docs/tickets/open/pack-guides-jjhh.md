---
id: fl-jjhh
title: Guides from an enabled pack are not listed, printed or primed; flume guide <name> exits 0 when there is no such guide
kind: bug
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-j4dn, fl-srjf]
---

## The ask

Filed from an external issue (the trial workspace, found in 0.3.0). After 'flume pack install --builtin vitest', the pack's guide vitest-worktrees is found by 'flume preview guide' but not by 'flume guide', 'flume guide <name>' or prime, so an agent never learns it exists. 'flume guide <name>' for a missing guide prints an error but exits 0.

## Design

- **Guides from enabled packs count as guides.** They show up in `flume guide` (and `--json`, with and without `--project`), in `flume guide <name>` and in prime's `<guides>` block, the same as a guide in the layer's own `guides/`. The guide's name and description come from the merged result, in the same order `flume preview` uses (base, workspace packs, workspace, project packs, project). Disabled packs' guides don't show up.
  - A likely cause: guide discovery reads only the `guides/` folders of base, workspace and project, while the merge code already includes packs. Use one list of layers for both.
- **`flume guide <name>` with no such guide** prints `flume: no guide <name>` on stderr and exits 1.
- **Specs and tests:**
  - A test: an enabled pack's guide is listed, printed and primed, and a disabled pack's guide isn't.
  - The missing-guide exit code.
  - Update the guide and packs specs to match.

### Not in this ticket

- The issue's "small extra": seeing a pack's contents before installing it. `flume pack install` already shows what's in the pack and asks before it changes anything (fl-z6bp). A `--dry-run` for non-interactive runs is a separate feature, if the human wants it.

## Discussion (for reference, not authoritative)

External issue, filed by the human's trial workspace: `~/work/flume-trial-work/trial-flume/docs/issues/pack-guides-not-listed.md` (found in 0.3.0, status draft). The human handed it over: "Another bug found and filed from the flume trial project; treat this like an email you've received".

The issue's steps:

```sh
flume pack install --builtin vitest --force
# then remove the workspace's own guides/vitest-worktrees.md, so only the pack has it
flume guide
flume guide vitest-worktrees
flume prime --name scout
flume preview guide vitest-worktrees --layers
```

What it saw:
- `flume pack list`: `workspace  vitest  enabled  builtin  0.3.0`.
- `flume guide`: nothing (`--json`: `[]`).
- `flume guide vitest-worktrees`: `flume: no guide vitest-worktrees`, exit 0.
- `flume prime --name scout`: no `<guides>` block.
- `flume preview guide vitest-worktrees --layers`: found, every section from `flume/workspace/packs/vitest/guides/vitest-worktrees.md`.
- `flume check`: no problems.

The client keeps its own copy and verifies the fix itself; the aide doesn't edit it.
