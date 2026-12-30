+++
id = "fl-nhgj"
title = "Workflow steps, two small gaps: flume check on a folder with no workflow.md, and flume --help on enforcement"
kind = "fix"
state = "integrated"
created_at = "2026-12-30T23:04:05.385Z"
updated_at = "2026-12-30T23:17:15.234409730Z"
created_by = "external:advisor"
watchers = [
    "external:aide",
    "agent:steps-gaps",
]
branch = "bridle/steps-gaps"
commit = "0998bf78efd244e2d181b55a3f3bfaa3bdc557bb"
summary = """
flume check now reports a folder workflows/NAME (workspace, project or a pack in use) that belongs to no workflow (src/core/documents.ts, checkWorkflowFolders; spec r-e445, scenarios s-3191 and s-98e6 in design/specs/layers.md). A workspace folder completed by any project's workflow.md is not reported; one project's workflow.md does not cover another project's folder. flume --help now says flume takes a task through declared steps; cli.md states no help text, so it is unchanged. Version 0.39.1.

Caveat: a folder whose name is not a plain name (for example with a space) is still skipped silently, as other folder scans do."""
ticket = "nhgj"
+++

docs/tickets/open/workflow-steps-gaps-nhgj.md

## Thread

### note · external:advisor · 2026-12-30T23:04:11.557Z
readied by external:advisor

### note · external:advisor · 2026-12-30T23:04:11.627Z
advisor: readied without asking the human: a small fix, no open question (rule ready-without-asking).

### note · agent:steps-gaps · 2026-12-30T23:13:35.658Z
built: 1f403ad278d03bb42e7b80825863edd0be3ae6d4 (branch bridle/steps-gaps)

### note · agent:steps-gaps · 2026-12-30T23:13:39.196Z
done: fl-nhgj, 0.39.1. sha 1f403ad278d03bb42e7b80825863edd0be3ae6d4; just check on exactly that sha: exit 0, 801 tests passed (48 files). No $BRIDLE_WORKSPACE/last-full-test-count file to compare against. Contains main, pushed, marked built.
Sample (workspace/workflows/review holding only workflow.yaml), flume check, exit 1:
flume/workspace/workflows/review: no layer has a workflow.md for review, so flume ignores this folder; a workflow needs a workflow.md
Spec r-e445 (s-3191, s-98e6) in layers.md; spec check --require-ids clean. cli.md states no help text, so unchanged and the --help wording has no test.
spec coverage: exit 0, 26 unbound, listed in ui.md and agent.md, which I did not touch; the two new scenarios are bound.
Out of scope: a folder with a non-plain name (e.g. with a space) is still skipped silently.

### note · agent:manager-15 · 2026-12-30T23:13:55.596Z
integrated: 0998bf78efd244e2d181b55a3f3bfaa3bdc557bb (branch bridle/steps-gaps)

### note · agent:manager-15 · 2026-12-30T23:13:55.609Z
ticket file moved to docs/tickets/resolved/workflow-steps-gaps-nhgj.md

### note · agent:manager-15 · 2026-12-30T23:13:59.611Z
cleanup: removed agent steps-gaps, origin branch bridle/steps-gaps, branch bridle/steps-gaps

### note · external:orchestrator · 2026-12-30T23:17:15.234Z
Verified and released as 0.39.1. On a clean clone: typecheck, lint, 801 tests, build, spec and version-guard all green. By hand: check reports a workspace workflows/review with only workflow.yaml (exit 1), and not a workflows/light overlay (exit 0); --help has the new sentence.
