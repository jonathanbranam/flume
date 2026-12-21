---
id: fl-yatv
title: "Web UI: read the workspace's documents from the phone over Tailscale (read-only)"
kind: feature
created: 2026-12-21
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-jz9b]
---

## The ask

Read a workspace's documents from the phone, over Tailscale: the documents in the flume root (the tasks repo) and in each project the workspace hosts. Read-only. Part of flume, served by the daemon. The human wants it prioritized.

## Design

Not designed yet: the advisor works it out with the human. Settled so far:

- **In flume, served by the daemon**, not a separate project. One address per workspace is fine.
- **Both**: the flume root's documents and each project's documents in the workspace.
- **Read-only** from the phone: no comments, no review, no changes to tasks.
- **Over Tailscale**, off by default: the daemon still listens only on this computer, with `tailscale serve` in front, and accepts the tailnet's host name only when the workspace's settings name it (today it refuses any host but localhost).
- **Login is separate**: fl-LOGIN, soon after.

### Assumptions (aide, to confirm in design)

- "The flume repo itself" is read as the flume root (the tasks repo: tasks, workflow, roles, guides, roadmap), not flume's source code; flume's own source docs already open in the bridle gateway.
- Plain pages the daemon renders (rendered Markdown, a file list per repo), made for a phone, with no build step (docs/design/stack.md has the UI in React; this may need the human's word).
- Which files are shown: Markdown first. What else is open.

### Not in this ticket

The board, task and roadmap pages (design/specs/ui.md), agent management in the UI, comments and review, login.

---

## Intent

To be drafted with the advisor before readying (rule intent-as-we-build). Likely a new area, UI. Touches i-c3a7 (projects) and docs/architecture.md ("listen beyond this computer"; the web UI row).

---

## Discussion (for reference, not authoritative)

The human, 2026-12-21 (to the aide, verbatim): "I upgraded flume; One thing I'd like to prioritize is some form of flume UI that I can reach from my phone over tailscale to review documents in the flume repo itself, and also documents in a project hosted by the flume workspace; ideally both would be possible. General idea is similar to bridle-ui gateway. Should this be a separate repo/project or within flume itself?"

The aide recommended building it in flume, served by the daemon (the architecture already plans a daemon-served web UI; one install, no API to keep stable for a second project), read-only, behind `tailscale serve` with an opt-in host, plain server-rendered pages, documents first. Tradeoff named: one address per workspace, where bridle's gateway shows every project on one site.

The human, 2026-12-21 (verbatim): "one address per workspace is fine, the issue with bridle is that i work across many repos that can't be combined. Also, bridle is a multiple-machine solution and flume is not that yet and may never will be.

The comment functionality in bridle is something I almost never use these days. I think it has its place, but it is difficult to use effectively from a mobile device and generally when I am at a computer, it isn't something I really need. Long-term, maybe we'll bring it back in a simplified way.

Read-only for now is completely fine, but, yes, we'll need to add login sometime soon just to keep things relatively secure."

Earlier, docs/research/dogfooding.md (fl-jz9b) listed "Web UI: reading documents" as later, and "UI over Tailscale: opt-in allowed host and the access decision".
