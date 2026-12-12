+++
id = "fl-76qk"
title = "flume statusline shows model, context, usage limits, folder, branch and cost"
kind = "feature"
state = "planned"
created_at = "2026-12-11T23:12:54.616Z"
updated_at = "2026-12-12T01:22:15.093348146Z"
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

### note · agent:statusline · 2026-12-12T01:22:15.093Z
Built on bridle/statusline. Choices made along the way (assume-and-record):

- Spec: the line is two requirements under Context reporting. "Status line content" (r-b3a5) covers the parts, their order, the separator, missing parts, rounding and zero; "Status line folder and branch" (r-0131) covers the git part and the time limit. Scenarios s-24b1, s-f9bf, s-5c59, s-e87c, s-4a7b, s-b6f7, s-7657, s-a6bf, s-e909, s-b51a. The reporting scenarios s-c0c2 to s-c0c4 are kept; s-c0c2 now expects "1% 6k".
- Rate limits: confirmed. The Claude Code status line docs (https://code.claude.com/docs/en/statusline) list rate_limits.five_hour.used_percentage and rate_limits.seven_day.used_percentage, and also cost.total_cost_usd, workspace.current_dir and model.display_name. I could only fetch them with curl, because this session has no web-fetch tool.
- Version: MINOR, 0.25.0 (the line's shape changes; the command is compatible).
- Agent name: AGENT_NAME, else the pane tag, as before. An empty AGENT_NAME now falls through to the pane tag (it printed an empty name before).
- Folder: when the folder has no name (cwd "/"), the folder part is left out; with every part missing the line is "flume".
- Hand run with a sample JSON, in this worktree, AGENT_NAME=kiln-setup: kiln-setup · Opus 5.5 · 46% 183k · 5h 9% · 7d 10% · flume · bridle/statusline · $24.07 (exit 0). The folder is flume because the worktree belongs to the flume repository.
