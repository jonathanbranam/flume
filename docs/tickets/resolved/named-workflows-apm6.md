---
id: fl-apm6
title: "Agent documents and named workflows: orientation, workspace, project and role in their own prime tags; several workflows per project, chosen by config"
kind: feature
created: 2026-12-08
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-4k35, fl-h8ty, fl-e9dc, fl-8nn4]
resolved: 2026-12-09T03:28:42Z
---

## The ask

Split what every flume agent is told from the workflow it follows, and let a project have several
named workflows, picked by config. Today one `workflow.md` holds both the "using flume" rules and
the workflow's steps, so a project that replaces its workflow (`# Flume workflow @replace`) also
drops every workspace-wide line (the human's work case: a workspace line "flume is early release,
file bugs" never reached that project's agents). First, smaller step of fl-4k35 (workflow as
config); no configurable steps, gates or graphs here.

## Design

### Prime: one tag per document

Every document is a layered file (base, workspace packs, workspace/, project packs,
projects/P/), overridable by a project like any other. Nothing is private.

```
<flume_prime agent=... project=... role=...>
  identity lines (generated, as today: "You are agent X ... project Y")
  <flume_orientation>   orientation.md    what flume is to an agent: use the CLI, never start
                                          flume serve, tasks only through flume commands
  <workspace>           workspace.md      brief workspace orientation and workspace instructions
  <project>             project.md        project instructions (base text as today)
  <workflow>            the task's workflow, chosen by config (below)
  <role_instructions>   roles/<role>.md   instructions specific to this role
  <guides>              the guide list, as today
</flume_prime>
```

- orientation.md (new, shipped): starts as the "Using flume" section moved out of
  base/workflow.md. The shipped workflows (standard, light, none) drop their copies of it.
- workspace.md (new): base ships it empty or near-empty; the workspace writes it. A project may
  override it (discouraged in the help, but allowed).
- The role text leaves the workflow element for its own role_instructions element.
- A project that replaces its workflow changes only workflow files, so orientation.md and
  workspace.md still reach its agents.

### Named workflows

- A workflow is `workflows/<name>.md` in any layer, with front matter `name` (equal to the file
  name) and `description`. Each name layers like any document.
