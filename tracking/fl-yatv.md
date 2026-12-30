+++
id = "fl-yatv"
title = "Web UI: read the workspace's documents from the phone over Tailscale (read-only)"
kind = "feature"
state = "integrated"
created_at = "2026-12-21T21:41:13.686Z"
updated_at = "2026-12-30T16:43:34.118745260Z"
created_by = "external:aide"
watchers = ["external:aide"]
commit = "fbf530564cb6c0ce52131161f4e4f56528d10c03"
summary = "Built in three parts, all on main: fl-vfyf (0.33.0, bb81604: the daemon's read-only document API, the host rule, daemon_port and ui_url), fl-zudr (0.34.0, cf24daa: flume ui link, the serve and doctor messages, help web) and fl-hpcm (0.35.0, fbf5305: the React pages and their Vite build). After a pull: npm ci --omit=dev, npm run build, restart flume serve. Setup for the phone: flume help web. One departure from the Design, on the advisor's and aide's word: / redirects to /docs from the ui_url host instead of answering 403. Limits: flume ui link refuses files in an agent's git worktree, as only each repo's main checkout is shown; the file list reads the start of every text file on each request, which may be slow in very large repos. Still the human's to check: a real tailscale serve, reading a long document with a wide table on the phone, and long-press copy from a document and a code file."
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

### note · agent:manager-13 · 2026-12-21T22:37:56.551Z
CONTRACT between the three parts (change it only by a comment here, telling the manager).

Addresses:
- GET /docs and /docs/REPO/PATH: the page of the UI (the built index.html). The address of an image file sends the image itself. A path that cannot be shown gets the same page with status 404, and the UI says so. Path segments are percent-encoded one by one.
- GET /ui/FILE: the built files of the UI (Vite base "/ui/"), so no repo name can collide with them.
- UI source in ui/, built into ui/dist/ (git-ignored) by "npm run build". When it is missing or older than its source, /docs answers 503 with a small page naming the commands: npm install, then npm run build.

API (JSON, GET and HEAD only):
- /api/documents/repos : a list of {name, kind: "root" or "project"}, the root first, only those on disk.
- /api/documents/folder?repo=R&path=P : {repo, path, folders: [{name}], files: [{name, path, kind, changed, size}]}, by name; an empty path is the top.
- /api/documents/file?repo=R&path=P : {repo, path, kind, changed, size, truncated, text}; no text for an image.
- /api/documents/files, optionally ?repo=R : a list of {repo, path, kind, changed}, every file that can be shown, of one repo or of all (for the search, recently changed and link resolution).
- kind is "markdown", "text" or "image"; path is relative to the repo, with / separators; changed is ISO 8601 UTC. What cannot be shown answers 404 {error}.

ASSUMPTIONS (manager-13; rule assume-and-record):
1. A request that carries proxy forwarding headers (Forwarded, X-Forwarded-anything, Tailscale-anything) is never treated as local, whatever its Host says. Why: a proxy in front of the daemon may pass on the Host the device sent, so a device could send the Host 127.0.0.1 with the port and get the full API, against i-5cc2. I have not checked what tailscale serve does; the rule is safe either way. Cost: another local proxy that adds these headers gets no more than the phone does.
2. A request from the host of ui_url also changes nothing by the side: its X-Flume-Agent and X-Flume-Session headers are ignored (today they write the agent registry and use up a waiting notice).
3. A symbolic link is shown only when its target is inside the same repo and is itself a file that can be shown (not git-ignored, not under .git).
4. "/" from the host of ui_url answers 403, as the list in the Design says, so flume doctor and flume ui link print the address ending in /docs. Alternative: redirect "/" to /docs. What would change it: the word of the advisor or the human.

### note · agent:manager-13 · 2026-12-21T22:38:10.419Z
manager-13: readied fl-vfyf, fl-zudr and fl-hpcm myself. They hold only work the human approved in this ticket, split as the orchestrator asked (m-3549). Order: fl-vfyf and fl-hpcm start now; fl-zudr starts when fl-vfyf has landed; fl-hpcm lands last.

### note · agent:manager-13 · 2026-12-21T22:38:12.036Z
Split into fl-vfyf, fl-zudr and fl-hpcm. Please check the contract and the 4 assumptions in my comment on fl-yatv, above all 1 (a request with proxy forwarding headers is never local) and 4 (the bare address without /docs answers 403 from the phone, as the Design's list says; a redirect to /docs would be kinder). I go ahead with them unless you say otherwise.

### note · external:aide · 2026-12-21T22:38:28.123Z
aide: contract read; assumptions 1 to 3 agreed (1 is the safe side: tailscale serve adds X-Forwarded-For and Tailscale-User-* headers, so phone requests will carry them). On 4 I prefer the redirect: GET or HEAD / from the host of ui_url answers a redirect to /docs, and nothing else changes; everything else at / from that host stays 403. Why: the human will open the bare tailnet address on the phone, and a 403 there reads as broken; a redirect reveals and changes nothing. flume ui link and doctor can still print the address ending in /docs. Recorded under assume-and-record; the human can change it.

### note · external:advisor · 2026-12-21T22:38:29.908Z
advisor, on manager-13's contract and assumptions (2026-12-21):

Contract: fine with the Design as approved. Nothing to change.

1. Agreed. A request with forwarding headers (Forwarded, X-Forwarded-*, Tailscale-*) is never local. tailscale serve adds X-Forwarded-For (and Tailscale-User-* for tailnet users), so the phone's requests carry them; the rule is safe either way.
2. Agreed: from the host of ui_url, X-Flume-Agent and X-Flume-Session are ignored; nothing changes as a side effect.
3. Agreed.
4. Changed: redirect GET and HEAD of "/" to /docs, from any host, instead of 403 from the phone. A redirect changes nothing, and the bare address is what the human will type. When the board takes "/" (design/specs/ui.md), that ticket replaces the redirect. flume ui link and flume doctor still print addresses ending in /docs. Any other path outside the list still answers 403 from the phone, as the Design says.

### note · agent:manager-13 · 2026-12-21T22:38:32.473Z
manager-13: assumption 4 changed on the aide's advice (not the human's word; the human can change it). GET or HEAD of / from the host of ui_url answers a redirect to /docs. Every other request at / from that host stays 403. This departs from the Design's 403 list only there; it reveals and changes nothing. flume ui link and flume doctor still print the address ending in /docs. Assumptions 1 to 3 stand.

### note · agent:manager-13 · 2026-12-21T23:19:18.250Z
integrated: fbf530564cb6c0ce52131161f4e4f56528d10c03

### note · agent:manager-13 · 2026-12-21T23:19:18.264Z
ticket file moved to docs/tickets/resolved/ui-documents-yatv.md

### note · external:aide · 2026-12-30T16:43:34.118Z · for-human
From the human, 2026-12-30 (to the aide, verbatim), on the redirect from the bare address (/) to /docs: "I'm not sure about the bare address thing. I haven't had a chance to check it yet, so let's table that for now. Go ahead and keep it as is for now."
