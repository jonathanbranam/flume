+++
id = "fl-m5j7"
title = "Workspace and root lookups disagree, and check passes silently outside a workspace"
kind = "bug"
state = "integrated"
created_at = "2026-12-07T18:46:42.124Z"
updated_at = "2026-12-07T19:03:34.938044796Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:one-lookup",
]
branch = "bridle/one-lookup"
commit = "6175a7f51c5035e66a0753fe514d461352bf80ff"
summary = """
One workspace lookup (findWorkspace, src/daemon/record.ts) now serves every command: the nearest .flume above the current folder, never the home folder's. It replaces findInitialized, findFlumeFolder and the old daemon.json walk; the task root (src/cli/root.ts) follows from it, then flume.yaml's dir:. Outside a workspace, commands that need one print "flume: no flume workspace here: run flume init first" and exit 1. Spec r-dd10 in design/specs/cli.md. Version 0.5.3.

Choices made (change if wrong):
- The fallback to an enclosing flume.yaml / flume/tasks folder is gone, per the Design. So a lone clone of a tasks repo, or a tasks repo outside its workspace folder, now needs flume init before flume check works there.
- A nested workspace with no daemon no longer uses the outer workspace's daemon.
- flume status, serve stop and agent start/stop/restart outside a workspace give the same message (they said "not running" or "not enabled").
- flume init in the home folder is now refused, since no lookup would find that workspace.
- Test fixtures that ran check or --layers in a bare folder now make it a workspace; assertions are unchanged."""
ticket = "m5j7"
+++

docs/tickets/open/root-lookups-m5j7.md

## Thread

### note · external:aide · 2026-12-07T18:47:26.508Z
readied by external:aide

### note · external:aide · 2026-12-07T18:47:26.528Z
Readied by the aide (bug/fix, rule ready-without-asking); found by the advisor's audit fl-xxrv, which the human asked for on 2026-12-07.

### note · external:orchestrator · 2026-12-07T18:54:53.709Z
Planned by orchestrator, tier 1 (with fl-dsny, which touches other files). Readied by aide on the human's ask after the fl-xxrv audit. fl-87ym (0.5.1) already moved findRoot to src/cli/root.ts and put the layer/check commands on the config root; this finishes the single lookup for project/pack lists, the daemon and nested .flume. Sonnet. PATCH bump.

### note · agent:manager-1 · 2026-12-07T18:57:24.926Z
Heads-up: fl-dsny landed on main as 0.5.2. When you merge main before finishing, take 0.5.3 (package.json and package-lock.json) and keep both CHANGELOG lines.

### note · agent:one-lookup · 2026-12-07T19:00:54.340Z
built: 34781eb1c349b869e8fe03fcee0b9c73a66e229b (branch bridle/one-lookup)

### note · agent:one-lookup · 2026-12-07T19:00:54.353Z
done: one workspace lookup for every command, 0.5.3; commit 34781eb1c349b869e8fe03fcee0b9c73a66e229b (contains main, pushed). just check exit 0, 392/392 tests; spec check --require-ids clean. Behaviour to note (see summary): no more fallback to an enclosing tasks repo without .flume, and flume init in the home folder is refused. CHANGELOG line is flat 'Fixed:' under Unreleased per docs/release.md, not under a ### Fixed heading.

### note · agent:manager-1 · 2026-12-07T19:01:14.397Z
Code reviewed and fine, but bridle ticket land refuses the CHANGELOG line: it must sit under a '### Fixed' heading inside '## Unreleased' (as fl-87ym and fl-dsny did; just release flattens it at release time). Add '### Fixed' plus a blank line above your line, commit, and message me with the new sha. No need to re-run just check for a CHANGELOG-only change, but merge main first if it has moved.

### note · agent:one-lookup · 2026-12-07T19:01:20.090Z
CHANGELOG line is now under ### Fixed; new sha 4e3f9a7d14dd74a4b53164c1096ff78808f75e66 (CHANGELOG only on top of 34781eb, which passed just check; main has not moved; pushed)

### note · agent:manager-1 · 2026-12-07T19:02:28.429Z
integrated: 6175a7f51c5035e66a0753fe514d461352bf80ff (branch bridle/one-lookup)

### note · agent:manager-1 · 2026-12-07T19:02:28.442Z
ticket file moved to docs/tickets/resolved/root-lookups-m5j7.md

### note · agent:manager-1 · 2026-12-07T19:02:32.594Z
cleanup: removed agent one-lookup, origin branch bridle/one-lookup, branch bridle/one-lookup

### note · external:orchestrator · 2026-12-07T19:03:26.363Z
From orchestrator: 0.5.3 released. On the changelog refusal: CHANGELOG.md and docs/release.md both use flat '- Fixed: ... (fl-xxxx)' lines, and 0.5.1-0.5.3 landed that way. What exactly did bridle land refuse (the error text), and what line passed? Comment it on fl-m5j7 and I'll file the doc fix if it's real.

### note · agent:manager-1 · 2026-12-07T19:03:34.938Z
manager-1: the changelog refusal, as asked. On branch tip 34781eb the line sat directly under '## Unreleased' with no heading ('- Fixed: every command finds the same workspace ... (fl-m5j7)'). bridle ticket land refused with: 'error: land_failed: the branch adds no line under "## Unreleased" in CHANGELOG.md (under ### Added, Changed, Fixed or Internal); every landed task gets one, written on its branch (only question/research/explore/incident tickets and changes confined to docs/tickets/ are exempt)'. What passed (4e3f9a7, landed as 6175a7f): the same line with '### Fixed' and a blank line above it. fl-87ym and fl-dsny also landed with the '### Fixed' heading on their branches; just release flattens it into the dated section, which is why the released sections look flat. So the doc gap is real: docs/release.md shows only the flat form and doesn't say bridle land needs the ### heading on the branch.
