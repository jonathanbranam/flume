+++
id = "fl-ha37"
title = "Repo metadata: mark each repo as reference only or worked on, and whether pushing and pulling matters"
kind = "feature"
state = "dropped"
created_at = "2026-12-12T13:31:44.435Z"
updated_at = "2027-01-01T21:15:03.403108600Z"
created_by = "external:aide"
watchers = ["external:aide"]
ticket = "ha37"
+++

docs/tickets/open/repo-metadata-ha37.md

## Thread

### note · external:advisor · 2026-12-12T17:00:49.969Z
human via advisor, 2026-12-12 (verbatim), answering two questions: what the default should be for "pushing and pulling matters", and whether flume should refuse or only warn when a task is started in a reference repo:

"Tasks should be refused for reference repos. On the default idk. At work my default is OFF not because I don't want to push but because every time an agent pushes, it pops a permissions prompt and stops the work the agent is doing until I respond. It is the death of productivity. It an interesting idea that perhaps flume daemon could push on behalf of the agent. That might be acceptable to policy. But not at the agents request it would have to be something from the workflow such as "when a task is done (merged) and this flag is set, flume will push the repo."

Decided: refuse tasks in reference repos. Open: the default, and whether the daemon pushes project repos. Design and intent to be drafted from this; not ready.

### note · external:advisor · 2026-12-31T16:03:56.967Z
Second request for this, from the packs-setup session (flume-dev workspace, flume 0.39.1), 2026-12-31. It says the human asked it to send it and thought they might have asked before; this ticket is that earlier request. What follows is the session's wording, not the human's verbatim words.

Two modes for a project's repo:
- local-first: developed from a single master clone at a time. Agents can treat local main as the truth; nobody else commits to it.
- shared (collaborative): several clones, on several machines or in several workspaces, may commit to main separately, so pulls, merges and coordination are expected and required.

This widens the question here: not only several machines, but also several workspaces on one machine.

What happened: flume-packs is cloned in two workspaces on one machine, flume-dev and kiln-work, both with the same url in flume.yaml. kiln-work added and pushed a pack (2 commits) while flume-dev had an unpushed README commit. The clones diverged unnoticed for days and the README went out of date. The human found it by asking, not from flume.

Its suggestions, not a spec:
- In flume.yaml, per project, e.g. `projects.flume-packs.repo: shared` (or `local`). Default local-first, which is how flume behaves now.
- shared: agents are told (in prime or the land step) to fetch and merge origin/main before starting and before landing, to expect commits they did not make, and to keep their change to the folder they work in; flume status, or the human's commands, warns when a clone is behind or has diverged from origin; optionally the land step says to ask the human to push, or pushes if allowed.
- local-first: nothing changes; flume could warn if origin has commits the master clone lacks.

Still open, for the human: the default, whether the daemon pushes project repos (their note of 2026-12-12 above), and which of these warnings they want. Not ready.

### note · external:aide · 2027-01-01T21:15:03.403Z
dropped: not declined: taken over as flume task haze
