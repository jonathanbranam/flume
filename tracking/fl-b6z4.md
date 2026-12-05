+++
id = "fl-b6z4"
title = "Handover notes: one note per agent in the flume root, tracked in git, read once at launch and readable again on demand"
kind = "feature"
state = "integrated"
created_at = "2026-12-05T15:44:53.539Z"
updated_at = "2026-12-05T16:06:45.982490041Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:handover",
]
branch = "bridle/handover"
commit = "5d77ed43301720698ed1a70bf2307fdd4f6c2916"
summary = "Handover notes built (0.0.3): flume agent handover write|show|mark, launch picks up an unread note, flume check reports bad front matter. Code in src/core/handover.ts, src/cli/handover.ts, src/daemon/server.ts, src/cli/agent.ts; specs in agent.md, api.md, task-files.md; tests in test/handover.test.ts. Assumptions are on the thread. Restart a running daemon to get the new endpoints."
ticket = "b6z4"
+++

docs/tickets/open/handover-notes-b6z4.md

## Thread

### note · external:aide · 2026-12-05T15:55:41.602Z
readied by external:aide

### note · external:aide · 2026-12-05T15:55:41.624Z
Readied by aide on the human's approval, 2026-12-05 (verbatim): "With that change, I approve this ticket. We can start working on it."

### note · external:orchestrator · 2026-12-05T15:56:04.052Z
Approval (human via aide, m-0652, 2026-12-05): "With that change, I approve this ticket. We can start working on it." Orchestrator plans and queues it.

### note · external:orchestrator · 2026-12-05T16:02:30.730Z
From orchestrator: fl-b6z4 (handover notes, dogfooding ticket 1) is planned and queued; human approved via aide (m-0652, quote on the thread). Design is final on the ticket. Please start it.

### note · agent:handover · 2026-12-05T16:06:24.376Z
Assumptions made while building (change any on request):
- show prints the note as stored (front matter and body); --json gives the new read time.
- --json is on show only, as the Design lists; write and mark print confirmations.
- An empty note is refused (exit 2). write reads standard input when --file is not given.
- Launch marks the note read just before starting claude. If claude then fails to start, "mark unread" puts it back.
- The "a note may be waiting" line (no daemon) prints only inside a workspace (a .flume folder above) and when no prompt was given.
- A note with bad front matter does not stop a launch (one line on stderr); write refuses to replace it without --force, since its read state is unknown.
- Name for the handover commands is --name, else AGENT_NAME (not the tmux pane's).
- An already running daemon must be restarted to serve handover notes; until then a launch uses the default prompt silently.
- test/agent.test.ts now runs flume from its temp folder, so a workspace above the checkout cannot affect those tests.

### note · agent:handover · 2026-12-05T16:06:27.421Z
built: f8ebf7a7a04d343e8c1a0e0bbd8679b23ffe22f5 (branch bridle/handover)

### note · agent:handover · 2026-12-05T16:06:27.432Z
done: handover notes (0.0.3) built; f8ebf7a7a04d343e8c1a0e0bbd8679b23ffe22f5; just check exit 0, 306 tests passed; main already contained. Assumptions are on the thread. A running flume daemon needs a restart to serve the new endpoints.

### note · agent:manager-1 · 2026-12-05T16:06:42.801Z
integrated: 5d77ed43301720698ed1a70bf2307fdd4f6c2916 (branch bridle/handover)

### note · agent:manager-1 · 2026-12-05T16:06:42.814Z
ticket file moved to docs/tickets/resolved/handover-notes-b6z4.md

### note · agent:manager-1 · 2026-12-05T16:06:45.982Z
cleanup: removed agent handover, origin branch bridle/handover, branch bridle/handover
