---
id: fl-g4yx
title: "Move flume to its own tasks: flume joins the flume-dev workspace, a stable daemon install, the open tickets moved with their IDs, bridle tickets retired for this repo"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-7kng]
related: [fl-v7pe, fl-jz9b]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: taken over by flume task u5ry.

## The ask

Move flume's own development from bridle tickets to flume tasks. Add flume to the flume-dev workspace, whose tasks repo is flume-yard, run the daemon from a stable install, move the open tickets keeping their IDs, and stop using `bridle ticket` for this repo. The human reads the tasks from the phone in flume's own web UI. This is ticket 3 of the dogfooding minimum (docs/research/dogfooding.md section 5), after fl-b6z4 (landed) and fl-v7pe.

## Design

### Setup

- Flume joins the existing workspace `~/work/flume-dev` as a second project, beside flume-packs. The tasks repo is flume-yard, separate from the flume repo; the two projects share its daemon and workspace text.
- The daemon runs from a stable install: the separate clone `~/work/flume-work/local-flume`, updated with `git pull`, never from the checkout under change. That way a broken branch can't take the tasks down.
- The setup step comes first, because fl-v7pe's text goes into flume-yard.

### The move

- Move only open tickets. Resolved ones stay in `docs/tickets/resolved/` as history.
- Keep the 4-character IDs. `task new` cannot choose an ID, so the move is a one-off script, checked with `flume check`.
- One system per ticket at a time; no mirroring. Drop each moved ticket's bridle row, giving its new flume task as the reason.

### Retiring bridle tickets for this repo

- After the move, flume work is filed and tracked with the flume CLI only.
- Only the tickets are retired: flume's bridle daemon keeps running for the aide, which is how other bridle projects and the human's work email reach flume's development (fl-v7pe).
- Bridle stays for the aide, the orchestrator and mail. Flume's web UI shows the tasks and documents. The aide relays between bridle and flume agents (fl-v7pe).

### Not in this ticket

- Agent management (fl-kwv4) and context reporting (fl-22rj): they build separately.
- Moving resolved tickets, and comments or tickets in the gateway.

## Discussion (for reference, not authoritative)

Filed by the aide, 2026-12-06, from docs/research/dogfooding.md (section 1 setup notes, section 5 item 3).

The human, 2026-12-06 (via aide, verbatim), on whether flume's tasks may live inside the flume repo so the bridle gateway shows them: "Yes agree on 2 as well where flume tickets live."

Open points (a worker may assume and record):

- Bridle threads live on the bridle daemon, not in the ticket files. Should a moved task carry its thread? Suggested: one comment per task linking the bridle thread (`bridle ticket show`), not a full copy.
- Checked: the gateway renders paths outside `docs/`. The human, 2026-12-06 (via aide, verbatim), after opening `design/specs/cli.md` in it: "The CLI design spec file opens fine."

The human, 2026-12-06 (via aide, verbatim), reopening where the flume root lives: "For flumes own workflow, I'm not entirely sure. It does not live inside the flume system itself. It definitely lives in flume's own workflow definition for the flume project, but should that be in the main flume git repo itself? I don't kind necessarily but it might be messy with a lot of commits and merge issues from work trees and branches". Open again: is the flume root `flume/` in the flume repo, or a separate repo? Settled: the text is not a built-in workflow (option b is out).

The human, 2026-12-06 (via aide, verbatim), choosing a separate repo (option B) over a `flume/` folder in the flume repo (A) and a separate branch (C): "My intuition is that flume workflow in a separate repo will be easiest for initial dogfooding work and agree with your points. C would work fine also except for the issue with bridle gateway. I don't want too much change and adding "flume-flume" or "flume-workflow" as a separate git repo feels like the easiest bridge to flume from bridle POV. Also many projects will live in workspaces with other projects so that pattern will be common." On the name: "flume-workflow" feels best so far; "workspace" is kept for the top-level folder holding this repo and the project repos (here ~/work/flume-work). The name is still open.

The human, 2026-12-06 (via aide, verbatim): "I don't want the new repo set up yet anyway so I'll think on the name. This same name should be the pattern for all other projects as well. Eg bridle-root or bridle-hq, datacontracts-hq, raft-hq, Helios-workflow. Selene-hq. I don't think root feels right for other projects. I'm partial to workflow and docs and ops and hq." So: the ticket waits (not readied); the suffix is a pattern for every project, `<project>-<suffix>`; the name is still open.

The human, 2026-12-06 (via aide, verbatim), on the name: "Stil thinking. Won't decide yet but my top picks are: works, mill, yard. Hq and ops and docs all also fine IMO. Docs is catch all but also accurate. This repo will contain the context and guidance for agents. It's a context repo that also has the workflow inside it."

The human, 2026-12-06 (via aide, verbatim): "To be clear - a project can always pick its own name for this repo, we're just establishing the convention". So the name is a default convention, not something flume enforces.

The human, 2026-12-31 (to advisor dog-fooding, verbatim), asked whether flume should join the existing flume-dev workspace or get its own: "yes, absoluately it should join flume-dev and i think it makes total sense for the packs and flume dev to share a workspace." This settles where the flume root is: flume-yard, which already exists there.

Proposed by advisor dog-fooding, 2026-12-31, not agreed yet: after fl-t7ny is released, add the project and write the minimum text; take one real ticket (suggested: fl-yfq8) from proposal to release in flume, with everything else still on bridle; fix what that shows; then move the other open tickets in one go, once bridle's work in progress has landed. To settle for the move: the areas, and what the kinds flume lacks (fix, arch-revision, explore) become.

The human, 2026-12-31 (to advisor dog-fooding, verbatim), approving the order proposed on fl-v7pe (drafts for review, install in flume-yard, a pilot task, then a decision on what moves into flume): "great suggestion, yes, I approve this. We will wait for the final migration until after 7kng lands." So the open tickets move only after fl-7kng has landed.

The human, 2026-12-31 (to advisor dog-fooding, verbatim): "also - I plan to keep some agent on bridle running to facilitate communication between bridle-based projects and flume-dev. I was thinking the aide-flume could keep running and then other bridle projects can communicate through that agent. Also, I can send emails to that agent from my work laptop."

The human, 2026-12-31 (to advisor dog-fooding, verbatim), on the workflow tickets: "what I'd like to see in the new flume repo is an epic for workflows and then we can decide the ordering there". And, on doing it now: "yes i agree with setting up the epic and moving those seven tickets first". So the workflow epic (4k35) and its tickets moved the same day, ahead of the final migration; the other open tickets still wait for fl-7kng.

Open, from advisor dog-fooding: other projects may still file work with `bridle ticket submit --project flume`. Proposed: the aide files each as a flume task and drops the bridle row, naming the task.
