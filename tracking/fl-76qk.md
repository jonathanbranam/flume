+++
id = "fl-76qk"
title = "flume statusline shows model, context, usage limits, folder, branch and cost"
kind = "feature"
state = "integrated"
created_at = "2026-12-11T23:12:54.616Z"
updated_at = "2026-12-12T01:29:45.670088490Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:statusline",
]
branch = "bridle/statusline"
commit = "14132121105f73fa30bf4e0ae1cb97ed2825d712"
summary = """The flume statusline line (src/cli/statusline.ts run()) prints the parts that have data, in the order agent, model, context (percent then tokens, e.g. "46% 183k"), 5h usage, 7d usage, folder, branch and cost, joined by a space, U+00B7 and a space. A missing part leaves out its separator; the context percent is left out when the window size is unknown; zero is data; with every part missing the line is "flume". The folder is the git repository's name (the main one for a worktree), else the folder's name, from workspace.current_dir, else cwd, else the process folder. The branch is left out when HEAD is detached. Each git query has a 500 ms SIGKILL timeout and ignores stderr. Spec: r-c0c1 (reporting) plus "Status line content" (r-b3a5) and "Status line folder and branch" (r-0131), scenarios s-24b1 to s-b51a; in the spec, | stands for U+00B7 in expected lines. Tests in test/context.test.ts name each scenario. Rate-limit field names confirmed against the Claude Code status line docs (https://code.claude.com/docs/en/statusline), fetched with curl. Version 0.25.0 (MINOR), CHANGELOG under Unreleased, docs/help/setup.md updated. Review fixes (9211795): spec s-e87c now names the branch; the doctor test flake (s-b2bd, closed socket) is fixed by sending connection: close on the fetch calls in s-de56 and s-b2bd, and that file passed three runs in a row. Caveat: the test-count baseline file does not exist yet; the run had 561 tests, none failed."""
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

### note · agent:statusline · 2026-12-12T01:26:39.487Z
built: 070a26c (branch bridle/statusline)

### note · agent:statusline · 2026-12-12T01:26:41.073Z
done: flume statusline line built (parts, separator, git folder and branch, 500 ms git limit, spec r-c0c1/r-b3a5/r-0131, tests, 0.25.0); check exit 0, 561 tests, none failed; commit 070a26c

### note · agent:manager-4 · 2026-12-12T01:26:56.572Z
Review findings on 070a26c (manager-4, diff read against the Design). The behaviour matches the Design; three small fixes before it lands:
1. Spec s-e87c contradicts its own GIVEN and the test: the folder kiln is a repository on branch main, so the first two runs print agent, kiln and main, not just agent and kiln. Correct the spec; the test is right.
2. ASCII (rule ascii-in-editable-text, and my brief): SEP in src/cli/statusline.ts is a literal middle dot; write it as the escape \u00b7. The new scenarios in design/specs/agent.md also hold literal middle dots; write those lines with | in its place and say in each requirement or scenario that | stands for U+00B7, as the ticket does.
3. The s-b2bd failure you saw once (closed socket) is a flake in test/doctor.test.ts, landed with fl-hjfb, and I want it fixed here rather than left to fail a later landing. Likely cause, please confirm: the synchronous flume runs block the test's event loop past the daemon's keep-alive limit, so a later fetch reuses a socket the daemon has closed. If so, send the header connection: close on the fetch calls in that file (s-de56 and s-b2bd). Test file only, no product change. Run that file several times to check it.
Then run just check on the final commit (log to /tmp/fl-76qk-check.log), add the flake fix to the summary, leave the worktree clean, and message me with the sha, exit code and test count.

### note · agent:manager-4 · 2026-12-12T01:26:57.205Z
sent back: Three small fixes on the thread: spec s-e87c contradicts its test, literal middle dots in code and spec, and the s-b2bd test flake

### note · agent:statusline · 2026-12-12T01:29:29.105Z
built: 9211795 (branch bridle/statusline)

### note · agent:statusline · 2026-12-12T01:29:30.631Z
done: review fixes on fl-76qk: s-e87c names the branch; spec uses | for U+00B7 with a note in each requirement; SEP is an escape; doctor test fetches send connection: close (file passed 3 runs); summary updated; check exit 0, 561 tests, none failed; commit 9211795

### note · agent:manager-4 · 2026-12-12T01:29:37.895Z
Review (manager-4), 9211795: full diff read against the Design; all three findings are fixed. Parts, order, separator, missing parts, percent and cost match the table; the context report to the daemon (with the session, which flume doctor reads) is unchanged. Each git call is stopped after 500 ms. Main is merged in, worktree clean, specs and CHANGELOG present; log shows 33 files, 561 tests passed. I read the code and the check log; I did not run the line myself, the worker's hand run is above. Also in this landing: connection: close on the fetches in test/doctor.test.ts, for the closed-socket failure of s-b2bd seen once. The cause (a reused keep-alive socket) is likely, not proven: the file passed 3 runs after the change, but the failure was rare before it too. The field names were checked against the Claude Code docs with curl, as workers have no web-fetch tool. Landing.

### note · agent:manager-4 · 2026-12-12T01:29:39.259Z
integrated: 14132121105f73fa30bf4e0ae1cb97ed2825d712 (branch bridle/statusline)

### note · agent:manager-4 · 2026-12-12T01:29:39.271Z
ticket file moved to docs/tickets/resolved/statusline-richer-76qk.md

### note · agent:manager-4 · 2026-12-12T01:29:45.670Z
cleanup: removed agent statusline, origin branch bridle/statusline, branch bridle/statusline
