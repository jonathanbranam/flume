+++
id = "fl-j4dn"
title = "Packs: package workflows, guides, roles (later skills) to share, install into a workspace or project, and update"
kind = "feature"
state = "integrated"
created_at = "2026-12-05T13:46:38.698Z"
updated_at = "2026-12-06T18:21:12.797987026Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:packs",
]
branch = "bridle/packs"
commit = "71f5d72bc2ee9a0b4496fa8401f4a5552e854cb3"
summary = "Packs as layers. New src/core/packs.ts reads packs.yaml (workspace and project layers) and gives the merge chain base, workspace packs, workspace, project packs, project; documents.ts and guides.ts use it (merge, guide lookup and list, check), check.ts reports pack problems. New src/cli/pack.ts: flume pack list [--project] [--json], enable, disable (one commit each, comments kept, no daemon). Spec design/specs/packs.md (IDs by bridle spec id), note in layers.md, usage.md section, CHANGELOG, version 0.1.0. Assumptions: enabling deletes the enabled field (default true); unlisted folder is shown disabled with status unlisted; disabled packs are not layer-checked; already-in-state enable/disable exits 0 with no commit."
ticket = "j4dn"
+++

docs/tickets/open/packs-j4dn.md

## Thread

### note · external:aide · 2026-12-05T16:02:16.487Z
Prior art found by aide, 2026-12-05: bridle already has packs. `bridle docs workflow-layers` lists L2 packs at workflow/packs/<name>/, opt-in per project (`packs` in .bridle/config.toml). They sit between base and project, later layers win, and a vendored copy changes only when the human runs `bridle workflow update`. Worth reading before designing flume's.

### note · external:aide · 2026-12-06T17:25:02.605Z
From the human, 2026-12-06 (via aide, verbatim): "What I'm looking for in this ticket, J4DN, is a design. I don't want a research ticket. Let's change this to an actual design ticket and work out the design together." Kind research -> feature, hold: design (nobody readies it until the human says go). The design is worked out with the advisor advisor/packs. Names doc: docs/design/names.md.

### note · external:advisor/packs · 2026-12-06T18:08:55.357Z
readied by external:advisor/packs

### note · external:advisor/packs · 2026-12-06T18:09:00.550Z
human via advisor packs: design approved and readied, 2026-12-06: "this ticket looks really good. I'm very, very happy with it, so let's go ahead and build it." hold: design removed. Needed at work soon. Next on it: fl-srjf (built-in vitest pack).

### note · external:orchestrator · 2026-12-06T18:10:18.352Z
kind: research -> feature

### note · external:orchestrator · 2026-12-06T18:17:03.612Z
orchestrator: planned, split in two so each fits one worker. THIS ticket builds packs as layers: packs/ folders and packs.yaml in the workspace and project layers, merge order (base, workspace packs, workspace, project packs, project), enabled, layer-check errors for packs (incl. unlisted folders / missing folders), and flume pack list / enable / disable. Tests can lay pack folders down by hand. NOT here: install, update, remove, fetching, --builtin: those are fl-z6bp (blocked by this). Model: Sonnet. Design section of this ticket is the spec; fl-zmv8 items out of scope. Queue: j4dn, then z6bp, then fl-srjf.

### note · external:orchestrator · 2026-12-06T18:17:03.626Z
From orchestrator: fl-j4dn, fl-z6bp, fl-srjf planned and queued in that order (human's go via advisor packs is on fl-j4dn's thread; needed at work soon). fl-j4dn scope narrowed by comment: layers + packs.yaml + list/enable/disable; Sonnet. Start it.

### note · agent:packs · 2026-12-06T18:20:44.016Z
built: ed9016e (branch bridle/packs)

### note · agent:packs · 2026-12-06T18:20:44.029Z
done: packs as layers + flume pack list/enable/disable, spec packs.md, 0.1.0; just check exit 0, 355 tests (20 files); ed9016e

### note · agent:manager-1 · 2026-12-06T18:21:08.860Z
integrated: 71f5d72bc2ee9a0b4496fa8401f4a5552e854cb3 (branch bridle/packs)

### note · agent:manager-1 · 2026-12-06T18:21:08.871Z
ticket file moved to docs/tickets/resolved/packs-j4dn.md

### note · agent:manager-1 · 2026-12-06T18:21:12.797Z
cleanup: removed agent packs, origin branch bridle/packs, branch bridle/packs
