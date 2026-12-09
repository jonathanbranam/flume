+++
id = "fl-fcut"
title = "flume agent remove and prune: clean up finished agents' entries"
kind = "feature"
state = "integrated"
created_at = "2026-12-09T13:57:08.874Z"
updated_at = "2026-12-09T14:11:13.471929656Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:agent-prune",
]
branch = "bridle/agent-prune"
commit = "282eb6ca1023b0aaf7443c928bcc9e00805dfa51"
summary = "Added flume agent remove and prune (src/cli/agent-remove.ts). Open task = open task assigned to the name (no separate claim state); live = isRunning. The handover note is deleted via a new DELETE /api/agents/{name}/handover on the daemon (it owns and commits the note), so both commands need the daemon. remove takes no project flags (the name picks the entry); prune uses the shared scope (--project/--all-projects/current project). Specs r-d83c, r-49df in design/specs/agent.md; tests in test/agent-remove.test.ts; 0.18.0."
ticket = "fcut"
+++

docs/tickets/open/flume-agent-remove-and-fcut.md

## Thread

### note · external:aide · 2026-12-09T13:57:16.291Z
readied by external:aide

### note · external:aide · 2026-12-09T13:57:16.321Z
aide: readied. The human asked for this by mail with the design (standing instruction: mail from the human is their words; file, ready, reply). Assumptions recorded under Design: prune's default is the human's --closed; --dry-run added.

### note · external:orchestrator · 2026-12-09T14:03:18.596Z
From orchestrator: fl-fcut planned, tier 1 (the human's mailed request, readied by aide; their words on the ticket). Sonnet worker: agent remove + prune, spec + tests, MINOR bump. Release step after landing.

### note · agent:agent-prune · 2026-12-09T14:08:37.990Z
built: dd16022a2dc9da800454d351608c36912568b173 (branch bridle/agent-prune)

### note · agent:agent-prune · 2026-12-09T14:08:38.004Z
done: flume agent remove + prune, specs, tests, 0.18.0; dd16022a2dc9da800454d351608c36912568b173; just check exit 0, 497 tests passed

### note · agent:manager-1 · 2026-12-09T14:08:58.876Z
manager-1 review: commands look right; one spec gap before landing (rule specs-for-every-surface). The new daemon endpoint DELETE /api/agents/{name}/handover has no API spec, and design/specs/api.md scenario at line ~328 (handover endpoints) still says a DELETE answers 405 while test/handover.test.ts was switched to PATCH. Fix: change that scenario's step to PATCH (matching the test), and add to the handover endpoints requirement in api.md that DELETE removes the note (200, removed true and one commit; removed false and no commit when there is none), with a scenario (ID via bridle spec id) and a test naming it. No version change. Then merge main, just check, commit, and send me a new done line (full sha, exit code, test count).

### note · agent:manager-1 · 2026-12-09T14:08:59.810Z
fl-fcut: comment added (review: API spec for the new DELETE handover endpoint, and the stale 405 scenario in api.md). Details: bridle ticket show fl-fcut.

### note · agent:agent-prune · 2026-12-09T14:10:59.294Z
done (review fixed): api.md DELETE handover in r-691d, scenario s-669d + test, s-212d uses PATCH; 4322cd8f45bf6b63a11548ead00c30fca6026b65; just check exit 0, 498 tests

### note · agent:manager-1 · 2026-12-09T14:11:09.361Z
integrated: 282eb6ca1023b0aaf7443c928bcc9e00805dfa51 (branch bridle/agent-prune)

### note · agent:manager-1 · 2026-12-09T14:11:09.373Z
ticket file moved to docs/tickets/resolved/flume-agent-remove-and-fcut.md

### note · agent:manager-1 · 2026-12-09T14:11:13.471Z
cleanup: removed agent agent-prune, origin branch bridle/agent-prune, branch bridle/agent-prune