- The shipped workflows (standard, today's base/workflow.md; light; none) are available by name
  in every workspace, with no copying (`flume workflow install` is no longer needed to use one).

### Which workflow: config, separate from the workflow files

Kept apart from the workflow files so a project can choose a different workflow without
redefining or overlaying one. Layered workspace then project, key by key (a project's key
replaces the workspace's for that key only):

```yaml
workflows:
  default: [standard, light]   # the first is the default; the others may be chosen per task
```

- flume check: every name in the lists is a workflow that exists.
- flume workflow (and --json) prints the configured choice and the available workflows.

### Not in this ticket (next steps, on fl-4k35 / fl-h8ty)

- Kind to workflow lists, same shape (`kinds: {bug: [light, standard], feature: [abc, def]}`,
  first is the kind's default), so a bug and a feature can follow different workflows without
  adding kinds.
- A task naming its own workflow (from its list).
- Where the config lives (flume.yaml project entries or a per-layer config file): the builder's
  choice, recorded on the thread (rule assume-and-record).

## Discussion (for reference, not authoritative)

Origin: the human's 2026-12-08 message on fl-4k35's thread (a work project replaced its whole
workflow; the workspace's "early release, file bugs" line could not reach its agents; "up to 5
workflows for each project").

The human, 2026-12-08 (to advisor, dictated, verbatim):

> I think we've maybe got a couple things conflated that need to be distinguished here. There's the workflow, and then there's workspace- and project-level instructions.
>
> I know we have a Claude.md. I'm trying to push. I realize this as well today, working with Flume: agents know about Claude.md, and we'll put information in there. That's fine, right? That'll get to any agent that doesn't use Flume, so that's actually got some value to it, right? If you start an agent without Flume, there's a dividing line between what goes in Claude.md and what goes in Flume, but for this specific thing, I think there's Flume-level documentation that we want to have.
>
> Specifically, I think we should consider what kind of documents we might want to introduce, which ones we have, and which ones we might want to add. We've got something out there, and I can't remember what it's called exactly, but there's something that's like, "You're in, you're welcome to Flume. You're in Flume. You're an agent, and you do this thing." That's pretty basic and probably should just stay basic.
>
> There could be a workspace-level orientation: "What is this workspace about?" It needs to be brief, but that could be helpful, with some workspace-level instructions. There could be project-level instructions, and I think it's valuable to have that so the project has something to override. Those things would be handed to every agent. This would be every agent, no matter what: big, small, round, square. Everybody that works from Plume in this workspace and project gets these instructions.
>
> Then the next thing is: what's the workflow? This is where we have a solution, but it's going to need to be changed. [...]
>
> The first thing is, with configurable workflows, we have a long-term vision that includes a DAG of states and transitioning tickets through states, guards, required documents, and reviews. We'll get to that, but we're not ready for that yet.
>
> What we want to do for this ticket is not as complicated as configurable workflows. It's just multiple workflows per workspace and per project.
>
> So, we can have multiple workflows for a project, and one of those workflows is going to be tagged with metadata that calls it the default workflow for that project. I think that means workflows currently are a Markdown file, so they would become a Markdown file with YAML front matter. One of the front matter tags would be an indication that this is the default workflow, and then Flume check should verify that each project and each workspace has no more than one default workflow.
>
> In a future enhancement, we will have workflows associated with kinds, right? Ticket kinds. When a ticket is created, there would be potentially a workflow designated for that kind. Again, one of those would be the default workflow for tickets of the particular kind, but there could be multiple workflows for a particular ticket kind.
>
> Okay, great. We discovered a new requirement because this is a little bit different. The requirement here is that, because a workspace might ship workflow ABC as the default for feature tickets, but instead of redefining workflow ABC, Project Q would instead say, "No, workflow DEF is the default for tickets of kind feature." The configuration somehow needs to be overridable without necessarily changing the workflow.

The advisor then explained today's prime (identity lines; one workflow element holding the merged
workflow.md + project.md + role; layers; an H1 replace drops all lower layers) and proposed the
split, a non-overridable workspace.md, and the default in config rather than front matter.

The human, 2026-12-08 (verbatim):

> Well, for one, the role: I'm not sure what's in project.md, but that maybe should be a different tag. Definitely, if you're saying these are in XML tags, the role instructions should be in their own role tag, and it should be called "role instructions" or "instructions specific for this role."
>
> Okay, I'm not sure if Flume orientation should be hard-coded. I think maybe it should still be a file that can be overridden.
>
> Same on the workspace. I feel like it would be perfectly fine if the workspace file can be overridden by a project. That may be something we discourage, but I still think it should be possible. I actually don't like having anything private, basically. I could have a project within my workspace that, just for some reason, I want to manage differently.
>
> Yeah, I agree that the workflow defaults have to be in a config that lives separate from the workflow. It's a little bit unfortunate to separate those two things, but I don't see any other way around it, at least not an easy way or a clean way.
>
> I think multiple workflows per kind is pretty common. I don't like the alternative: I have to have multiple kinds, if that makes sense. I want a different workflow for a bug fix issue versus a feature issue versus, I don't know, some other type of issue, but I don't really want to multiply the number of kinds, really. I don't know. I'm not sure how many kinds we have, so maybe that doesn't make sense. I was just thinking: if that can be a list, then the first one is the default.

And on filing: "I think a new ticket is more appropriate just link them".

Decisions from that: every document overridable, nothing private; orientation is a file; role
instructions get their own tag; default (and later kind) choice lives in config as lists, first
is the default; front-matter default dropped because a project could not change the default
without editing the workflow. Flume has six kinds today (feature, bug, chore, docs, research,
epic).
