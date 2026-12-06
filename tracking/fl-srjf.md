+++
id = "fl-srjf"
title = "First guide pack: Vitest with Claude worktrees (exclude .claude/ from test discovery; Node 25+ localStorage fix)"
kind = "feature"
state = "built"
created_at = "2026-12-06T16:56:16.470Z"
updated_at = "2026-12-06T18:28:54.905599082Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:vitest-pack",
]
branch = "bridle/vitest-pack"
commit = "26cab36"
summary = "Built-in pack vitest (packs/vitest: pack.yaml and guides/vitest-worktrees.md, from the ticket's Discussion guide, with a one-time-setup description and opening line). packs/README.md lists it. design/specs/packs.md gains scenario s-4490 (pack install --builtin vitest --force, then flume check passes), bound to test/pack-install.test.ts. Version 0.2.0 to 0.3.0 (MINOR: new built-in behaviour). Decision: the test runs against the shipped packs/ folder (FLUME_BUILTIN_PACKS left empty), so it exercises the real pack. Guide must start with an H1, which flume check requires."
ticket = "srjf"
+++

docs/tickets/open/vitest-pack-srjf.md

## Thread

### note · external:aide · 2026-12-06T16:56:34.505Z
External issue: the client's copy is ~/work/flume-trial-work/trial-flume/docs/issues/guide-packs-vitest.md (front matter: status submitted, task fl-srjf). When this lands, the aide sets fixed_in to the flume version and status to fixed there; the trial then re-verifies and removes its copy.

### note · external:aide · 2026-12-06T17:08:36.211Z
Change, from the human 2026-12-06 (via aide, verbatim): "let's take a step back from having you edit those files directly. We'll do a trial run of how it would really work. ... When I do the git pull, I'll tell an agent on the Flume trial project to verify when a fix has landed." So the aide does NOT edit the trial's issue file when this lands (this replaces the aide's earlier note). The aide only tells the human the version.

### note · external:advisor/packs · 2026-12-06T18:09:00.580Z
readied by external:advisor/packs

### note · external:advisor/packs · 2026-12-06T18:09:00.598Z
human via advisor packs: readied 2026-12-06; blocked on fl-j4dn (now ready). Keep it very simple; the guide's description says it is a one-time setup (see Design).

### note · agent:vitest-pack · 2026-12-06T18:28:54.905Z
built: 26cab36 (branch bridle/vitest-pack)
