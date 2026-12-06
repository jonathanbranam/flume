+++
id = "fl-j4dn"
title = "Packs: package workflows, guides, roles (later skills) to share, install into a workspace or project, and update"
kind = "research"
state = "pending"
created_at = "2026-12-05T13:46:38.698Z"
updated_at = "2026-12-06T17:25:02.605066205Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "j4dn"
+++

docs/tickets/open/packs-j4dn.md

## Thread

### note · external:aide · 2026-12-05T16:02:16.487Z
Prior art found by aide, 2026-12-05: bridle already has packs. `bridle docs workflow-layers` lists L2 packs at workflow/packs/<name>/, opt-in per project (`packs` in .bridle/config.toml). They sit between base and project, later layers win, and a vendored copy changes only when the human runs `bridle workflow update`. Worth reading before designing flume's.

### note · external:aide · 2026-12-06T17:25:02.605Z
From the human, 2026-12-06 (via aide, verbatim): "What I'm looking for in this ticket, J4DN, is a design. I don't want a research ticket. Let's change this to an actual design ticket and work out the design together." Kind research -> feature, hold: design (nobody readies it until the human says go). The design is worked out with the advisor advisor/packs. Names doc: docs/design/names.md.
