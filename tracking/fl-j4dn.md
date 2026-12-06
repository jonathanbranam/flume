+++
id = "fl-j4dn"
title = "Packs: package workflows, guides, roles (later skills) to share, install into a workspace or project, and update"
kind = "feature"
state = "claimed"
created_at = "2026-12-05T13:46:38.698Z"
updated_at = "2026-12-06T18:17:19.255297306Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:packs",
]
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
