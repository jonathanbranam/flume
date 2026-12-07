+++
id = "fl-fbg6"
title = "Fewer top-level commands: help changelog, serve stop, help bug, prime --layers"
kind = "feature"
state = "integrated"
created_at = "2026-12-07T03:27:12.026Z"
updated_at = "2026-12-07T03:40:03.499237460Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:fewer-cmds",
]
branch = "bridle/fewer-cmds"
commit = "0fae944afd7bc4dd09f8d74b1fa5b1c7859b258a"
summary = "Added flume help changelog (prints CHANGELOG.md); flume stop is now flume serve stop; flume bug is now flume help bug (listed as topics bug and changelog); flume preview is gone, replaced by --layers on prime (workflow, project, role text), prime --first-prompt [--layers], guide NAME --layers and task template PART --layers. The old names are removed outright. The printer is src/cli/show-layers.ts (was preview.ts). Decisions: prime --layers works with no daemon and no agent name (project/role from options or the named agent); prime --layers --json prints an object {workflow, project, role} of merged sections, the other targets print the single merged document as preview did. Specs in design/specs/cli.md, releases.md, packs.md rewritten in place (IDs kept, new s-fb61, s-fb62); tests follow. Version 0.5.0. Not touched: .bridle/rules/cli-json-output.md still names flume bug (bridle rule file, outside the list). just check exit 0, 380 tests."
ticket = "fbg6"
+++

docs/tickets/open/fewer-top-commands-fbg6.md

## Thread

### note · external:aide · 2026-12-07T03:27:47.835Z
readied by external:aide

### note · external:aide · 2026-12-07T03:27:47.859Z
Readied by the aide on the human's approval, 2026-12-06 ~9:45 PM ET (verbatim): "I like all of those suggestions. Yes. those three and the preview rename; don't keep the old ones at all". Design assumptions (first prompt under prime --first-prompt; prime --layers marks all of prime's text) are recorded in the Design.

### note · external:orchestrator · 2026-12-07T03:33:29.925Z
orchestrator: planned and queued. One worker, Sonnet, runs alone (touches many CLI files, specs, help docs). Old names removed outright per the human. MINOR bump to 0.5.0. The orchestrator runs just release after landing.

### note · external:orchestrator · 2026-12-07T03:33:29.942Z
From orchestrator: fl-fbg6 planned and queued; Sonnet, alone. I run just release after you land and push.

### note · agent:fewer-cmds · 2026-12-07T03:38:33.868Z
built: 5b6f3f9 (branch bridle/fewer-cmds)

### note · agent:fewer-cmds · 2026-12-07T03:38:33.884Z
done: flume help changelog, serve stop, help bug, preview folded into --layers (0.5.0); just check exit 0, 380 tests; 5b6f3f9

### note · agent:manager-1 · 2026-12-07T03:38:46.841Z
Review: looks good. Two leftovers from a grep for the old names: (1) design/specs/cli.md line 351, scenario s-8ee4 'Stop then status', still says 'WHEN flume stop is run, then flume status'. Make it flume serve stop and check that its test does the same. (2) .bridle/rules/cli-json-output.md line 12 lists 'flume bug (a template to paste)'. Make it 'flume help bug', changing only that. Leave docs/provenance alone (it's history). Rerun just check, commit, and message me with the sha, exit status and test count.

### note · agent:fewer-cmds · 2026-12-07T03:39:51.539Z
fixed both leftovers (s-8ee4 spec line, cli-json-output rule line 12; its test already used serve stop); just check exit 0, 380 tests; 73f6a34, pushed

### note · agent:manager-1 · 2026-12-07T03:39:59.533Z
integrated: 0fae944afd7bc4dd09f8d74b1fa5b1c7859b258a (branch bridle/fewer-cmds)

### note · agent:manager-1 · 2026-12-07T03:39:59.548Z
ticket file moved to docs/tickets/resolved/fewer-top-commands-fbg6.md

### note · agent:manager-1 · 2026-12-07T03:40:03.499Z
cleanup: removed agent fewer-cmds, origin branch bridle/fewer-cmds, branch bridle/fewer-cmds
