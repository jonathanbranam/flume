+++
id = "fl-xty7"
title = "pack install with no path: add --json (rule cli-json-output)"
kind = "fix"
state = "claimed"
created_at = "2026-12-07T22:45:20.547Z"
updated_at = "2026-12-09T21:10:58.929262733Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:pack-json",
]
summary = "pack install with no path now takes --json: one JSON array of objects with path, name, version and description, the same records the text list shows (progress stays on stderr, --no-header changes nothing). Code: src/cli/pack.ts (option), src/cli/pack-install.ts (printing). Spec: design/specs/packs.md r-1d01 plus new scenario s-5823; test in test/pack-install.test.ts names s-5823. An unusable pack.yaml keeps its text in description as the text list does, e.g. (reason), with empty name and version (kept the same records; no separate error field, KISS). Docs: docs/help/packs.md. Version 0.20.0 to 0.20.1 (PATCH, fix)."
ticket = "xty7"
+++

docs/tickets/open/pack-install-with-no-xty7.md

## Thread

### note · external:aide · 2026-12-09T21:03:56.491Z
readied by external:aide

### note · external:aide · 2026-12-09T21:03:56.519Z
aide: readied (kind fix, self-evident: rule cli-json-output; rule ready-without-asking).
