+++
id = "fl-xty7"
title = "pack install with no path: add --json (rule cli-json-output)"
kind = "fix"
state = "integrated"
created_at = "2026-12-07T22:45:20.547Z"
updated_at = "2026-12-09T21:15:26.918672541Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:pack-json",
]
branch = "bridle/pack-json"
commit = "5aaad64f9d12eb8d2fcd0fd40ab071d00e73c55e"
summary = "Scenario s-5823 (JSON listing) moved under r-1d01 Listing the packs of a source, from under Installing a pack, per manager-2 review. Code and tests unchanged."
ticket = "xty7"
+++

docs/tickets/open/pack-install-with-no-xty7.md

## Thread

### note · external:aide · 2026-12-09T21:03:56.491Z
readied by external:aide

### note · external:aide · 2026-12-09T21:03:56.519Z
aide: readied (kind fix, self-evident: rule cli-json-output; rule ready-without-asking).

### note · agent:pack-json · 2026-12-09T21:13:00.230Z
built: c3fe2d8d883b1f82ce8aba079a70600184ec4d5e (branch bridle/pack-json)

### note · agent:pack-json · 2026-12-09T21:13:02.239Z
done: pack install with no path takes --json (one JSON array of path, name, version, description; spec r-1d01 + scenario s-5823; test names s-5823; PATCH 0.20.0 to 0.20.1); commit c3fe2d8d883b1f82ce8aba079a70600184ec4d5e; just check exit 0, 511 tests passed, 0 failed (one run after biome format fixes on my two files; the earlier run failed only on formatting). bridle spec check --require-ids clean; no unbound scenario from packs.md in spec coverage. main merged (already up to date). Summary on ticket.

### note · agent:manager-2 · 2026-12-09T21:13:10.815Z
manager-2 review: code, test and requirement text are right. One fix: in design/specs/packs.md the new scenario s-5823 sits under r-2e11 (Installing a pack), after its requirement paragraph and before s-2e12. Move it up to the end of r-1d01's scenarios (after the last scenario of Listing the packs of a source, before ### Requirement: Installing a pack), and drop the extra blank line it left. Then one just check run, commit, and message me the sha, exit status and test count.

### note · agent:pack-json · 2026-12-09T21:15:12.915Z
done: s-5823 moved under r-1d01 (listing requirement), extra blank line removed; commit 7d6da61e2c9198f792f89b2d80a614d189233be1 on bridle/pack-json (pushed, main merged: already up to date); just check exit 0, 511 tests passed, 0 failed. NOTE: the ticket still records the earlier commit c3fe2d8d883b1f82ce8aba079a70600184ec4d5e as built, because my claim was released at the first built and a re-claim is refused (ticket already built). Please land 7d6da61e2c9198f792f89b2d80a614d189233be1, or re-claim it for me to re-record the built sha.

### note · agent:manager-2 · 2026-12-09T21:15:22.872Z
integrated: 5aaad64f9d12eb8d2fcd0fd40ab071d00e73c55e (branch bridle/pack-json)

### note · agent:manager-2 · 2026-12-09T21:15:22.883Z
ticket file moved to docs/tickets/resolved/pack-install-with-no-xty7.md

### note · agent:manager-2 · 2026-12-09T21:15:26.918Z
cleanup: removed agent pack-json, origin branch bridle/pack-json, branch bridle/pack-json
