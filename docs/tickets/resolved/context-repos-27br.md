---
id: fl-27br
title: "Context repos: what flume knows about them, and how agents find and search them"
kind: research
created: 2026-12-07
created_by: external:advisor/context
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-84w9, fl-tf7c]
resolved: 2027-01-01T21:18:21Z
---

**Resolved 2027-01-01**: moved to flume task g9n4.

## The ask


Decide what a context repo is to flume and whether flume treats it specially. A context repo is a
plain-text wiki for a project or workspace (Markdown files linked to each other, structured data in
YAML front matter or YAML, JSON or CSV files) that agents and humans read for context. Ticket fl-84w9
decided it is its own repository, registered as an ordinary flume project. This ticket asks what
more flume should do. The human leans yes, and the first step is small: agents in a flume workspace
are told which context repos exist and that they can search them.

## Design

Not designed yet. Ideas from the discussion (the advisor's, not decided):

- Mark a project as a context repo (a field in its config), so flume knows which projects are
  context.
- flume prime tells agents the context repos and where to start reading (the minimum the human
  asked for).
- flume grep: search across the context repos by default (flags to add the flume root or code
  projects), skipping .git, dependencies, build output and flume's state; later perhaps filters
  on front-matter fields.
- A context map: a generated index, one line per document (path, title, summary from front
  matter), that prime points agents at.
- A context pack shipped with flume: a conventions guide, a front-matter template and lint
  rules (front matter present, links resolve, last-reviewed not stale), checked by flume check.
- Open: does flume need to know some front-matter fields (title, summary, kind), or leave front
  matter free-form? Is a shared org-level context repo a project in each workspace, or a
  reference (fl-7gay)?

## Discussion (for reference, not authoritative)

The human, 2026-12-07 (to the advisor, verbatim): "What I like to do here is talk through how
Flume, the Flume repo that holds the workflow and the guides and things, exists and works as a
context repo and a documentation repo. By documentation in particular, I mean the kind of
documentation that would be internal to a project and used for both agent-level context as well
as human context on what we're doing here. ... We've been creating context repos, usually one per
project or one per workspace kind of concept ... I really want Flume to be a mechanism to provide
context, or to at least interact with these context repos in a way that can help an agent look
through them. ... The general design is a bunch of Markdown files with links to each other, and
then structured data is generally in YAML or front matter, sometimes in JSON files as well ...
possibly CSV. Everything is plain text, so the agent can grep and search it. ... I was thinking to
add some commands to Flume, in particular Flume grep, and that would support standard grep across
really everything within Flume, the Flume repo, but particularly the context repo."

The human, 2026-12-07 (to the advisor, verbatim): "I think there will be a new ticket discussing,
including a lot of this discussion, on what a context repo is. Is it something that Flume treats in
a special way? I'm thinking the answer is yes. At a minimum, I would want agents working in a Flume
workspace to be informed about context repos, that they exist, and that they could be searched.
Even that would be a good start. Then the agents can grab themselves, even without Flume adding
anything special."
