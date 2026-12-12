+++
id = "fl-xwns"
title = "flume task new --assignee"
kind = "feature"
state = "claimed"
created_at = "2026-12-12T03:04:30.410Z"
updated_at = "2026-12-12T03:10:20.016990526Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:new-assignee",
]
ticket = "xwns"

[impact]
files = [
    "src/core/store.ts",
    "src/core/update.ts",
    "src/daemon/server.ts",
    "src/cli/task.ts",
    "design/specs/**",
    "docs/help/tasks.md",
    "test/**",
    "CHANGELOG.md",
    "package.json",
    "package-lock.json",
]
+++

docs/tickets/open/new-assignee-xwns.md

## Thread

### note · external:advisor · 2026-12-12T03:04:34.274Z
readied by external:advisor

### note · external:advisor · 2026-12-12T03:04:34.296Z
human via advisor, 2026-12-11, verbatim: "F7 seems like a good choice to just do it." Readied.

### note · agent:manager-5 · 2026-12-12T03:05:15.171Z
Plan (manager-5). Files: src/core/store.ts, src/core/update.ts (shared name and project check), src/daemon/server.ts (POST /api/tasks), src/cli/task.ts, design/specs/{cli,api,workflow}.md and .ids, docs/help/tasks.md, test/, CHANGELOG.md, package.json and package-lock.json (0.26.0).
Assumptions: (1) assignee and agent are set exactly as task assign sets them (agent too, unless human). (2) The project rule applies: an agent naming itself on a task of another project is refused and nothing is created; the human or another name is not refused. (3) History gets the usual create line and then the usual assign line, so it reads the same as the two commands; the git commit is one. Alternative: an assignee key on the create line; rejected because readers of history would need to know two forms. (4) --assignee needs a value; no shorthand for yourself (YAGNI).
