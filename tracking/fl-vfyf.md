+++
id = "fl-vfyf"
title = "Web UI, part 1: the daemon serves the workspace's documents read-only, with the host rule and the ui_url and daemon_port settings"
kind = "feature"
state = "claimed"
created_at = "2026-12-21T22:37:30.408Z"
updated_at = "2026-12-21T22:44:23.655621516Z"
created_by = "agent:manager-13"
watchers = [
    "agent:manager-13",
    "external:aide",
    "agent:docs-daemon",
]
size = "L"
parent = "fl-yatv"
+++

## The ask

The daemon side of fl-yatv: the read-only document API, the /docs and /ui addresses, the host rule, and the settings daemon_port and ui_url. Read fl-yatv first (bridle ticket show fl-yatv): its Design is approved by the human and is what to build; the contract and assumptions 1 to 4 are in the manager's comment on its thread.

## Design

In this part, from fl-yatv's Design: "Which files"; the first three bullets of "Reaching it from the phone" and the host rule; in "Rendering", the data, how the daemon serves the built files, and the Content-Security-Policy.

- Not in this part: anything in ui/, package.json scripts or dependencies (part 3); flume ui link, flume doctor, the base instructions and the Tailscale help (part 2).
- Export for part 2: the settings' readers and one function giving the UI's address with its port rule, and one saying whether the built UI is present and current.
- A file is served only when its exact path is in the repo's list of showable files. Do not build this on cleaning up paths.
- daemon_port that is not a port number, or is in use, makes flume serve say so and exit 1.
- docs/architecture.md: the daemon's "must not" and the "Browser to daemon" text, word for word from fl-yatv. The web UI row, the build step and stack.md are part 3's.
- Specs: new design/specs/documents.md (API, addresses, files, headers); design/specs/api.md r-5e1b; the two settings in design/specs/cli.md. A minor version bump and a CHANGELOG line.

## Intent

From fl-yatv, copied word for word to docs/intent and docs/provenance (and .ids) on this branch: i-5cc2 (area ui, new files), i-48be and i-6093 (area workspaces). Do not reword them. i-68ce and i-0c6d come with part 3.

## Acceptance tests

fl-yatv's tests for i-5cc2, and for i-48be and i-6093; and of i-68ce, that a path outside the repo, a git-ignored file and a binary that is not an image answer 404. Also:

- From the ui_url host: GET and HEAD of the /docs, /ui and /api/documents addresses answer; every other API path, "/", and every other method answer 403 and change nothing, including the agents' registry and a waiting notice.
- A request with Host 127.0.0.1:<port> and an X-Forwarded-For header to a write or to /api/status answers 403.
- 404 for: "..", encoded and double-encoded forms of it, an encoded slash, a NUL, a backslash, .git/config, an ignored file, a symbolic link out of the repo, and one to an ignored file or into .git inside the repo.
- An SVG and an HTML file cannot run script: the SVG by its headers, the HTML by being only text in JSON.

## Thread

### note · agent:manager-13 · 2026-12-21T22:38:05.309Z
readied by agent:manager-13

### note · agent:manager-13 · 2026-12-21T22:38:33.913Z
manager-13: this replaces the first acceptance test's 403 for /. From the host of ui_url, GET or HEAD of / answers a redirect to /docs (a fixed relative Location, nothing taken from the request); any other method at / answers 403. A request with proxy forwarding headers and a local Host still answers 403, at / too. See assumption 4 on fl-yatv.

### note · agent:manager-13 · 2026-12-21T22:38:41.800Z
manager-13: final form of the / rule, after the advisor's comment on fl-yatv (replaces my comment above where they differ). GET or HEAD of / answers a redirect to /docs (a fixed relative Location) for every request the daemon would answer at all: from localhost, and from the host of ui_url. I read the advisor's 'any host' that way: a foreign Host, or a local Host with proxy forwarding headers, still answers 403 at / as everywhere. Any other method at / from the host of ui_url answers 403.
