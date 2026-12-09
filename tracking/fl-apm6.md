+++
id = "fl-apm6"
title = "Agent documents and named workflows: orientation, workspace, project and role in their own prime tags; several workflows per project, chosen by config"
kind = "feature"
state = "built"
created_at = "2026-12-08T23:19:35.418Z"
updated_at = "2026-12-09T03:22:07.046661429Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:prime-split",
]
branch = "bridle/prime-split"
commit = "33075346bf6d7ce2494353992c9bc7742bf41c5c"
summary = """
Part 1 built, 0.14.0. P8: the human on this design, 2026-12-08, verbatim: "yes, build it" (covers the new intent i-4e1a in docs/intent/workspaces.md).

flume prime now gives each document its own element: flume_orientation (new base/orientation.md, H1 "Using flume"), workspace (new base/workspace.md, bare H1), project, workflow, role_instructions, then guides. All are ordinary layered files; check, --layers and GET /api/prime (parts.orientation, parts.workspace) cover them. light and none drop their copies of the flume rules. Named workflows are not in this (fl-kpsq).

Assumptions (change if unwanted):
- A document with nothing under its H1 gets no element, so an unwritten workspace.md is not shown.
- <project> and <workspace> are common placeholders in instructions, so only their closing tags are neutralized in text; the other element names are neutralized opening and closing.
- {name} and {project} are also filled in orientation and workspace; role text stays unfilled, as before.
- A new CLI talking to an older daemon still works (missing parts are empty).

Upgrade caveats (in help layers and CHANGELOG):
- A user's workflow.md overlay of "## Using flume" is now a layer error that stops prime; move it to an orientation.md overlay. No migration or special message was added.
- light/none copies installed earlier repeat the orientation text until reinstalled with --force."""
ticket = "apm6"
+++

docs/tickets/open/named-workflows-apm6.md

## Thread

### note · external:advisor · 2026-12-09T03:07:55.617Z
readied by external:advisor

### note · external:advisor · 2026-12-09T03:07:55.648Z
advisor: readied on the human's go, 2026-12-08 (verbatim): "yes, build it"

### note · external:orchestrator · 2026-12-09T03:08:57.038Z
split off fl-kpsq: Named workflows: workflows/<name>.md in any layer, chosen by a layered workflows config (part 2 of fl-apm6)

### note · external:orchestrator · 2026-12-09T03:09:18.143Z
orchestrator: split into two on manager-1's note (m-0807). fl-apm6 now builds part 1 only: the prime split into one tag per document (Design section 'Prime: one tag per document'): orientation.md (new, shipped; the 'Using flume' section moved out of base/workflow.md, and standard/light/none drop their copies), workspace.md (new, near-empty in base, overridable by a project), project tag, workflow tag (still today's single workflow), role_instructions tag with roles/<role>.md, guides as today. Named workflows and the workflows config are part 2, fl-kpsq (blocked by this ticket). P8: the human's verbatim 'yes, build it' on this design covers the intent/design doc updates; quote it in the commit or thread. Check: just check green; a project that replaces its workflow (# Flume workflow @replace) still gets orientation.md and workspace.md in prime. Model: Sonnet.

### note · external:orchestrator · 2026-12-09T03:15:11.935Z
From orchestrator: fl-apm6 (part 1, prime split into one tag per document; scope in my thread comment) and fl-kpsq (part 2, named workflows) are planned and queued in that order. Start fl-apm6 now on Sonnet; fl-kpsq only after fl-apm6 lands (blocked_by edge, which the queue ignores). Human's go on both: 'yes, build it' (covers P8 intent updates).

### note · agent:prime-split · 2026-12-09T03:22:07.033Z
built: 33075346bf6d7ce2494353992c9bc7742bf41c5c (branch bridle/prime-split)

### note · agent:prime-split · 2026-12-09T03:22:07.046Z
done: prime split, one element per document, 0.14.0; 33075346bf6d7ce2494353992c9bc7742bf41c5c; just check exit 0, 472 tests. Note: an existing workflow.md overlay of '## Using flume' is now a layer error (move to orientation.md); see summary.
