---
id: fl-v7pe
title: "Flume's own workflow text: the workflow, roles (advisor, manager, worker) and guides (messaging, handover, landing) that flume's development runs on"
kind: docs
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: taken over by flume task u5ry.

## The ask

Write the instructions flume agents need to develop flume with flume instead of bridle: the workflow, three roles (advisor, manager, worker) and three guides (messaging, handover, landing). Draw them from the bridle rules flume still needs. This is ticket 2 of the dogfooding minimum (docs/research/dogfooding.md section 5). It is writing only, no code. Flume ships no roles today, only the `none` and `light` workflows.

## Design

### What gets written

- **Workflow:** flume's own, intent-driven, not `light`. It records intent, provenance, acceptance tests and architecture, building on how flume works under bridle today (rule intent-as-we-build).
- **Roles:**
  - advisor: talks with the human, files tasks, and writes the proposal and the intent with them;
  - worker: generic, does one step of one task; its role file is very short and the step's instructions guide it;
  - dispatcher: mechanical, and the human rarely talks to it. It starts a worker for the next step, keeps to the agent limit, notices stuck agents and cleans up. It makes no plans, design decisions or code reviews.
  Flume's agent management is on, and the dispatcher starts the workers.
- **Guides:**
  - messaging: agents message each other with Claude Code's own messaging (local sessions on one machine), not bridle. Bridle stays only for the human's aide, the orchestrator and mail.
  - handover: when and how to write a note with `flume agent handover write` (fl-b6z4).
  - landing: `just check` green, merge to main, bump the version (fl-xsrg), close the task.
- **Rules carried over from bridle:** only the ones flume's development still needs. Candidates: read-the-principles, ticket-layout, cli-json-output, assume-and-record, ready-without-asking, no-kill-by-name, no-whole-disk-search, no-case-colliding-paths. Rules about bridle's own machinery (queues, the gateway, mail) stay out.
- Each file follows the layer rules (`flume help usage`, "Changing the workflow"). `flume check` and `flume preview` must pass on them.

### The aide as bridge

- The human's aide (`aide-flume`) stays a bridle session after the move too. Other bridle projects reach flume's development through it, and the human can email it from their work laptop.
- It relays both ways. It relays between bridle (the human, other projects, mail) and flume agents over Claude Code messaging. The messaging guide says so: a flume agent reaches the human through the aide's session (`aide-flume` in ListAgents), and the aide carries the answer back.
- The aide uses the flume CLI as agent `aide` (`AGENT_NAME=aide`) to read and file tasks.
- A project note for the aide (`.bridle/roles/aide.md`) describes the bridge.

### Where it lives

- In flume-yard, the tasks repo of the flume-dev workspace, which flume joins (fl-g4yx). Text only flume needs goes in its project layer (`projects/flume/`); text shared with flume-packs goes in the workspace layer.
- The human reads it, and the tasks, in flume's own web UI, on the phone too.

## Discussion (for reference, not authoritative)

Drafted by the aide, 2026-12-05, from the dogfooding research. The human asked to be walked through tickets 1 to 3 in order. They approved ticket 1 (fl-b6z4) and asked: "After that's done, then show me the next ticket in order and link me to it in the UI."

Open points for the human:

- Where the text lives:
  - (a) in flume's own flume root, as workspace-layer files. That needs the flume root that ticket 3 sets up, so 3's setup step would come first.
  - (b) as a built-in workflow shipped in `workflows/flume-dev/`, installed with `flume workflow install`. Today install copies only `workflow.md`, so roles and guides would need it extended. That overlaps with packs (fl-j4dn).
  - The aide recommends (a) for now: no code, and it is how any user would do it.
- Which bridle rules to carry over: the list above is a starting point.
- Whether flume keeps a separate advisor role, or only manager and worker plus the human.

