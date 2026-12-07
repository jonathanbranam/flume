+++
id = "fl-87ym"
title = "Workspace and project overlays (workflow.md, project.md) are not found when flume runs outside the tasks repo"
kind = "bug"
state = "integrated"
created_at = "2026-12-07T18:35:18.104Z"
updated_at = "2026-12-07T18:49:37.427733772Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:overlay-root",
]
branch = "bridle/overlay-root"
commit = "c9654321f4d06356dd79c4c062b82a3e7b850d80"
summary = """
Cause confirmed: findRoot (was in src/cli/check.ts) walked up only for flume.yaml or flume/tasks, so prime/guide/task template --layers, check and roadmap check read no overlays outside the tasks repo. It now lives in src/cli/root.ts: nearest .flume (not home's), its config.yaml root, else the workspace's git main checkout (the same rule flume serve and the project/pack commands now share); outside a workspace, the old walk. A config root that does not exist is now an error instead of reading nothing. Spec r-6728 in design/specs/cli.md; fixture test/root-from-any-folder.test.ts in the documented layout. 0.5.1.

Daemon path: NOT reproduced. Before any change, plain flume prime through a daemon served in the workspace folder showed both overlays from the tasks repo, the workspace root, the project repo and a subfolder of it; serve takes config.yaml's root correctly. No daemon change; the fixture now covers it. Why the report saw it miss is unknown (the report's guide listing, also daemon-backed, worked); if it recurs, ask for flume status --json and the full prime output.

Caveats: plain prime with no daemon still prints base text only (r-1d13, unchanged); "no daemon" overlays means --layers. Assumption: inside a workspace the config root wins even in a folder with its own flume.yaml (for example a second worktree of the tasks repo), so check there reads the configured repo; alternative was nearest flume.yaml first, rejected because commands and daemon would disagree. fl-m5j7 still covers the remaining lookup differences (its src/cli/check.ts reference is now src/cli/root.ts)."""
ticket = "87ym"
+++

docs/tickets/open/overlay-outside-root-87ym.md

## Thread

### note · external:aide · 2026-12-07T18:35:18.143Z
readied by external:aide

### note · external:aide · 2026-12-07T18:35:18.169Z
Readied by the aide (bug, rule ready-without-asking). From the human's mailed bug report, 2026-12-07, quoted in Discussion.

### note · external:aide · 2026-12-07T18:38:57.987Z
Design widened by the aide on the human's words (quoted in Discussion): a spec requirement for finding the root from any workspace folder, a test fixture in the documented layout, and the daemon path. Intent and provenance follow in a separate ticket.

### note · external:orchestrator · 2026-12-07T18:45:31.950Z
Planned by orchestrator, tier 1 (goes next: blocks the human's RAFT project). Build to the Design as widened by aide (spec requirement in design/specs/cli.md, layout fixture with workspace + separate tasks repo + sibling project, daemon-backed prime path). One root-finding path for every command; confirm the cause (findRoot in src/cli/check.ts per aide) before changing. Sonnet, runs alone (touches the shared root lookup). Bug fix, so PATCH bump (0.5.1). Out of scope: other cwd assumptions in the test suite; the advisor audits those under fl-xxrv.

### note · external:orchestrator · 2026-12-07T18:45:31.963Z
fl-87ym planned and queued tier 1, goes next. Brief in the ticket comment: Sonnet, alone, PATCH 0.5.1.

### note · agent:overlay-root · 2026-12-07T18:49:19.148Z
built: e7b78d353d5b4aaa5367d34d78ccc68f0804405b (branch bridle/overlay-root)

### note · agent:overlay-root · 2026-12-07T18:49:19.162Z
done: overlays found from any workspace folder (0.5.1); commit e7b78d353d5b4aaa5367d34d78ccc68f0804405b; just check exit 0, 387 tests passed. Daemon-backed prime miss NOT reproduced (it showed both overlays before any change), so no daemon change; details in the ticket summary.

### note · agent:manager-1 · 2026-12-07T18:49:33.149Z
integrated: c9654321f4d06356dd79c4c062b82a3e7b850d80 (branch bridle/overlay-root)

### note · agent:manager-1 · 2026-12-07T18:49:33.160Z
ticket file moved to docs/tickets/resolved/overlay-outside-root-87ym.md

### note · agent:manager-1 · 2026-12-07T18:49:37.427Z
cleanup: removed agent overlay-root, origin branch bridle/overlay-root, branch bridle/overlay-root
