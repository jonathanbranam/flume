---
id: fl-8nn4
title: "Help: a 'flume help layers' topic and a guide to authoring guides, so 'write a flume guide for X' just works"
kind: feature
created: 2026-12-04
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-08T14:45:33Z
---

## The ask

The human wants to be able to tell an agent "write a flume guide for how to draw a diagram in this Docusaurus repo", with not much more than that, and have the agent work out the rest from flume itself (P5). Keep it as simple as possible: most of the pieces already exist.

## Design

- Move the "Changing the workflow" section of `docs/help/usage.md` into its own help topic, `flume help layers`. It covers the layers in order (flume's base, enabled packs, workspace, project), merging by heading, and the tags, and points to `flume help packs` for packs.
- Add an authoring walkthrough that takes an agent from the ask to a finished guide:
  - where to write the file: `workspace/guides/<name>.md` for every project, or `projects/<project>/guides/<name>.md` for one;
  - the front matter: `name`, `description`, optional `stage`;
  - run `flume check` (layer errors and bad front matter);
  - view the result: `flume guide <name> --layers` and `flume guide <name>`;
  - commit the file yourself, because the daemon doesn't commit instruction files.
- `flume guide --help` (and the help topic list) points to that walkthrough.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "i don't see a \"flume help packs\" or similar; I think that is something very important we need to add. I thought there was \"flume help layers\" as well but I don't see that. we need to beef up the flume help for agents" (Design updated by the aide for 0.5: preview is gone, packs are a layer.)


Facts found by the aide, 2026-12-04:

- These exist: `flume check`, `flume preview guide G [--layers|--json]` and `flume guide NAME`.
- `flume help <topic>` works anywhere, with no daemon or workspace. `flume guide` needs the daemon running.
- Flume ships no built-in guides: `base/` has no `guides/` folder.

Open points for the human:

- Is the walkthrough a help topic (`flume help guides`), or a built-in guide ("a guide to authoring a guide")?
- Should flume's help be shipped as guides in the base layer? The drawback: `flume guide` needs the daemon, and guides live under a flume root, so they wouldn't work before `flume init`. `flume help` works anywhere.
- Is a Claude Code skill also worth having?


The human, 2026-12-04 (via aide, verbatim, dictated):

"Yeah, let's keep thinking about this a little bit. I like the idea of moving it to the help layers' top-level topic. I think it's a big topic that deserves its own command.

Also, I didn't read your message too carefully, but it should include an explanation of how to run the check, flume check, if you're changing an instruction file.

When I was thinking about whether an agent should edit the files directly or whether it should go through the CLI, I was also thinking about something like a flume check or flume preview. I think we do have a view, so I just want to make sure. We may have all the pieces, and let's try to keep it as simple as possible for now.

What I want to achieve is this: when I'm working with my agent, I want to say, "I had this problem recently. We're writing some MDX files within DocuSaurus, or whatever that's called, and they contain some React Flow components. The agent had a hard time figuring out how to author these properly, so I said, 'Write a guide for how to do this.'"

I want to be able to say, "Write a flume guide for how to draw a diagram in this Document Docusaurus repo." I would like the agent, from not much more than that, to be able to figure out how this works. That's the kind of help system I want.

If I say, "Write a flume guide for this," the agent should probably be able to look at help under Guides, Flume Guide, and see a note in Flume Guide help: they should check the usage layers or the help layers. That would explain how to do it.

I think there also needs to be a command to tell them:
- where to write the file
- how to run flume check, if that's the right command to run
- how to view it
- how to view the guide to verify that it was written properly

That should also include, "Don't forget to commit this or this." These changes are up to the agent.

And this may be something we want to build as a skill. It's almost a guide in itself, right? It's a guide to the guides. It's a guide to authoring a guide.

Maybe that's an additional way to look at some of the help systems in Flume: maybe we should be shipping Flume help as guides. That's kind of genius right there, but they wouldn't work until you did Flume in it, I suppose. That's one drawback, but that is kind of an interesting idea."

Earlier the same day, on whether agents should edit instruction files directly or through the CLI: "It's probably okay to let the agents just edit the files for now. I'm just doing some research."
