# Built-in packs

Each folder here that holds a `pack.yaml` is a pack shipped with flume, installed with
`flume pack install --builtin <pack>`. The packs shipped today:

- `vitest`: one-time Vitest setup (exclude `.claude/` worktree tests; Node 25+ localStorage fix), fl-srjf.
- `coordinator`: the coordinator and worker roles (`roles/coordinator.md`, `roles/worker.md`), fl-dqab.
