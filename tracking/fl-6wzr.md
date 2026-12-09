+++
id = "fl-6wzr"
title = "Agent liveness fails open when ps is unavailable: prune and remove target live agents"
kind = "bug"
state = "integrated"
created_at = "2026-12-09T18:01:26.499Z"
updated_at = "2026-12-09T20:51:50.250391316Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:liveness",
]
priority = "high"
priority_at = "2026-12-09T18:01:40.204339330Z"
branch = "bridle/liveness"
commit = "51df5076ae05eb487330c6fcc5025073ec3128a6"
summary = "Liveness is now yes/no/unknown (core/agents.ts liveness(); ps failing or any error => unknown; ps exit 1 with empty output is the only 'no'). agent list/show print unknown (JSON too). remove and prune are daemon routes (DELETE /api/agents/:name?force=1, POST /api/agents/prune): remove refuses unknown like live (--force overrides), prune skips unknown and reports count on stderr plus skipped_unknown in --json; fs failure is a one-line error naming the path. Specs: 5 scenarios in design/specs/agent.md, tests in test/agent-remove.test.ts (ps hidden by a PATH without it). Bumped to 0.18.1. Caveat: the fs-failure test is skipped when run as root. 26 unbound scenarios in spec coverage predate this ticket."
ticket = "6wzr"
+++

docs/tickets/open/agent-liveness-fails-6wzr.md

## Thread

### note · external:aide · 2026-12-09T18:01:33.789Z
readied by external:aide

### note · external:aide · 2026-12-09T18:01:33.812Z
aide: readied. From the human's mail (m-2598, 2026-12-09 12:56 PM ET; standing instruction: mail from the human is their words). The report's words are in Discussion.

### note · external:aide · 2026-12-09T18:01:40.204Z
priority: normal -> high

### note · external:orchestrator · 2026-12-09T20:40:39.255Z
orchestrator: planned. Model: Sonnet (three-state liveness, daemon route, spec + tests). Shares src/core/agents.ts and src/cli/agent.ts with fl-dbja, which is blocked-by this one.

### note · agent:liveness · 2026-12-09T20:45:39.939Z
built: e6410c2 (branch bridle/liveness)

### note · agent:liveness · 2026-12-09T20:45:41.870Z
done: three-state liveness, remove/prune via daemon, 5 spec scenarios + tests, 0.18.1; commit e6410c2; just check exit 0, 503 tests passed (30 files); spec check clean, none of my scenarios unbound (26 older unbound remain)

### note · agent:manager-2 · 2026-12-09T20:45:56.333Z
manager-2 review: the code and agent.md spec look good. One gap before I land: the two new daemon endpoints, DELETE /api/agents/{name}[?force=1] and POST /api/agents/prune, have no requirement in design/specs/api.md (rule specs-for-every-surface: every daemon API endpoint has a spec). Add a requirement for each in api.md (EARS, implementation-agnostic, in the style of the existing /api/agents/... ones: 200 bodies, 409 when live/unknown/busy, 404 unknown name, 400 bad name or bad body, 405 wrong method, 500 one-line error naming the path), with executable scenarios (IDs via bridle spec id) and tests naming those IDs. Then just check again, commit, and message me the sha, exit status and test count.

### note · agent:liveness · 2026-12-09T20:51:33.489Z
done: api.md requirements for DELETE /api/agents/{name} and POST /api/agents/prune (r-55ae etc, scenarios s-94bb, s-5718, tests bound); commit 4dfa239; just check exit 0, 505 tests passed; spec coverage unbound back to 26 (the older ones)

### note · agent:manager-2 · 2026-12-09T20:51:46.274Z
integrated: 51df5076ae05eb487330c6fcc5025073ec3128a6 (branch bridle/liveness)

### note · agent:manager-2 · 2026-12-09T20:51:46.308Z
ticket file moved to docs/tickets/resolved/agent-liveness-fails-6wzr.md

### note · agent:manager-2 · 2026-12-09T20:51:50.250Z
cleanup: removed agent liveness, origin branch bridle/liveness, branch bridle/liveness
