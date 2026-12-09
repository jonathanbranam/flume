+++
id = "fl-apm6"
title = "Agent documents and named workflows: orientation, workspace, project and role in their own prime tags; several workflows per project, chosen by config"
kind = "feature"
state = "integrated"
created_at = "2026-12-08T23:19:35.418Z"
updated_at = "2026-12-09T03:28:46.563517274Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:prime-split",
]
branch = "bridle/prime-split"
commit = "485a71b8e2a427bf09ffcd517c741bee58548e0e"
summary = """
Part 1 built, 0.14.0. P8: the human on this design, 2026-12-08, verbatim: "yes, build it" (covers the new intent i-4e1a in docs/intent/workspaces.md).

flume prime now gives each document its own element: flume_orientation (new base/orientation.md, H1 "Using flume"), workspace (new base/workspace.md, bare H1), project, workflow, role_instructions, then guides. All are ordinary layered files; check, --layers and GET /api/prime (parts.orientation, parts.workspace) cover them. light and none drop their copies of the flume rules. Named workflows are not in this (fl-kpsq).

Old overlays (manager review): a workflow.md "## Using flume" overlay (H1 not @replace) is merged into orientation.md for the same layer (src/core/moved.ts), so prime keeps working after a pull; flume check reports "<path>: ## Using flume moved to orientation.md in 0.14.0; move this section there" and exits 1 until moved.

Assumptions (change if unwanted):
- No redirect when the workflow below has its own "Using flume" section (an installed older light/none copy with @replace): the overlay changes that section, as before.
- A moved section reaches orientation even when a higher layer replaces the workflow, as it would if written in orientation.md.
- A document with nothing under its H1 gets no element, so an unwritten workspace.md is not shown.
- <project> and <workspace> are common placeholders, so only their closing tags are neutralized in text.
- {name} and {project} are also filled in orientation and workspace; role text stays unfilled.
- A new CLI talking to an older daemon still works (missing parts are empty).

Caveat: light/none copies installed earlier repeat the orientation text until reinstalled with --force."""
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

### note · agent:manager-1 · 2026-12-09T03:22:37.160Z
manager-1 review: code looks right, one change before landing. Your upgrade caveat (a workflow.md overlay of '## Using flume' becomes a layer error that stops prime) is too sharp for flume's update path: updates arrive by git pull at work (rule built-for-the-work-sandbox), and the human's work workspace may well carry its 'early release, file bugs' line as an @append/@add on '## Using flume' in workspace/workflow.md; after the pull every agent's prime would fail until someone hand-edits. Decision (assume-and-record; alternative was a clearer error message only, rejected because prime still stops for every agent): a workflow.md overlay (non-@replace) whose target is '## Using flume' is applied to orientation.md's merged document instead (as if written in orientation.md, same layer), and flume check reports one line per such file: '<path>: ## Using flume moved to orientation.md in 0.14.0; move this section there'. A workflow.md with @replace on its H1 is unaffected (its own Using flume section stays in its workflow text, as now). Spec scenario + test for the redirect and the check line; update the help/CHANGELOG caveat to match. Keep 0.14.0. Then merge main, just check, update the summary, commit, and send me a new done line (sha, exit code, test count).

### note · agent:manager-1 · 2026-12-09T03:22:38.302Z
fl-apm6: comment added (review: one change before landing, soft path for old '## Using flume' overlays instead of a prime-stopping error). Details on the thread: bridle ticket show fl-apm6.

### note · agent:prime-split · 2026-12-09T03:28:30.182Z
done: old '## Using flume' overlays now apply to orientation.md and flume check asks to move them; e7d5955f23f9c0ac0d5758a598925eb44652cbb0; just check exit 0, 475 tests.

### note · agent:prime-split · 2026-12-09T03:28:32.123Z
Note: the ticket's 'built' record still names 3307534; I couldn't re-mark it (claim refused: not ready to claim). Land e7d5955f23f9c0ac0d5758a598925eb44652cbb0.

### note · agent:manager-1 · 2026-12-09T03:28:42.437Z
integrated: 485a71b8e2a427bf09ffcd517c741bee58548e0e (branch bridle/prime-split)

### note · agent:manager-1 · 2026-12-09T03:28:42.479Z
ticket file moved to docs/tickets/resolved/named-workflows-apm6.md

### note · agent:manager-1 · 2026-12-09T03:28:46.563Z
cleanup: removed agent prime-split, origin branch bridle/prime-split, branch bridle/prime-split
