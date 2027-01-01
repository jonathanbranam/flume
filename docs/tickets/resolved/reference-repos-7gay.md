---
id: fl-7gay
title: "Reference repos: read-only clones flume tracks, lists for agents, and keeps up to date"
kind: feature
created: 2026-12-07
created_by: external:advisor/context
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-84w9]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task haze.

## The ask


Let flume track reference repos: clones of other repositories (internal libraries, example
projects) kept in the workspace so agents can search their source with grep on the local file
system, which is cheaper and faster than cloning on demand or searching on GitHub. Agents see
which reference repos exist and can ask the human to add one. Agents never edit them. Each
follows one branch, like a submodule (but not a git submodule), and a flume command fetches the
latest for all of them.

## Design

Not designed yet. To decide:

- Where they are cloned in the workspace, and where flume records them (repo URL, branch).
- The commands: list (agents and the human), add and remove (the human; an agent asks the human),
  and update (fetch and fast-forward each to its branch).
- How agents learn of them: flume prime lists them, and flume grep (fl-27br) can include them.
- How read-only is kept: the guide says so; whether flume also enforces it (e.g. refusing to
  start work in them, or a check for local changes).
- Whether a shared org-level context repo is a reference repo or a project (fl-27br).

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the advisor, verbatim): "Something else that occurs to me is that I also
tend to check out a lot of repos as reference repos, and this is just simply to help the agent look
at other repos as examples or as library repos. I clone a lot of internal library repos so that the
agents have context and can search the source code easily on the file system with `grep`, instead
of cloning it themselves or using GitHub search. The local `grep` search is a lot cheaper and
faster. Those would be something. Those are repos I often have to tell every agent about, and it
would be really great if Flume had a mechanism where the agents could see which of those reference
repos exist and then possibly add new ones. That could be a user command, but they could request
the user to add a new one, and Flume could track those. The important thing here is that these are
for reference. They should never be making edits to these repos. We generally keep them up to date.
Just treat them kind of like submodules. They wouldn't actually be Git submodules, but we treat them
kind of like that, where we're just tracking a specific branch in each of them. I would have a
Flume command to fetch the latest for those."
