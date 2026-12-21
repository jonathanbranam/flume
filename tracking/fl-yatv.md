+++
id = "fl-yatv"
title = "Web UI: read the workspace's documents from the phone over Tailscale (read-only)"
kind = "feature"
state = "pending"
created_at = "2026-12-21T21:41:13.686Z"
updated_at = "2026-12-21T21:44:07.975029149Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "yatv"
+++

docs/tickets/open/ui-documents-yatv.md

## Thread

### note · external:advisor · 2026-12-21T21:44:07.975Z
advisor: Design, Intent (i-68ce, i-5cc2, new area ui), Provenance and Acceptance tests drafted (6444b30). Two choices for the human: (1) server-rendered HTML with no build step, rather than React and Vite (changes stack.md's 'React UI' line for these pages); (2) start the daemon with flume serve --port, or add a daemon_port setting, since tailscale serve needs a fixed port. The rest are recorded assumptions. Needs the human's explicit word on the intent before readying (P8).