The human, 2026-12-05 (via aide, verbatim), choosing messaging option B (Claude Code's own) over A (bridle messaging) and C (bridle keeps running the agents): "Yeah, I definitely want to do B because otherwise we're relying way too much on bridle."

The human, 2026-12-06 (via aide, verbatim), agreeing that flume's tasks live inside the flume repo so the bridle gateway shows them: "Yes agree on 2 as well where flume tickets live." The bridge (the aide relaying between bridle and flume agents) is what the human asked for on 2026-12-05.

The human, 2026-12-06 (via aide, verbatim), reopening where the flume root lives: "For flumes own workflow, I'm not entirely sure. It does not live inside the flume system itself. It definitely lives in flume's own workflow definition for the flume project, but should that be in the main flume git repo itself? I don't kind necessarily but it might be messy with a lot of commits and merge issues from work trees and branches". Open again: is the flume root `flume/` in the flume repo, or a separate repo? Settled: the text is not a built-in workflow (option b is out).

The human, 2026-12-06 (via aide, verbatim), choosing a separate repo (option B) over a `flume/` folder in the flume repo (A) and a separate branch (C): "My intuition is that flume workflow in a separate repo will be easiest for initial dogfooding work and agree with your points. C would work fine also except for the issue with bridle gateway. I don't want too much change and adding "flume-flume" or "flume-workflow" as a separate git repo feels like the easiest bridge to flume from bridle POV. Also many projects will live in workspaces with other projects so that pattern will be common." On the name: "flume-workflow" feels best so far; "workspace" is kept for the top-level folder holding this repo and the project repos (here ~/work/flume-work). The name is still open.

The human, 2026-12-31 (to advisor dog-fooding, verbatim), asked whether flume should join the existing flume-dev workspace or get its own: "yes, absoluately it should join flume-dev and i think it makes total sense for the packs and flume dev to share a workspace." This settles where the flume root is: flume-yard, which already exists there.

The human, 2026-12-31 (to advisor dog-fooding, verbatim), after the advisor proposed the shipped coordinator and worker roles, no advisor role, and a coordinator that starts workers: "we need to do the work in phases and coordinate carefully with bridle, but yes, I'm ready to begin this transition.

I don't want flume to keep using the light workflow. It should follow an intent-driven workflow or something similar that builds on what we have within brilde flume today, recording intent, provenance, acceptance (evaluations) and architecture.

let's talk more about roles, though. The coordinator is a mechanical role that mostly should do what the orchestrator does for bridle. I would limit interactions with the coordinator role. And IDK if that  name is very good. We should have a generic 'worker' role, yes, that can be used for various things. in particular, I think a 'worker' role would be used for many steps in the flume workflow that should then be guided primarily by the step instructions rather than a role file.

flume dev should definitely  use flume's agent management"

Advisor dog-fooding, 2026-12-31, asked: "Do these three roles match what you have in mind, with the advisor as the one you talk to and "dispatcher" as the name?" The human (verbatim): "yes, i'm on the fence about that intents workflow pack long-term. I think it should be merged into flume itself as a standard pack, but I'm not entirely sure what we should do first." The Design has the roles as agreed.

Proposed by the advisor, not agreed yet:

- Steps: proposal, intent (intent, provenance and acceptance tests; the human approves), design (with architecture changes), plan, code, review (by a fresh worker), land (copies intent, provenance and architecture into docs/).
- Phases: prepare the text in flume-yard; pilot one task, with bridle still doing the final merge and release; start new work in flume; move the remaining tickets and retire bridle here. The human gives the go for each.
- The workflow is written in flume-yard first, for the flume project; once it has proved itself it ships inside flume. Task ybh3 in flume-yard (the intent pack) stays on hold until then.
- A limit of 4 agents across flume-dev; the human has not answered this.

The human, 2026-12-31 (to advisor dog-fooding, verbatim): "also - I plan to keep some agent on bridle running to facilitate communication between bridle-based projects and flume-dev. I was thinking the aide-flume could keep running and then other bridle projects can communicate through that agent. Also, I can send emails to that agent from my work laptop."
