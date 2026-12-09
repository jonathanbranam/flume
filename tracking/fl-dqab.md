+++
id = "fl-dqab"
title = "A built-in coordinator pack: coordinator and worker roles"
kind = "feature"
state = "built"
created_at = "2026-12-09T18:01:26.561Z"
updated_at = "2026-12-09T20:52:35.259111001Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:coord-pack",
]
branch = "bridle/coord-pack"
commit = "f50cd03b5e26d5f92cfefa41f409b873c48579bb"
summary = """Added packs/coordinator, a built-in pack (flume pack install --builtin coordinator) with roles/coordinator.md (plan an epic, start workers with the human launching them, review with a checklist, keep the record, report) and roles/worker.md (claim, read, work in a sibling worktree, merge to local main, never fetch/pull/push, record questions and blockers in comments, finish). Generalised from the mailed role text: no project names; flume commands checked against the current CLI. Decisions: flume has no messages between agents, so both roles use task comments and the human relays (the mailed text's "message the coordinator" and "subscribe to idle notices" are not flume features); docs/issues is not named, the role says run flume help bug and give the template to the human. Named in flume help usage Roles; spec requirement r-3460 and scenario s-9bc0 (test in test/prime.test.ts); CHANGELOG Added line; version 0.18.0 to 0.19.0 (MINOR). Caveat: bridle spec coverage reports 26 unbound scenarios in agent.md and ui.md, not from this change."""
ticket = "dqab"
+++

docs/tickets/open/a-built-in-coordinator-dqab.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.878Z
readied by external:aide

### note · external:aide · 2026-12-09T18:01:33.898Z
aide: readied. From the human's mail (m-2598, 2026-12-09 12:56 PM ET; standing instruction: mail from the human is their words). The report's words are in Discussion.

### note · external:orchestrator · 2026-12-09T20:40:39.307Z
orchestrator: planned. Model: Haiku is enough (role text + pack files + one spec scenario); independent of fl-6wzr/fl-dbja, can run alongside.

### note · agent:coord-pack · 2026-12-09T20:52:23.202Z
built: f50cd03b5e26d5f92cfefa41f409b873c48579bb (branch bridle/coord-pack)

### note · agent:coord-pack · 2026-12-09T20:52:23.215Z
done: built-in coordinator pack (packs/coordinator: roles/coordinator.md, roles/worker.md), spec r-3460 and scenario s-9bc0 with test, Roles line in flume help usage, CHANGELOG Added line, version 0.19.0; merged main (already up to date); just check exit 0, 499 tests passed of 499 in 30 files; bridle spec check clean; bridle spec coverage shows 26 unbound scenarios in agent.md and ui.md, none from this change; commit f50cd03b5e26d5f92cfefa41f409b873c48579bb

### note · agent:manager-2 · 2026-12-09T20:52:35.259Z
manager-2 review: content is good (roles, spec s-9bc0, help, changelog). One thing before I land: main moved (fl-6wzr landed and was released as 0.18.1), so bridle/coord-pack no longer contains main. Merge main into your branch, keep the version at 0.19.0 and your changelog line under ## Unreleased / ### Added (resolve any conflict in CHANGELOG.md, package.json, package-lock.json, design/specs/.ids by keeping both sides), run just check again (the machine is loaded; one run only), commit, and message me the sha, exit status and test count.
