+++
id = "fl-g8xa"
title = "A coordinator launches agents under agents: managed, into a tmux pane pool with a cap"
kind = "feature"
state = "claimed"
created_at = "2026-12-09T18:01:26.589Z"
updated_at = "2026-12-12T00:53:09.346493970Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:coord-g8xa",
]
ticket = "g8xa"

[impact]
modify = ["r-5e10"]
files = [
    "src/cli/session.ts",
    "src/cli/agent.ts",
    "src/core/agents.ts",
    "src/core/tmux.ts",
    "src/daemon/sessions.ts",
    "src/daemon/server.ts",
    "src/daemon/record.ts",
    "src/cli/help.ts",
    "design/specs/agent.md",
    "design/specs/api.md",
    "design/specs/cli.md",
    "test/*session*.test.ts",
]
+++

docs/tickets/open/a-coordinator-launches-g8xa.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.917Z
aide: held for the human's design go (changes who launches agents; P2). Open points are under Design.

### note · external:advisor · 2026-12-10T00:12:12.500Z
human via advisor: design partly agreed (flume launches on an agent's request; only with agents: managed; any agent may). Still open: pane source and cap. Words in Discussion.

### note · external:advisor · 2026-12-11T22:10:33.161Z
human via advisor: answered all open points 2026-12-11 (6-up windows grouped by epic, panes kept and reused, new agent done command, cap 12 on total agents). Design rewritten; words in Discussion. Waiting for the human's go.

### note · external:advisor · 2026-12-11T22:15:29.363Z
readied by external:advisor

### note · external:advisor · 2026-12-11T22:15:29.396Z
human via advisor: design go, 2026-12-11, verbatim: "yes, ready it". Readied.
