---
id: fl-84w9
title: "The flume root as context repo: harness, context, and where a docs repo fits"
kind: research
created: 2026-12-07
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-g4yx, fl-tf7c]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: closed, not moved: decided by the human on 2026-12-07; what follows from it is flume task g9n4 and flume task haze.

## The ask

Decide what the flume root (the tasks/workflow repo) is for: a harness (workflow, roles, guides, tasks), the agents' context repo, and whether it is also the project's documentation repo, or a docs repo stays a separate project the root tracks. The human isn't sure where the line is.

## Design

Decided by the human, 2026-12-07 (with the advisor): a context repo is distinct from the flume
root (flume HQ / flume Yard; the name is still open). The flume root stays the harness: workflow,
roles, guides, tasks and specs. It does not become the project's documentation or context repo.

- A context repo is its own repository, registered in the workspace as an ordinary flume project.
  At this first level flume treats it like any other project.
- Its own workflow (and later its own packs and project settings) decides how it is worked:
  worktrees and branches or not, and whether and how often it uses tickets. Where flume can't
  yet let a project override such settings, it will later.
- Rules for keeping a context repo (required YAML front matter, a changed date and who changed
  it, human or agent, a last-reviewed date) belong to that repo's workflow or a pack installed in
  it, not to the flume root.
- A workspace may have several context repos, each searched and updated separately, e.g. one per
  model and a shared org-level one registered in several workspaces.
- Whether flume treats context repos specially (telling agents they exist, searching them,
  linting them): ticket fl-27br. Read-only reference repos: ticket fl-7gay.

Why: the work agents' point stands, that a docs repo has its own workflow; making it a flume
project gives it one without bending the root's rules to fit a wiki.

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the aide, verbatim): "I think one of the other things I'm unclear on that
should be captured somewhere is the context repo. This is both a harness and a context repo, and
whether it's also a documentation repo is a little bit up in the air to me. I was working with some
agents on my work project, and I suggested making the docs repository the Flume repo. They were
arguing that the docs repo itself has a workflow, and the Flume repo itself isn't also a Flume
project, so I don't know. I'm not sure how to decide between those two. That's probably correct, but
I feel like when we're talking about a context repo for an agent there's a lot of overlap with a
docs repo"

Related naming thought, same message: "the other possibility here that maybe I'm overlooking is
calling it Flume, right? If I have RAFT as one of my work projects, if I have RAFT work for
Workspace, then I could have RAFT Flume for Flume, or RAFT Yard, or RAFT HQ."

The human, 2026-12-07 (to the advisor, verbatim): "this discussion is starting to make me consider
whether a separate context repo is actually a good idea. If we're using the L and wiki approach, or
even just the approach that we've been working on here (like that I use), that would have a
workflow associated with it. ... A separate context repo would mean that we could have specific
rules that are sent like guides that are specific to maintaining the context repo, like: Always add
this YAML front matter. Always add a change date and who wrote this, whether this is a human or an
agent. Last reviewed. Things like that would live as a workflow for a context repo, but that's not
necessary or appropriate for the Flume HQ repo. ... the concept of having multiple context repos is
pretty interesting. We had multiple context repos that can all be searched and updated separately,
and then they could all be registered as Flume projects."

The human, 2026-12-07 (to the advisor, verbatim): "For the first decision level, we don't have to
treat them specially. Just treat them as any other Flume project, and that would mean they can have
their own workflow. Their workflow can determine if they're using worktrees or branches or not, and
whether they use tickets, how often they use tickets, or maybe they don't use them much at all.
Those are things that, if Flume doesn't do it today, eventually Flume will allow a project to
override settings like that. I think what we're resolving here is that a context repo is distinct
from the Flume HQ, whatever we're calling it, Flume Yard. I think that's the decision for this
ticket."
