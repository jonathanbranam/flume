---
id: fl-hevg
title: "Intent: packs (docs/intent/packs.md and its provenance)"
kind: docs
created: 2026-12-06
created_by: external:advisor/packs
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-j4dn, fl-srst, fl-e9dc]
resolved: 2026-12-06T19:19:38Z
---

## The ask

Write the packs intent, docs/intent/packs.md, with docs/provenance/packs.md: the decisions behind packs, each with its why, in the form fl-srst defines (durable i- IDs, plain words, no CLI syntax or file formats). Drafted below from the packs design talk of 2026-12-06 (fl-j4dn); approved by the human as is, 2026-12-06. Write the files word for word from the drafts. With it: the IDs added to docs/intent/.ids.

## Design

### Draft: docs/intent/packs.md

---

# Intent: packs

"Layer" and "layered" are defined in the layers intent (docs/intent/layers.md, fl-e9dc).

A pack is a shareable bundle of the documents flume uses to instruct agents (workflows, guides, roles, templates, and later skills), which people can publish, install into a workspace or a project, turn on and off, and update. Packs let several projects share the same know-how (e.g. how to use Kubeflow) and let one project add its own on top.

## i-f3bc A pack is a layer

An installed pack is its own layer, merged by the same rules as the other layers. Installing, updating or removing a pack never writes over the user's own workspace or project files.

Why: the user's own changes sit in the layers above the packs, so a pack can be replaced wholesale and nothing the user wrote is lost or needs merging by hand.

## i-10cf Packs go into the workspace or a project

A pack is installed for the whole workspace or for one project.

Why: shared know-how (e.g. Kubeflow, used by several projects) belongs to the workspace; know-how for one project (e.g. its internal library) belongs to that project alone.

## i-20c6 The order of packs is explicit, and later wins

Within a layer, the packs are in an order the user sets and can see, and a later pack overrides an earlier one. The packs of the workspace come after the base and before the workspace's own files; the packs of a project come after the workspace's own files and before the project's own files.

Why: the layers already have a strict order (base, workspace, project); packs that overlap need the same, or which one wins would be an accident.

## i-6fda A pack is plain files

A pack is a folder of plain files laid out like a layer, with no build step. It is the same files wherever it comes from: a folder, a git repository, or later an archive.

Why: anyone can read, write and review a pack without flume (P6), and one layout serves every way of shipping it.

## i-def8 A source holds many packs

One source (a git repository or a folder) can hold many packs, each separate.

Why: packs on one subject are kept and versioned together, e.g. a Kubernetes repository with Knative, Kubernetes, Kubeflow and KServe packs, or a coding-standards repository with Spark, Python and TypeScript packs.

## i-06c3 Pack authors arrange their source freely

Inside a source, packs may be nested in folders at any depth, as the source's authors choose. A pack is found and named by its path in the source; flume imposes no layout of its own on a source.

Why: people organize their own repositories in their own way, and flume should not force a flat or fixed structure on them.

## i-9d2c Packs come from anywhere

A pack can be installed from any git repository or folder the human can reach. Flume ships some packs of its own, and depends on no particular repository of packs.

Why: packs are published publicly (an open repository taking contributions) and inside an enterprise (an internal-only one), and both must work the same way.

## i-50af An installed pack is a committed copy

Installing a pack copies it into the tasks repository and commits it, recording where it came from and exactly which version: for a git source, the commit, the branch or tag it was installed from, and the pack's own version number when it has one. A pack can be installed from any branch or tag, so a tagged version can be installed by its tag.

Why: the agents' instructions are then plain files in git that work with no fetching (P6), and the record of source and version is what makes an update possible.

## i-e171 A pack can be installed but off

A pack can be on disk and not in effect. The user can turn it off and on again without deleting it.

Why: the user can fetch a pack, explore it and set it aside while experimenting, without losing it.

## i-b0ad What is installed, and what is off, is always visible

Flume shows every installed pack, in order, with whether each is on or off, where it came from and its version, and points out a pack it cannot account for.

Why: a pack installed and forgotten while turned off would otherwise silently do nothing and confuse the user.

## i-b4be The packs of a layer are recorded in one visible file

Which packs a layer has, their order, whether each is on, and where each came from are kept together in one plain file the human can read and edit, beside the packs themselves. Flume never edits a pack's own files.

Why: everything about a layer's packs is in one place the human can see (P2, P6), and a pack's own files stay exactly as its authors wrote them.

## i-1935 The human fetches packs

Installing and updating packs are run by the human from the command line; agents need not fetch anything.

