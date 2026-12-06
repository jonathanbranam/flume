---
id: fl-jjhh
title: Files from an enabled pack (guides, roles, templates, workflow parts) are not found by listing, printing or prime; a missing name exits 0
kind: bug
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-j4dn, fl-srjf]
resolved: 2026-12-06T19:37:26Z
---

## The ask

Filed from an external issue (the trial workspace, found in 0.3.0). After 'flume pack install --builtin vitest', the pack's guide vitest-worktrees is found by 'flume preview guide' but not by 'flume guide', 'flume guide <name>' or prime, so an agent never learns it exists. 'flume guide <name>' for a missing guide prints an error but exits 0.

## Design

- **Everything a pack holds counts, everywhere flume looks.** An enabled pack's files are found by every command that finds files by layer, exactly like the layer's own files:
  - guides: `flume guide` (and `--json`, with and without `--project`), `flume guide <name>`, and prime's `<guides>` block;
  - roles: `flume role` listings, `flume prime --role`, and the agent text;
  - workflow, phases, project, first-prompt and templates (`flume task template`, `task instructions`).

  The merge order is the one `flume preview` uses: base, workspace packs, workspace, project packs, project. This applies to packs in the workspace and packs in a project. Disabled packs count nowhere.
  - A likely cause: file discovery (which names exist) reads only each layer's own folders, while the merge code (`preview`) already includes packs. Use one list of layers, packs included, for both, so no command can miss them again.
- **`flume guide <name>` with no such guide** prints `flume: no guide <name>` on stderr and exits 1. The same goes for a missing role, or any other part that is asked for by name.
- **Tests:**
  - For each kind of file (guide, role, template, workflow part), a pack's file is found when the pack is enabled, from a workspace pack and from a project pack, including when only the pack has it.
  - A disabled pack's files are not found.
  - The missing-name exit codes.
- **Intent and specs:**
  - In `docs/intent/packs.md`, i-f3bc says a pack is "merged by the same rules as the other layers". Add that an enabled pack's files are found and listed by every command, the same as the layer's own files, with the reason: an agent never learns of a file it isn't shown.
  - Update `design/specs/packs.md`, `layers.md` and `cli.md` to match.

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

The human, 2026-12-06 (via aide, verbatim): "be sure when fixing this bug to add tests for this and update the intent to reflect how this should work; be sure this works for guides in workspaces and projects and any other types of files such as agent roles"

The client keeps its own copy and verifies the fix itself; the aide doesn't edit it.
