---
id: fl-twyb
title: flume init and serve inside an existing workspace make a nested workspace
kind: bug
created: 2026-12-07
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: [fl-m5j7]
related: [fl-87ym, fl-xxrv]
resolved: 2026-12-07T19:10:38Z
---

## The ask

Run in a project repo or the tasks repo of an existing workspace, `flume init` makes a second `.flume` there (and in a project repo writes and commits a `flume.yaml` into it). The nested workspace then hides the real one: `flume project list` from that repo prints an empty list, exit 0; a daemon served there is invisible to agents in sibling repos ("server not running"). `flume serve` run outside the workspace folder says "run flume init first", which steers the human into this. Found by the fl-xxrv audit, confirmed by running in a documented-layout fixture.

## Design

- `flume init` refuses when a workspace (a `.flume` folder other than the one in the home folder) exists in a folder above, and names it.
- `flume serve` run inside a workspace but not in its folder names the workspace folder to run it in, instead of "run flume init first".
- Spec scenarios in design/specs/cli.md for both, and tests in the documented layout (workspace folder, tasks repo, sibling project repo).

## Discussion (for reference, not authoritative)

From the fl-xxrv audit (advisor, 2026-12-07): src/cli/init.ts:27-66 takes the cwd's git repo as the task root; src/cli/daemon.ts:27-37 requires cwd/.flume with no walk up. Possibly why the RAFT report (fl-87ym) saw the daemon-backed prime miss overlays: a daemon started, or an init run, in another folder (unverified).

Advisor's assumption: no flag to allow a nested workspace (KISS, YAGNI); add one if a real need appears.
