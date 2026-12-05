# Names

Status: a working list. Nothing here is agreed, and we may never use some of these names. Its uses:
fun or descriptive names for flume's parts, a way to organize thoughts, and later a diagram that
explains how flume works through the picture of a real flume.

## The picture

A log flume crossed with an assembly line. Real log flumes carried cut timber down a channel of
water, and the old log drives sorted logs by the mark stamped on each one. The assembly line adds
stations where each piece is worked on.

- **Logs are pieces of work** (tasks). Each one is transformed in some way as it goes down.
- **A log's color or mark is its project.** All work enters the workspace at the top and is
  sorted to its project by what kind of work it is.
- **Chutes are workflows.** Each log takes the chute for its workflow. A chute shared across the
  workspace carries logs of many colors; a project's own chute has its own color, label or
  direction. That shows which workflows are the same across the workspace and which are unique to
  a project.
- **Agents stand along the flume**, with different roles and guides, each working the logs at its
  station.
- **Agents also build and rebuild the flume as it runs.** The flume is configurable: workflows,
  roles and guides are plain files that agents and the human change on the fly. The diagram
  should show people or robots with tools, working on the channel itself, not only on the logs.
- **Review is a stop.** The flow stops, an agent takes a log out and inspects it, and either puts
  it back in the flow or sends it back upstream on a return channel.

## Candidates

| Word | What it is | Could name | Source |
|---|---|---|---|
| flume | a man-made channel that carries water | the whole system (taken) | - |
| log | a cut tree trunk floated down a flume | a task, a piece of work | human |
| log mark | the owner's brand stamped on a log in a log drive | a task's project (its color) | advisor |
| sorting gap | where a log drive split logs by their marks | where work is divided among projects | advisor |
| chute | a steep, narrow channel | a workflow; one chute per workflow | human |
| station | a place on an assembly line where a piece is worked | a workflow step | human |
| tributary | a stream that feeds a bigger one | a pack: installed content that feeds into your flume (fl-j4dn) | aide |
| headwater | where a stream starts | where work comes from: new tasks, the human's asks | aide |
| sluice | a channel with a gate that controls the flow | the workflow | aide |
| gate | opens or closes the flow | a check or gate in a workflow step | aide |
| weir | a low wall that controls the water's level and flow | not yet assigned | aide |
| lock | a chamber that stops boats and raises them to a higher level | review: stop, inspect, send back upstream | advisor |
| fish ladder | steps that let fish climb back upstream past a dam | the return channel for work sent back | advisor |
| log jam | logs stuck and piled up | blocked work | advisor |
| boom | a floating barrier that holds logs on the water | a queue: work waiting to be picked up | advisor |
| log driver | a worker who rode the logs and kept them moving | an agent (also: river pig) | advisor |
| trestle | the frame that holds a flume up off the ground | the config the flume is built on | advisor |

Sluice and chute overlap: pick one for the workflow.

## Ideas not yet placed

- How to draw a review as a cycle: a lock, a side pool beside the flow, or a fish ladder going
  back up. Real water doesn't run uphill, which may be the point: sending work back costs effort.

## Sources

- The aide's note to the human, 2026-12-05: "Names: a flume is a water channel, which gives a good
  vocabulary. A pack could be a tributary, since it feeds into your flume; others are headwater,
  sluice, weir and gate (gates for checks, a sluice for the workflow)."
- The human, 2026-12-05 (via advisor): "I think I kind of want to theme some of our parts of the
  system for descriptive purposes, or just for fun. Actually, we may or may not use all of these
  terms. I would like to eventually have a diagram of the system and kind of steal these
  Flume-related concepts to explain how we expect the system to work."
- The human, 2026-12-05 (via advisor, dictated): "This is kind of just a funny, maybe helpful but
  also maybe pointless, way to help me organize my thoughts as well. One of the things here is
  that this sluice, this flume, is very configurable, right? We would like, in my mind, the diagram
  to include people or robots, or some agent, maybe some representation of agents building and
  rebuilding the flume on the fly, because that's how it works. Anyway, a factory line, an
  assembly-line factory, is maybe more helpful here as well. Maybe we could combine those concepts
  a little bit. What's actually going down the flume? It could be pieces. They are pieces of work.
  Every log or whatever is floating on this thing would be a piece of work that gets transformed
  in some way. Just some off-the-top-of-my-head things: we have a workspace and a project concept,
  so we're dividing up work. All the work that hits this workspace gets divided up to the proper
  project based on what kind of work it is. It's going to choose a workflow, so there will be
  multiple shoots for each workflow. Actually, a project could be a color. The log could have a
  different color or a different label on it to indicate which project it's assigned to. That
  would enable us to show that some workflows are the same across the workspace, and others are
  unique for the project. A project-specific workflow could have a different coloring, a
  different direction, or a different label. The concept of agents having different roles and
  guides would be important, and then agent review: an agent that is some part of the workflow,
  almost, is like a cycle, right? I don't know how we'd represent that. It's kind of weird, but we
  could have a stop: the flow stops, and they take a log out of the flow and inspect it. Then
  there's a channel that goes upstream where they can send the log back upstream."
- The packs research ticket, fl-j4dn, asks for flume-themed names for flume's parts.
