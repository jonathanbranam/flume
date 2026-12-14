---
id: fl-968z
title: "Agents aren't told about handover notes: name flume agent handover write in the orientation and the context notice"
kind: bug
created: 2026-12-14
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-14T23:32:27Z
---

## The ask

An agent primed by flume doesn't learn that handover notes exist: `flume prime` never mentions them (base orientation.md, workspace.md, project.md, workflow.md), and the first context notice says "write a handover note" without the command. At work an agent wrote its "handover" as a task comment and told the human to hand it over by hand. Name `flume agent handover write` in the orientation and in that notice.

## Design

1. base/orientation.md: add one bullet, close to the report's wording: "Before you stop or restart, or when asked to write a handover note, write it with `flume agent handover write` (`flume agent handover --help` says what it holds). Not a task comment or a file: the next launch reads only the handover note."
2. src/daemon/context.ts, the first (lower) context notice: name the command, as the higher notices already do: "Your context is at Nk. It may be time to write a handover note (flume agent handover write) and restart."
3. `flume agent handover write`: after writing, print the note's first line (its heading), so a wrong file is noticed at once. And its `--help` suggests stdin (`--file -`) over a shared temp path.
- Spec scenarios and tests: prime output mentions `flume agent handover write`; the first notice names it; `handover write` prints the note's first line. PATCH bump.

### Assumption (aide, 2026-12-14)

Item 3 is the report's "optional" suggestion; taken because it is small and the report shows the real failure it catches (an agent's note held another agent's text, from a shared temp path). Not taken: checking a note's content against the agent (no reliable way; YAGNI). Drop item 3 if it grows beyond a line of output and a help sentence.

---

## Intent

None. Agent text and a notice's wording; nothing lasting is decided.

---

## Discussion (for reference, not authoritative)

Mailed by the human, 2026-12-14 (via email), subject "bug report on handover prompt and instructions and worktree name", from a work project, found in 0.30.0, daemon 0.30.0 (a100c37f013c). The report is kept in full at `.bridle/inbox/mail/5lpb9a2oqbrrk96540r9h9rg3btmb76ohrekus81/handover-not-in-orientation.md` in the workspace. Verbatim excerpts:

> ```text
> Your context is at 206k. It may be time to write a handover note and restart.
> ```

> The agent didn't know the command existed. It wrote its "handover" as a `flume task comment` on its task (`p3xr`). Then it told the human to run `flume task show p3xr comments` in the next session, so the human had to do the hand-off by hand.

> `flume prime --project todo-api | grep -i handover` prints nothing.

> It passed `--file` with a temp-file path another agent had used for its own note, and its own write to that path had failed silently. The result was a note with the other agent's text.

The same mail's second report (worktree names `<name>+<task-id>` rejected by EnterWorktree) is not filed here: flume's shipped workflow has no such text (git log -S finds none); it comes from the work workspace's own workflow.
