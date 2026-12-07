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
---

## The ask

Decide what the flume root (the tasks/workflow repo) is for: a harness (workflow, roles, guides, tasks), the agents' context repo, and whether it is also the project's documentation repo, or a docs repo stays a separate project the root tracks. The human isn't sure where the line is.

## Design

Not designed yet: for discussion with an advisor and the human.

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
