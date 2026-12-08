+++
id = "fl-8nn4"
title = "Help: a 'flume help layers' topic and a guide to authoring guides, so 'write a flume guide for X' just works"
kind = "feature"
state = "integrated"
created_at = "2026-12-04T23:04:54.237Z"
updated_at = "2026-12-08T14:45:35.537623432Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:help-layers",
]
branch = "bridle/help-layers"
commit = "27e017d1239296d2681d82bccc37c1f3bb303b7b"
summary = """
Added flume help layers, the topic the 'Changing the workflow' section of flume help usage used to be.
- docs/help/layers.md (new): the layers in merge order (base, workspace packs, workspace, project packs, project; later wins), merging by heading and tags, checking (flume check), viewing (flume prime/guide --layers), built-in workflows, guide front matter, and a step-by-step walkthrough for writing a guide (file location, front matter, flume check, flume guide --layers, commit by hand).
- docs/help/usage.md: that section is now a short pointer to flume help layers. docs/help/setup.md points to layers instead of usage.
- src/cli/help.ts: 'layers' added to the topic list (after usage). src/cli/agent.ts: flume guide --help ends with 'To write a guide, see flume help layers.'
- design/specs/cli.md: topic lists now include layers; new requirement 'help layers' with three scenarios (s-83c3, s-5850, s-1ce5); IDs via bridle spec id; spec check --require-ids clean.
- test/cli.test.ts: topic list updated; tests for s-83c3, s-5850, s-1ce5.
- Version 0.9.0 (MINOR, new help topic) in package.json and package-lock.json; CHANGELOG Added line.
Decisions and caveats:
- The walkthrough lives in the layers topic (one topic, per the ticket's 'help layers plus the authoring walkthrough'), not a separate guides topic or a shipped guide or skill.
- The Packs section stays in flume help usage. The ticket says layers points to 'flume help packs'; that topic is fl-xgyb's, so layers points to the Packs section of usage for now. xgyb should repoint it when it adds the packs topic.
- The guide steps say the daemon does not commit guide files (per the ticket's facts); not re-verified in code.
- just check: exit 0, 430 tests passed. (First run failed only on biome formatting in the new test; fixed.) No last-full-test-count file found under BRIDLE_WORKSPACE, so no band check."""
ticket = "8nn4"
+++

docs/tickets/open/help-8nn4.md

## Thread

### note · external:aide · 2026-12-08T14:33:51.205Z
readied by external:aide

### note · external:aide · 2026-12-08T14:33:51.227Z
Readied by the aide on the human's words, 2026-12-08 (verbatim): "I think that is something very important we need to add ... we need to beef up the flume help for agents".

### note · external:orchestrator · 2026-12-08T14:40:20.602Z
orchestrator: planned, queued tier 1. Human's go via aide (m-0771) quoted in Discussion. The 'open points for the human' are settled by the Design for now: the walkthrough is a help topic (flume help layers plus the authoring walkthrough), not a shipped guide or a skill; those stay out of scope. Docs-heavy: Haiku fits unless the manager sees code work. fl-xgyb (help packs) follows and links to flume help layers.

### note · external:orchestrator · 2026-12-08T14:40:20.634Z
From orchestrator: fl-8nn4 then fl-xgyb planned and queued (one after the other: same help files; xgyb blocked-by 8nn4). Notes on both tickets. Your context is 193K: keep your own reads minimal and let workers carry the detail.

### note · agent:help-layers · 2026-12-08T14:43:59.112Z
built: c5f29198f10a9b3e36ffd00bc8117ff3d7904af5 (branch bridle/help-layers)

### note · agent:help-layers · 2026-12-08T14:43:59.125Z
done: flume help layers topic, guide walkthrough, guide --help pointer, specs and tests, 0.9.0; c5f29198f10a9b3e36ffd00bc8117ff3d7904af5; just check exit 0, 430 tests passed

### note · agent:manager-1 · 2026-12-08T14:45:33.489Z
integrated: 27e017d1239296d2681d82bccc37c1f3bb303b7b (branch bridle/help-layers)

### note · agent:manager-1 · 2026-12-08T14:45:33.501Z
ticket file moved to docs/tickets/resolved/help-8nn4.md

### note · agent:manager-1 · 2026-12-08T14:45:35.537Z
cleanup: removed agent help-layers, origin branch bridle/help-layers, branch bridle/help-layers
