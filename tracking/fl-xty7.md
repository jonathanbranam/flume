+++
id = "fl-xty7"
title = "pack install with no path: add --json (rule cli-json-output)"
kind = "fix"
state = "built"
created_at = "2026-12-07T22:45:20.547Z"
updated_at = "2026-12-09T21:13:10.815483107Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:pack-json",
]
branch = "bridle/pack-json"
commit = "c3fe2d8d883b1f82ce8aba079a70600184ec4d5e"
summary = "pack install with no path now takes --json: one JSON array of objects with path, name, version and description, the same records the text list shows (progress stays on stderr, --no-header changes nothing). Code: src/cli/pack.ts (option), src/cli/pack-install.ts (printing). Spec: design/specs/packs.md r-1d01 plus new scenario s-5823; test in test/pack-install.test.ts names s-5823. An unusable pack.yaml keeps its text in description as the text list does, e.g. (reason), with empty name and version (kept the same records; no separate error field, KISS). Docs: docs/help/packs.md. Version 0.20.0 to 0.20.1 (PATCH, fix)."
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