Why: the human can reach sources an agent's sandbox may not (P4), and what enters the agents' instructions is the human's decision (P2).

## i-6b98 Installing shows what it will do and asks first

Before installing, flume shows what is in the pack and what it would change, and asks before anything destructive, such as replacing an installed pack or the whole workflow, unless told to go ahead. It reports each step as it works, so a run with no one to answer leaves a full record.

Why: a pack changes what every agent is told; the human must see and agree to that (P2), and still be able to script it.

## i-ecb8 Updating overwrites the whole pack

A pack can be updated from where it came from. An update completely overwrites the installed pack's folder with the new version: any edits made inside that folder are lost, and git history is their only backup. Flume does not look for such edits. The user's own changes belong in the workspace and project files above the packs, which an update never touches.

Why: a pack improved in one place must reach every workspace and project that uses it, simply and predictably; changes kept in the layers above survive every update, and git already keeps whatever was overwritten.

---

### Draft: docs/provenance/packs.md

---

# Provenance: packs

Where each intent item in [packs](../intent/packs.md) came from. For reference only. All from the packs design talk, fl-j4dn; the human's words verbatim (dictated).

## i-f3bc A pack is a layer

- 2026-12-06 (fl-j4dn), to advisor's proposal that a pack be its own layer rather than files copied into the workspace: "Okay, on the first design point, completely agree."
- 2026-12-05 (fl-j4dn), the concern it answers: "If we install a pack, it could overwrite the workflows. It could overwrite guides. It could have some destructive effects".

## i-10cf Packs go into the workspace or a project

- 2026-12-05 (fl-j4dn): "somebody can install the pack in either their workspace or project."
- 2026-12-05 (fl-j4dn): "at work, I have a bunch of Kubeflow projects, and maybe all of those need a pack related to how to use Kubeflow. It gets even more nuanced because I have a project that uses an internal library we've developed at work on top of Kubeflow, so I need guides, mostly associated with that."

## i-20c6 The order of packs is explicit, and later wins

- 2026-12-06 (fl-j4dn): "We also need a way to resolve the ordering of packs. I think that's a must-have for the first version. We have a strict ordering for base workspace and projects. We need the same thing for packs."
- 2026-12-06 (fl-j4dn), choosing a list in one file over number prefixes on folder names: "Let's go ahead and go with B." And: "Yeah, I was considering C as well. It's very clear what's happening, but I also think it's a little bit annoying, frankly, to rename the folders."

## i-6fda A pack is plain files

- 2026-12-06 (fl-j4dn): "packs should all be organized as flat files in that folder structure. This would also make it easy in the future to ship packs as tar.gz files or zip files or something, because it would just contain exactly the same thing as the GitHub repo does."

## i-def8 A source holds many packs

- 2026-12-06 (fl-j4dn): "a GitHub repo would contain many packs, not just one pack. I would have an enterprise, like a Kubernetes repo or something, and it would contain things about Knative, Kubernetes, Kubeflow, and KServe. Those would all be separate packs, and then I would have some sort of coding standards pack repo, and it would have Spark, Python, and TypeScript coding standards packs in it."

## i-06c3 Pack authors arrange their source freely

- 2026-12-06 (fl-j4dn): "The path is really important to me because, inside of that repo, inside of the source, I want people to be free to nest packs arbitrarily according to their own decisions. I want that captured as an explicit intent."

## i-9d2c Packs come from anywhere

- 2026-12-06 (fl-j4dn): "installing a pack would be able to take a Git URL or local file system path". And: "Flume can ship with as many as we want."
- 2026-12-06 (fl-j4dn): "I'll also start a Flume packs public GitHub repository and start putting a bunch of them in there, and that would be something I would leave open for contributions. At work, I would do the same thing. I probably create an enterprise internal-only version of a Flume packs repo."

## i-50af An installed pack is a committed copy

- 2026-12-06 (fl-j4dn): agreed with advisor's first proposal ("Agree with this. In terms of MVP, I think this is very close."), which installs a pack by copying it whole into the tasks repository, recording its source and version, and committing.
- 2026-12-06 (fl-hevg review): ""Installed pack" is a committed copy with its source and version recorded. Is that what you mean? If so, then yes, definitely."
- 2026-12-06 (fl-hevg review): "I think for Git-based packs, I like having the commit SHA and a version if there's a version number." And: "if there's a Git tag at the same version, then we should be able to install that?" And: "we should be able to install a pack from a branch or a tag, and that should be recorded in the packs.yaml file."

## i-e171 A pack can be installed but off

