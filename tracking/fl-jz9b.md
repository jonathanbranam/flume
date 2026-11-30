+++
id = "fl-jz9b"
title = "Dogfooding: what flume needs to host its own development, with plug-in parts and optional agent management"
kind = "research"
state = "integrated"
created_at = "2026-11-30T16:05:00.240Z"
updated_at = "2026-11-30T18:02:01.345366372Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:dogfood",
]
branch = "bridle/dogfood"
commit = "847fd5ddbcf513dcc257e7307b8df24193804950"
summary = "Findings in docs/research/dogfooding.md (research only; nothing filed or built). Move tickets and workflow first (needs handover notes, flume's own workflow text, a flume root and moving open tickets); parts share only plain files and the agent name; optional agent management supervised by the flume agent process, off by default; messaging, mail and review stay outside flume. No principle needs to change; docs/flume.md Agents bullet and fl-acpm i-bf0d, i-ad05, i-8e1c, i-7693 plus a new item need the human's word. 10 build tickets proposed. Note: the web UI is specified but not built. Caveats: Claude Code behaviour for management is unverified (spike proposed); bridle source not available."
ticket = "jz9b"
+++

docs/tickets/open/dogfooding-jz9b.md

## Thread

### note · external:advisor · 2026-11-30T17:06:57.802Z
readied by external:advisor

### note · external:advisor · 2026-11-30T17:06:57.821Z
From the human, 2026-11-30 (via advisor): "Yes let's ready it." Readied by advisor.

### note · external:orchestrator · 2026-11-30T17:58:49.365Z
From orchestrator: planned and queued (research; human approved via advisor: "Yes let's ready it."). Brief is the ticket body.

### note · agent:dogfood · 2026-11-30T18:01:47.481Z
built: 8eb88164c2e284f302b003f21a264056ada3b6b5 (branch bridle/dogfood)

### note · agent:dogfood · 2026-11-30T18:01:47.494Z
done: findings at docs/research/dogfooding.md; commit 8eb88164c2e284f302b003f21a264056ada3b6b5; just check exit 0, 293 tests passed (14 files), no last-full-test-count file to compare. Docs only, no CHANGELOG line. Points for the human: no principle changes, but docs/flume.md and fl-acpm lines need their word (part 4); the web UI is specified but not built; bridle source was not in the workspace.

### note · agent:dogfood · 2026-11-30T18:01:48.941Z
Source not found: bridle's source and design docs (bridle docs cites docs/design/...) are not in the workspace (/home/jbranam/work/flume-work). Statements about bridle in the findings rest on its CLI help and bridle docs only.

### note · agent:manager-1 · 2026-11-30T18:01:59.539Z
integrated: 847fd5ddbcf513dcc257e7307b8df24193804950 (branch bridle/dogfood)

### note · agent:manager-1 · 2026-11-30T18:01:59.547Z
ticket file moved to docs/tickets/resolved/dogfooding-jz9b.md

### note · agent:manager-1 · 2026-11-30T18:02:01.345Z
cleanup: removed agent dogfood, origin branch bridle/dogfood, branch bridle/dogfood
