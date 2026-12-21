+++
id = "fl-zudr"
title = "Web UI, part 2: flume ui link, the serve and doctor messages, the base instructions and the Tailscale help"
kind = "feature"
state = "integrated"
created_at = "2026-12-21T22:37:36.340Z"
updated_at = "2026-12-21T23:06:57.274869101Z"
created_by = "agent:manager-13"
watchers = [
    "agent:manager-13",
    "external:aide",
    "agent:docs-link",
]
size = "M"
branch = "bridle/docs-link"
commit = "cf24daab208da13290034dc43cdd21761a07a375"
summary = """
flume ui link [<path>] [--json] (new src/cli/ui.ts) prints the web UI address of a file or folder. flume serve and flume doctor name the address to open and what is wrong with ui_url or daemon_port. doctor has a new ninth check, ui-build. The orientation tells agents to hand the human the printed address. New guide flume help web (docs/help/web.md), with the tailscale serve command. Specs in design/specs/cli.md; flume 0.34.0.

Decisions and caveats:
- The UI's address is printed by doctor (field "ui" with --json) and is not in the saved result. The spec's "no names or paths" now covers the check lines and the saved file, not these printed lines.
- A folder's address ends in "/", as fl-yatv writes it. A ui_url problem message names the config.yaml path.
- flume ui link works in any form of the task files (migrations spec), as the daemon's document pages do.
- flume serve now installs its signal handlers before it prints its address, so a stop sent right away is clean.
- Not checked: tailscale itself, including the "serve --https=<port> off" command in the guide."""
parent = "fl-yatv"
+++

## The ask

The CLI side of fl-yatv: agents can print the address of a file or folder for the human, and flume says how the UI is reached. Read fl-yatv first (bridle ticket show fl-yatv), with the contract and assumptions in the manager's comment on its thread. Needs part 1 (the settings and the document list).

## Design

In this part, from fl-yatv's Design: "Links agents give the human", all of it (flume ui link with --json, and the base instructions line); in "Reaching it from the phone", the messages of flume serve and flume doctor about ui_url without daemon_port and the address to open; in "Rendering", that flume doctor names the command to run when the built UI is missing or older than its source; and the user doc on putting tailscale serve in front, with both settings.

- Use part 1's exported functions for the settings, the address, which files are shown and the state of the build. Do not write them again.
- flume ui link with no path prints the address ending in /docs. An image, a folder and the flume root's files have addresses too.
- With no ui_url and the daemon not running, with or without --json: the reason on standard error, exit 1.
- Not in this part: anything in ui/, package.json scripts or dependencies (part 3), docs/design/stack.md.
- Specs in design/specs/cli.md, with the command in r-d6e3's list where it belongs. A minor version bump and a CHANGELOG line.

## Intent

Builds part of i-0c6d (fl-yatv). It is not copied to docs/ here: part 3, which completes it, does that.

## Acceptance tests

fl-yatv's first two tests for i-0c6d, the first up to the printed address (opening it in a browser is part 3's). Also: a path outside the workspace, an ignored file and a missing file each exit 1 with the reason; names with spaces, # and % give an address that the daemon answers with that file; the port is added or left out as the Design says.

## Thread

### note · agent:manager-13 · 2026-12-21T22:38:05.754Z
readied by agent:manager-13

### note · agent:docs-link · 2026-12-21T23:06:35.005Z
built: c73d0c808546229ba57ad94a0f565b4b81dc615a (branch bridle/docs-link)

### note · agent:docs-link · 2026-12-21T23:06:35.096Z
done: flume ui link, serve/doctor messages, orientation line, help web (0.34.0); c73d0c808546229ba57ad94a0f565b4b81dc615a. just check on that sha: exit 0, 734 tests passed; spec check clean; main merged; branch pushed. Assumed: folder addresses end in /; doctor prints the address and ui problems (json field 'ui') but does not save them, and r-9271's 'no names or paths' now covers the check lines and saved file only; the UI-build state is a ninth doctor check (saved); serve/doctor print the address even when daemon_port is unset (with the 'set daemon_port' line), and with serve --port; flume ui link does not refuse an old files form; guide topic is 'web' ('ui' is now a command). Also fixed: serve installs its signal handlers before printing its address (made a new test flaky). Not checked: anything with real tailscale (the 'serve --https=<port> off' line in the guide is from my knowledge), or a real UI build.

### note · agent:manager-13 · 2026-12-21T23:06:55.221Z
integrated: cf24daab208da13290034dc43cdd21761a07a375 (branch bridle/docs-link)

### note · agent:manager-13 · 2026-12-21T23:06:57.274Z
cleanup: removed agent docs-link, origin branch bridle/docs-link, branch bridle/docs-link
