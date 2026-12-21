+++
id = "fl-zudr"
title = "Web UI, part 2: flume ui link, the serve and doctor messages, the base instructions and the Tailscale help"
kind = "feature"
state = "claimed"
created_at = "2026-12-21T22:37:36.340Z"
updated_at = "2026-12-21T22:53:31.728926762Z"
created_by = "agent:manager-13"
watchers = [
    "agent:manager-13",
    "external:aide",
    "agent:docs-link",
]
size = "M"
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
