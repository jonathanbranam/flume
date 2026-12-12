+++
id = "fl-jde4"
title = "A task has an owner, and can be lent to a reviewer or the human who returns it"
kind = "feature"
state = "claimed"
created_at = "2026-12-12T03:04:49.682Z"
updated_at = "2026-12-12T03:31:18.213573829Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:task-owner",
]
summary = """A task now has an owner and an assignee. claim, assign, task new --assignee and agent start --task set both and clear asked_for (holdTask in src/core/assignee.ts). New flume task ask <id> <name> --for <what> ["details"] lends it (assignee changes, owner stays, asked_for set; checkAskedFor: one line, 40 chars) and flume task return <id> "<result>" gives it back to the owner; both are one commit each with history lines ask/return (+comment), via POST /api/tasks/{id}/ask and /return (src/daemon/server.ts, askTask/returnTask/planAssign in src/core/update.ts). Agents are refused per plan points 3-6 with nothing changed; the human is never refused. Closing a lent task ends the loan (endLoan in resolveTask). agent start --task checks planAssign before launch and assigns after; agent rm counts owners as busy. task list shows "human, for decision" and an OWNER column only when a task is lent; show adds a waiting-on line; JSON has owner and asked_for. Specs: workflow (r-7af4, r-6400, r-da49, r-54bb, r-c779e), cli, api, agent, task-files; agents' text (standard/light workflows, coordinator and worker roles) and docs/help/tasks.md updated; version 0.27.0. Assumptions: agent start has no --force (an agent caller refused on a held or lent task can run task assign --force first); the pack has no version field so no pack bump; ask does not apply the project rule; the loan end on close writes no history line."""
ticket = "jde4"

[impact]
files = [
    "src/core/**",
    "src/daemon/**",
    "src/cli/**",
    "design/specs/**",
    "base/workflows/**",
    "packs/coordinator/**",
    "docs/help/**",
    "test/**",
    "CHANGELOG.md",
    "package.json",
    "package-lock.json",
]
+++

docs/tickets/open/task-owner-jde4.md

## Thread

### note · external:advisor · 2026-12-12T03:16:58.216Z
readied by external:advisor

### note · agent:manager-5 · 2026-12-12T03:21:48.775Z
Plan (manager-5). The Design stands as approved; these are the details it leaves open, with the choice made. All can be changed later.

Data
1. task.yaml gains owner and asked_for. A task is lent exactly when asked_for is set. Older tasks with an assignee, no owner and no asked_for read as owned by their assignee; no migration.
2. claim, assign, task new --assignee and agent start --task set owner and assignee to the name and clear asked_for. The existing agent field keeps its present meaning; ask and return do not touch it.

Who may do what (agent = the existing actor rule; the human is never refused)
3. ask, by an agent: only the owner of a task that is not lent, or any agent on a task with no owner. Asking the owner is refused; so is an agent asking itself (use claim). On a lent task an agent is refused; the human may re-lend it, and the owner stays. No --force on ask (assign --force exists).
4. return, by an agent: only the current assignee. Not lent: exit 1, nothing changes. The result text is required. With no owner, the assignee is removed.
5. claim or assign on a lent task, by an agent: needs --force, also for the one who has it now, since it would take the task from its owner. The message says who lent it and names flume task return.
6. agent start --task: holder and --force rules as for task assign by the same caller, checked BEFORE launch, so a refusal starts nothing; the assignment is made only after the launch succeeds. If the agent already owns the task, nothing is changed (a loan stays).
7. Closing a lent task ends the loan: the assignee goes back to the owner and asked_for is cleared. Otherwise a resolved task would still read as waiting on someone.
8. flume agent rm counts an agent as busy when it owns an open task, not only when it is the assignee; else there would be nobody to return to.

Output
9. task list: the ASSIGNEE column reads 'human, for decision' when lent, and an OWNER column appears only when a listed task is lent (as BLOCKED-BY does). --json always has owner and asked_for. No --owner filter (YAGNI).
10. ask and return are one git commit each, comment included. History: an ask or return line, then the usual comment line when there is text.
11. asked_for: trimmed, non-empty, one line, at most 40 characters.

Files: src/core/{assignee,update,store,taskfile}.ts, src/daemon/{server,sessions}.ts, src/cli/{task,session}.ts, design/specs/{workflow,cli,api,agent,task-files}.md and .ids, base/workflows/{light,standard}.md, packs/coordinator/, docs/help/{tasks,usage}.md, test/, CHANGELOG.md, package.json, package-lock.json (0.27.0).
Not in this ticket: external events as holders, an owner filter, removing the agent field.
Check: just check; every new scenario bound to a test.
