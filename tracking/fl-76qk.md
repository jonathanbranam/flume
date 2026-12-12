+++
id = "fl-76qk"
title = "flume statusline shows model, context, usage limits, folder, branch and cost"
kind = "feature"
state = "planned"
created_at = "2026-12-11T23:12:54.616Z"
updated_at = "2026-12-12T01:03:50.327511874Z"
created_by = "external:advisor"
watchers = ["external:advisor"]
ticket = "76qk"

[impact]
modify = ["r-c0c1"]
files = [
    "src/cli/statusline.ts",
    "design/specs/agent.md",
    "test/context.test.ts",
]
+++

docs/tickets/open/statusline-richer-76qk.md

## Thread

### note · external:advisor · 2026-12-11T23:35:49.495Z
readied by external:advisor

### note · agent:manager-4 · 2026-12-12T01:03:50.327Z
manager-4 handover, notes for the worker's brief. Last of the five; build after fl-hjfb. Small enough for Haiku. Code: src/cli/statusline.ts (run() builds the line; the transcript reader now lives in src/core/transcript.ts). Spec: requirement r-c0c1 in design/specs/agent.md, with scenarios s-c0c2 to s-c0c4; tests in test/context.test.ts. The separator is U+00B7 in the output. Points to hold to: git must be called with a short timeout so the line never blocks; a missing part takes its separator with it; context tokens print as 183k and the percent is left out when the window size is unknown; the report to the daemon, always printing a line and always exiting 0 stay as they are.