- 2026-12-06 (fl-j4dn): "I should be able to clone a pack down, then explore it, and then disable it without having to actually delete the whole folder. That would be really handy for experimentation purposes."
- 2026-12-06 (fl-j4dn), for this intent: "Some other things to include are the enabling and the disabling. We can have things on disk that aren't actually enabled."

## i-b0ad What is installed, and what is off, is always visible

- 2026-12-06 (fl-j4dn): "there should be a command (maybe `packs list`, `pack list`, or something) that shows which packs are installed, as well as listing the disabled packs. That way, I can easily see somebody downloading and installing a pack and then forgetting that it's disabled and being confused by that."

## i-b4be The packs of a layer are recorded in one visible file

- 2026-12-06 (fl-j4dn): "We could have, in the workspace or the project, a configuration file, like a YAML file, not a hidden file, but a visible YAML file in the packs folder. That would indicate which packs are active, as well as the order."
- 2026-12-06 (fl-j4dn): "I think this is a good way to keep the metadata about the packs in the same place."

## i-1935 The human fetches packs

- 2026-12-06 (fl-j4dn): "At work, I can get cloned from everything inside of work as well as from public GitHub, so there are no issues at all. I mean, the agents possibly cannot, but these are all run from the command line by a human anyway."

## i-6b98 Installing shows what it will do and asks first

- 2026-12-05 (fl-j4dn): "At installation, the installation should be somewhat interactive, or at least give a lot of debugging information if it's not an interactive prompt, but a lot of logging to say what this is doing. We need to be able to see what's in a pack and then let the user choose." And: "we want to confirm that with the user while also offering a force mode, of course."

## i-ecb8 Updating replaces the pack, never the user's changes

- 2026-12-05 (fl-j4dn): "I really want the packs themselves to be able to be updated. If I update it in one place and if I update the pack definition, I want to be able to go to each project or workspace that uses it and somehow update the local copy of the pack as well."
- 2026-12-06 (fl-j4dn): "Yeah, let's include update in the MVP."
- 2026-12-06 (fl-hevg review): "Updating the pack will completely overwrite the pack folder, so if the user has made any changes, they will be lost, and they'll be in Git history. That's the backup here." And: "If the user says, "Oh shoot, I accidentally edited my pack and didn't realize it," Flume is not responsible for doing any diffs or checking that at this point in time." (A warning about local edits is for later: fl-zmv8.)

---

### Also in this change

- docs/intent/.ids: the fourteen IDs above, one per line (checked against every i- ID in the tickets, 2026-12-06).
- No *Intent* lines in a packs spec yet: the spec comes with fl-j4dn's build.

### Open for the human

- docs/intent/ does not exist yet; if this lands before the agents intent (fl-acpm), packs.md is flume's first intent file.
- The layers intent (fl-e9dc) should list packs among the layers once both are approved.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Yeah, we could. No, I want to record all of these intents about packs while we're talking about it, because there are some really important things here. Yes, please include everything you've listed.

Some other things to include are the enabling and the disabling. We can have things on disk that aren't actually enabled. The path is really important to me because, inside of that repo, inside of the source, I want people to be free to nest packs arbitrarily according to their own decisions. I want that captured as an explicit intent."

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Under 14, I want to be explicit about how this works. I'm not sure exactly what you mean here. Updating replaces the pack whenever you're changing. Updating the pack will completely overwrite the pack folder, so if the user has made any changes, they will be lost, and they'll be in Git history. That's the backup here.

If the user says, "Oh shoot, I accidentally edited my pack and didn't realize it," Flume is not responsible for doing any diffs or checking that at this point in time. You could add that to the packs later ticket.

An optional sanity check for Flume would be: for Git-based pack installations, Flume could do a comparison to see if the user has any local edits and just give a warning. Tell the user, "Hey, you've edited this locally. Please either resolve these edits, remove them, or run a force command to update it." That's not something we're shipping now."

Advisor packs: i-ecb8 rewritten (was "Updating replaces the pack, never the user's changes"); the local-edit warning went to fl-zmv8.

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "I'm not sure what item 8 is that you asked about. "Installed pack" is a committed copy with its source and version recorded. Is that what you mean? If so, then yes, definitely.

I think for Git-based packs, I like having the commit SHA and a version if there's a version number. I don't know. Not sure how to do that. Are we, if there's a Git tag at the same version, then we should be able to install that?

Also, something that's free, we could do it now. If it's not free, add it to packs later, but we should be able to install a pack from a branch or a tag, and that should be recorded in the packs.yaml file."

Advisor packs: i-50af confirmed and extended with the commit, branch or tag and version; its open point removed.

The human, 2026-12-06 (to advisor packs, verbatim): "approved as is"
