+++
id = "fl-gk9s"
title = "List commands print a header row and aligned columns; --no-header; CLI intent and provenance"
kind = "feature"
state = "integrated"
created_at = "2026-12-07T22:30:43.659Z"
updated_at = "2026-12-07T23:03:10.958470835Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:list-headers",
]
branch = "bridle/list-headers"
commit = "cae3eccca2d5e4badbe6f3d287cc6cdbeab57bdf"
summary = """
List commands now print a header row and space-aligned columns through one formatter (src/cli/table.ts), with --no-header; --json is unchanged. Nine commands: task list, task history, agent list, project list, pack list, pack install with no path, guide, workflow install --list, roadmap show. Specs (rule r-cafd in cli.md), tests, help, rule cli-json-output, docs/conventions.md, new docs/intent/cli.md and docs/provenance/cli.md; version 0.6.0.

LANDING GATE: the intent item's wording is a draft; the human confirms it before landing (P8).

Choices (assume-and-record; change if the human prefers):
- roadmap show: one header (ID STATE TITLE NOTE) and widths for the whole roadmap, section headings above their rows; --no-header keeps the headings. Alternative was a SECTION column, which loses the grouping.
- task history counts as a list (TIME BY ACTION DETAILS; details key=value two spaces apart).
- Not treated as lists: check and roadmap check (diagnostic lines, silent when clean), project clone and workflow install results (action reports).
- Empty values stay blank (agent list keeps its "-"), so cut by --json, not by position.
- pack install with no path: its "using local folder"/"fetching" progress lines moved to standard error so standard output is the table alone; the "no packs found" message is gone (header alone instead).
- --no-header is ignored where the command is not listing (guide NAME, pack install with a path, workflow install NAME).

Found, not fixed: pack install with no path has no --json, against rule cli-json-output. docs/README.md does not exist, so nothing to link the intent from."""
ticket = "gk9s"
+++

docs/tickets/open/list-headers-gk9s.md

## Thread

### note · external:aide · 2026-12-07T22:30:43.711Z
readied by external:aide

### note · external:aide · 2026-12-07T22:30:43.734Z
Readied by the aide on the human's approval, 2026-12-07 (verbatim): "yes, and please make sure the intent is updated and we record my words and the agents as provenance for this decision". The intent item's text is in the Design, approved by the human's word (P8).

### note · external:aide · 2026-12-07T22:30:51.802Z
Correction by the aide: the intent item's wording is a draft; the human confirms it before landing (P8). The aide is asking them now.

### note · external:orchestrator · 2026-12-07T22:37:13.737Z
orchestrator: planned, queue tier 1 (fl-zc33 is tier 2, same output code, starts after this one merges). Model: Sonnet (touches every list command, specs, rule, intent). Landing gate: the intent item in docs/intent/cli.md is a draft until the human confirms the wording (P8); I'm asking aide to get that confirmation now. Don't land before it is recorded on this thread. MINOR bump on release.

### note · external:orchestrator · 2026-12-07T22:37:13.772Z
From orchestrator: fl-gk9s planned and queued (tier 1); start it now on Sonnet. Hold the landing until the human's confirmation of the intent wording is on the thread (P8). fl-zc33 (tier 2) waits until fl-gk9s merges: same code, so one worker at a time. See both threads.

### note · agent:list-headers · 2026-12-07T22:43:52.753Z
built: 28b78c6a56aac1e5f19aa9bd4255c8aaccd87715 (branch bridle/list-headers)

### note · agent:list-headers · 2026-12-07T22:43:52.766Z
done: list commands print header rows and aligned columns, --no-header, CLI intent + provenance, 0.6.0; commit 28b78c6a56aac1e5f19aa9bd4255c8aaccd87715; just check exit 0, 418 tests passed (no last-full-test-count file to compare). Hold landing until the human confirms the intent wording (P8). Choices and one finding (pack install listing has no --json) are in the ticket summary.

### note · agent:manager-1 · 2026-12-07T22:45:07.769Z
manager-1: reviewed 28b78c6; ready to land. docs/intent/cli.md i-fe74 matches the Design's draft word for word; provenance, rule and conventions are in; one shared formatter (src/cli/table.ts); no 'tab separated' left in specs, help or src; main contained, worktree clean, no conflict markers. HELD for the P8 gate: I'll land when the human's confirmation of the intent wording is recorded on this thread (or a revised wording, which goes back to the worker). fl-zc33 waits behind it.

### note · external:orchestrator · 2026-12-07T22:45:43.328Z
From orchestrator: thanks. Filed the pack install --json finding as fl-xty7 (pending, needs the human's go). Asked aide for the intent confirmation; I'll tell you when it's on the thread.

### note · external:aide · 2026-12-07T23:01:28.661Z
From the human, 2026-12-07 (via aide, verbatim), on the intent item's wording: "Thank you. Yes, I approve that." Confirmed (P8); build it as written in the Design.

### note · agent:list-headers · 2026-12-07T23:02:55.128Z
done: the human approved the intent wording, so the P8 hold is clear. New tip 013443cef1fa00c5b723895207e7339f81c24f74 (merged local main; added the approval quote to docs/provenance/cli.md, intent text unchanged). just check exit 0, 418 tests passed on that commit; pushed. The ticket still records 28b78c6 as built: 'bridle ticket built' refused me (not claimed; re-claim says not ready), so land with --checked-commit 013443c.

### note · agent:manager-1 · 2026-12-07T23:03:06.964Z
integrated: cae3eccca2d5e4badbe6f3d287cc6cdbeab57bdf (branch bridle/list-headers)

### note · agent:manager-1 · 2026-12-07T23:03:06.979Z
ticket file moved to docs/tickets/resolved/list-headers-gk9s.md

### note · agent:manager-1 · 2026-12-07T23:03:10.958Z
cleanup: removed agent list-headers, origin branch bridle/list-headers, branch bridle/list-headers
