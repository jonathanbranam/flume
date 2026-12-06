---
id: fl-j4dn
title: "Packs (design): package workflows, guides, roles (later skills) to share, install into a workspace or project, and update"
kind: feature
created: 2026-12-05
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-srjf]
hold: design
---

## The ask

A design, worked out with the human and the packs advisor (`advisor/packs`), before building anything. Wanted soon: the human needs it at work almost at once. Define a way to package related flume documents (workflows, guides, roles, agents, and later skills: anything flume can ship or configure) as a shareable unit. People can see what is in one, install it into a workspace or a project, and later update it. The name is "pack" for now; it can be renamed later. Flume-themed names for flume's parts are collected in [docs/design/names.md](../../design/names.md) (for reference). This matters for the human's job.

## Design

Not agreed yet: the design is being worked out with the human. Until then this section lists what the design must settle.

### What the design settles

- what a pack is on disk, and where it comes from (a git repo? a folder?);
- how installing works:
  - show what's in the pack and let the user choose;
  - interactive, or detailed logging when not interactive;
  - confirm anything destructive (overwriting workflows or guides), with a force mode;
- how a later update reaches each workspace or project that installed it (this can come after the first version);
- how packs relate to the existing layers (base, workspace, project);
- whether any of this bends a principle (P1 small, P3 dynamic workflows, P6 plain files).

### Use case (the human's job)

- Several Kubeflow projects that could share one pack on how to use Kubeflow.
- One project built on an internal library on top of Kubeflow, which needs its own guides on top of that.
- Packs of guides especially should be very useful.

## Discussion (for reference, not authoritative)

A seed from the aide, 2026-12-05 (not agreed):

A pack could install as its own layer between base and workspace (or between workspace and project). Then an update replaces the pack's files wholesale, and local changes stay in the workspace or project overlays above it, so they are never overwritten. Installing would mean recording the pack and its source, not copying over the user's files.


The human, 2026-12-05 (via aide, verbatim, dictated):

"There are two things that I'm interested in looking at today:
1. The Flume dogfooding requirements
2. Flume

This is a new requirement, and it needs some effort and some definition before building anything, because I don't actually know how to make it work. The requirement is actually very important for my job, and that is that I want to be able to build and share. We called it a pack, like a workflow pack or a development pack. I'm not sure what to call it here, so let's talk about the name as well.

Names are important, but I want to take a bunch of related documents for Flume and package them up and let people install them. This is a very interesting thing. It could include a pack of, I don't know. Frankly, I also want to come up with some fun names for different parts of Flow that relate to the capabilities that it has, that we might break apart and allow to be modular and independent, and that are related to an actual flume or something like that.

Anyway, back to this main thing. If we call it a pack or something for now, it should be able to contain workflows, guides, agents, and roles, probably skills, honestly. I don't think we have skills yet, but that would be a future thing.

Basically, anything that you can ship or configure with Flume should be able to be put in a pack, and then somebody can install the pack in either their workspace or project. At installation, the installation should be somewhat interactive, or at least give a lot of debugging information if it's not an interactive prompt, but a lot of logging to say what this is doing. We need to be able to see what's in a pack and then let the user choose.

If we install a pack, it could overwrite the workflows. It could overwrite guides. It could have some destructive effects, so we want to confirm that with the user while also offering a force mode, of course.

I should talk about the use case, really. The main thing here is that at work, I have a bunch of Kubeflow projects, and maybe all of those need a pack related to how to use Kubeflow. It gets even more nuanced because I have a project that uses an internal library we've developed at work on top of Kubeflow, so I need guides, mostly associated with that. I also definitely want packs of guides to be incredibly useful.

The other piece that is really important here is having those packs be updatable in the future. We could build it in a simple way to begin with, but I really want the packs themselves to be able to be updated. If I update it in one place and if I update the pack definition, I want to be able to go to each project or workspace that uses it and somehow update the local copy of the pack as well. That's an advanced thing that could come later after we make sure that packs work."

The human, 2026-12-06 (via aide, verbatim, dictated): "Let's talk about packs because this is something we need. We've discovered we need it soon, and I know I need it at work pretty much immediately. We'll just name packs for now. We can rename it later. What I'm looking for in this ticket, J4DN, is a design. I don't want a research ticket. Let's change this to an actual design ticket and work out the design together." And: an advisor named packs works on it with the human; the naming document is linked from this ticket for reference.
