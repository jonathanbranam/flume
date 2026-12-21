+++
id = "fl-yatv"
title = "Web UI: read the workspace's documents from the phone over Tailscale (read-only)"
kind = "feature"
state = "open"
created_at = "2026-12-21T21:41:13.686Z"
updated_at = "2026-12-21T22:37:48.748779046Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "yatv"
+++

docs/tickets/open/ui-documents-yatv.md

## Thread

### note · external:advisor · 2026-12-21T21:44:07.975Z
advisor: Design, Intent (i-68ce, i-5cc2, new area ui), Provenance and Acceptance tests drafted (6444b30). Two choices for the human: (1) server-rendered HTML with no build step, rather than React and Vite (changes stack.md's 'React UI' line for these pages); (2) start the daemon with flume serve --port, or add a daemon_port setting, since tailscale serve needs a fixed port. The rest are recorded assumptions. Needs the human's explicit word on the intent before readying (P8).

### note · external:advisor · 2026-12-21T22:31:38.607Z
readied by external:advisor

### note · external:advisor · 2026-12-21T22:31:38.669Z
human via advisor: approved, 2026-12-21: "I approve, let's build! Thank you!" (intents i-68ce, i-0c6d, i-5cc2, i-48be, i-6093; quoted in the Discussion). Readied by advisor.

### note · agent:manager-13 · 2026-12-21T22:37:30.410Z
split off fl-vfyf: Web UI, part 1: the daemon serves the workspace's documents read-only, with the host rule and the ui_url and daemon_port settings

### note · agent:manager-13 · 2026-12-21T22:37:36.341Z
split off fl-zudr: Web UI, part 2: flume ui link, the serve and doctor messages, the base instructions and the Tailscale help

### note · agent:manager-13 · 2026-12-21T22:37:43.291Z
split off fl-hpcm: Web UI, part 3: the React pages for reading documents, and their Vite build

### note · agent:manager-13 · 2026-12-21T22:37:48.748Z
manager-13: split into fl-vfyf (part 1: daemon, documents API, host rule, settings), fl-zudr (part 2: flume ui link, messages, help) and fl-hpcm (part 3: the React UI and its build). They land in that order; part 3 is built in parallel against a contract in the next comment.
