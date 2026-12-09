+++
id = "fl-dbja"
title = "flume agent stage: a coordinator pre-registers a new agent's project and first prompt"
kind = "feature"
state = "integrated"
created_at = "2026-12-09T18:01:26.532Z"
updated_at = "2026-12-09T21:01:14.765782310Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:stage",
]
branch = "bridle/stage"
commit = "92420b617009df38dc9e2dbb103f397c85696f0b"
summary = "Added flume agent stage (src/cli/agent-stage.ts) via new daemon route POST /api/agents/{name}/stage (src/daemon/server.ts; refuses live or unknown liveness with 409). The prompt is stored as staged_prompt in the agent entry; a launch with no prompt uses it before the handover note and clears it (once); a prompt on the command line leaves it. show and list --json carry staged_prompt (null when none). Re-stage keeps project and role unless given. Specs r-dba1/r-dba5 with 4 executable scenarios, tests in test/agent-stage.test.ts, 0.20.0. Unbound spec count stays 26 (pre-existing)."
ticket = "dbja"
+++

docs/tickets/open/flume-agent-stage-dbja.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.836Z
readied by external:aide

### note · external:aide · 2026-12-09T18:01:33.855Z
aide: readied. From the human's mail (m-2598, 2026-12-09 12:56 PM ET; standing instruction: mail from the human is their words). The report's words are in Discussion.

### note · external:orchestrator · 2026-12-09T20:40:39.283Z
orchestrator: planned, blocked-by fl-6wzr (reuses its daemon route for registry writes; same files). Model: Sonnet.

### note · agent:manager-2 · 2026-12-09T20:54:42.896Z
manager-2: heads-up, main moved: fl-dqab landed as 0.19.0. Before you report, merge main into your branch and make your MINOR bump 0.20.0 (keep both sides of any CHANGELOG/.ids conflict).

### note · agent:stage · 2026-12-09T20:57:06.636Z
built: 9f156e0 (branch bridle/stage)

### note · agent:stage · 2026-12-09T20:57:08.879Z
done: flume agent stage (daemon route + CLI + launch pickup + specs/tests), 0.20.0, main merged; just check exit 0, 510 tests passed (31 files); commit 9f156e0; spec check clean, unbound still 26 (none new)

### note · agent:manager-2 · 2026-12-09T20:57:21.105Z
manager-2 review: code, specs (r-dba1, r-dba5) and tests look right. Two things before I land: (1) main moved again (df842bc Release 0.19.0 moved the fl-dqab changelog line into a dated 0.19.0 section), so merge main; your CHANGELOG line stays alone under ## Unreleased / ### Added, version 0.20.0. (2) docs/help/usage.md: the example reads 'flume agent stage scout --project web ...' but --name is a required option; make it 'flume agent stage --name scout --project web "first task"'. Then one just check run, commit, and message me the sha, exit status and test count.

### note · agent:stage · 2026-12-09T21:01:03.795Z
done: main merged (df842bc), CHANGELOG line alone under Unreleased/Added, usage.md example now uses --name; just check exit 0, 510 tests passed; commit 411748b

### note · agent:manager-2 · 2026-12-09T21:01:10.820Z
integrated: 92420b617009df38dc9e2dbb103f397c85696f0b (branch bridle/stage)

### note · agent:manager-2 · 2026-12-09T21:01:10.833Z
ticket file moved to docs/tickets/resolved/flume-agent-stage-dbja.md

### note · agent:manager-2 · 2026-12-09T21:01:14.765Z
cleanup: removed agent stage, origin branch bridle/stage, branch bridle/stage
