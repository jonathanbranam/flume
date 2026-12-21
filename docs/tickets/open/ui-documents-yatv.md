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
- **Login is separate**: fl-7933, soon after.
- **Markdown rendered properly is the primary thing.** Start from bridle-ui's solution (below).

### Bridle-ui's solution, to start from

Read on GitHub (jonathanbranam/bridle-ui), 2026-12-21:

- **How**: React with `react-markdown` and `remark-gfm` (GFM: tables, task lists, strikethrough), styled with Tailwind, built with Vite. One component (`src/Md.tsx`) renders documents, tickets, tasks and specs.
- **What its document page renders** (design/specs/document.md, r-4ac7): GFM; a leading `---` front matter block as a key/value table, for any file; URLs, `[[wiki links]]` (`target` or `target|label`) and `docs/...` paths as links to the document; a ticket ID as a link when it resolves.
- **What went wrong there, to avoid**: the page cut the text into its own blocks for comment placement before rendering, so tables showed as raw pipes and blockquotes and numbered lists lost their form (bridle-ui tickets hqe4, kqsp). Tailwind's reset also stripped table borders and padding. Their own fix: parse the whole document once, and style every element (tables with borders and a header row, wide tables scrolling sideways in their own box on a phone, quotes, nested lists, code).
- **For flume**: no comments, so the text goes to the renderer untouched. Flume has no build step (docs/design/stack.md), so React and Vite as in bridle-ui would add one; the alternative is the daemon rendering the HTML itself with one Markdown library (the same remark and GFM, or another), plus a small stylesheet. Choosing between them is the design's.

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

The human, 2026-12-21 (verbatim): "it needs to render markdown properly, is the primary thing, and look at bridle's solution for how that has been implemented."
