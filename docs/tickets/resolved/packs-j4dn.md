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
related: [fl-srjf, fl-zmv8, fl-hevg]
resolved: 2026-12-06T18:21:08Z
---

## The ask

A design, worked out with the human and the packs advisor (`advisor/packs`), before building anything. Wanted soon: the human needs it at work almost at once. Define a way to package related flume documents (workflows, guides, roles, agents, and later skills: anything flume can ship or configure) as a shareable unit. People can see what is in one, install it into a workspace or a project, and later update it. The name is "pack" for now; it can be renamed later. Flume-themed names for flume's parts are collected in [docs/design/names.md](../../design/names.md) (for reference). This matters for the human's job.

## Design

Agreed with the human, 2026-12-06: build from this. The name is "pack" (kept: a plain word anyone understands without knowing what a flume is). Later needs (same-named packs, archives, excluding parts of a pack) are in fl-zmv8, not here.

### A pack

- A pack is a folder laid out like a layer: `pack.yaml` (name, description, version) plus any of the files a layer can hold (`workflow.md`, `project.md`, `first-prompt.md`, `templates/`, `roles/`, `guides/`; later skills).
- Pack files are plain flat files; no build step. A pack is the same files wherever it comes from.
- `pack.yaml` fields: `name` (required; the default local name), `description` (required; one line, shown when listing a source or the installed packs) and `version` (optional; the pack's own version, so packs in one source can be versioned independently). Example, in a source with nested packs:

  ```
  flume-packs-k8s/
    README.md
    cloud/
      kubernetes/
        pack.yaml
        guides/kubectl.md
      kubeflow/
        pack.yaml
        guides/pipelines.md
        roles/ml-engineer.md
    serving/
      kserve/
        pack.yaml
        guides/inference-services.md
  ```

  `cloud/kubeflow/pack.yaml`:

  ```yaml
  name: kubeflow
  description: How to build and run Kubeflow Pipelines and notebooks on the team's cluster.
  version: 1.4.0   # optional
  ```

### Where packs come from

- A source is a git URL or a local folder path.
- A source holds many packs. E.g. a Kubernetes packs repo with Knative, Kubernetes, Kubeflow and KServe packs; a coding-standards repo with Spark, Python and TypeScript packs.
- Packs may be nested in folders at any depth, as the source's authors choose: any folder holding a `pack.yaml` is a pack, and a pack is named by its path in the source (e.g. `cloud/k8s/kubeflow`). Flume imposes no layout on a source.
- Flume ships built-in packs in its own repo, as many as are useful (the first: Vitest, fl-srjf).
- The human will keep a public flume-packs repo on GitHub, open to contributions, and an internal one at work. Nothing in flume depends on either.

### Packs as layers

- Installed packs are their own layers; installing never copies pack files over the user's files.
- Each layer folder has a visible `packs/` folder holding the installed pack folders and `packs.yaml`:

  ```
  flume/workspace/packs/packs.yaml
  flume/workspace/packs/kubernetes/
  flume/workspace/packs/kubeflow/
  flume/projects/web/packs/packs.yaml
  flume/projects/web/packs/internal-lib/
  ```

- The full order, each merged onto the ones before it by the existing heading rules (design/specs/layers.md): base, the workspace's enabled packs in `packs.yaml` order, the workspace files, the project's enabled packs in `packs.yaml` order, the project files.
- Later wins: a pack lower in `packs.yaml` overrides one above it, as project overrides workspace.
- The user's own changes stay in the workspace or project files above the packs, so replacing a pack's folder never touches them.
- When two packs' files of the same name don't merge (e.g. a heading that matches nothing), `flume check` reports it like any layer error; the fix is to reorder or disable a pack.

### packs.yaml

One list per layer; its order is the merge order. Each entry records the pack's local name, where it came from, which version and whether it is on:

```yaml
# Later packs override earlier ones.
packs:
  - name: kubernetes
    source: https://github.com/you/flume-packs-k8s
    path: cloud/kubernetes  # the pack's folder in the source
    ref: v1.4.0             # the branch or tag installed from, if one was given
    commit: 3f2a91c...      # the full commit SHA installed
    version: 1.4.0          # the version in the pack's own pack.yaml, if it has one
  - name: kubeflow
    source: https://github.com/you/flume-packs-k8s
    path: cloud/kubeflow
    ref: main
    commit: 3f2a91c...
    enabled: false
```

- `ref` is the branch or tag the human asked for; with none, the source's default branch is used and `ref` is left out. A tag is how a version is installed (e.g. tag `v1.4.0`); a tag versions the whole source, so a source with many packs may tag per pack (`kubeflow-v1.4.0`) as its authors choose.
- `commit` is always recorded for a git source. A local folder source has no `ref` or `commit`.
- `version` is copied from the pack's own `pack.yaml` when it has one (it is optional); flume does not check it against the tag.

- `enabled` defaults to true. A disabled pack's folder stays on disk, so a pack can be fetched, explored and turned off without deleting it.
- The human may edit the file by hand; the CLI edits it too.
- The pack's own `pack.yaml` comes from upstream and flume never edits it; what flume records lives in `packs.yaml`.

### Commands (MVP)

Without `--project`, a command acts on the workspace layer (`flume/workspace/`); with `--project P`, on that project's layer, as `flume workflow install` does. None needs the daemon; each change is one commit in the tasks repo; nothing is pushed.

- `flume pack install <source> <path> [--ref <branch-or-tag>] [--project P]`: `<path>` is the pack's path in the source; `--ref` installs from that branch or tag (git sources only). Fetches the source, shows what is in the pack and what it would change, and on confirmation copies the pack's folder into the layer's `packs/`, adds an entry at the end of `packs.yaml` (enabled) and commits. Logs each step as it goes, so a non-interactive run shows everything it did. With no `<path>`, lists every pack in the source, at any depth, by path.
- `flume pack install --builtin <pack> [--project P]`: the same for a pack shipped with flume. The entry records `source: builtin` and flume's version. With no `<pack>`, lists the built-in packs.
- `flume pack update <name> [--project P]`: fetches the pack again from the source, path and `ref` in its entry (a branch gives its latest commit; a tag gives what the tag points at; for a built-in, the installed flume), or from `--ref <branch-or-tag>` to move to another branch or tag (recorded as the new `ref`), names the installed and the new commit and version, and on confirmation completely overwrites the pack's folder, records the new version, runs the layer check and reports what it finds, and commits.
- `flume pack remove <name> [--project P]`: on confirmation deletes the pack's folder and its entry, and commits.
- `flume pack list [--project P] [--json]`: shows every installed pack, in order, layer by layer (workspace, then the project's when given), with enabled or disabled marked plainly, its source and version. It also flags a pack folder that `packs.yaml` doesn't list and an entry whose folder is missing. Disabled packs are always shown, so a forgotten disabled pack is easy to see.
- `flume pack enable <name>` / `flume pack disable <name>` `[--project P]`: flip `enabled` and commit.

These are run by the human from the command line, so fetching needs only what the human's shell can reach (at work: internal git and public GitHub). Agents need not fetch.

### What needs confirming (or --force)

- Installing never overwrites the user's files.
- Confirm (or `--force`): installing a pack whose local name is already installed from the same source (it replaces the folder); a pack whose `workflow.md` replaces the whole workflow (H1 tagged `@replace`); every update (it overwrites the whole pack folder: edits made inside it are lost, git history is the backup, and flume does not look for them; the user's changes belong in the layer files above); every remove.
- Refuse: a local name already installed from a different source (renaming on install is fl-zmv8).

### Principles

None is bent: packs reuse the existing layers and merge rules (P1, P3), and everything is plain committed files (P6). Fetching is done by the human's shell (P4); a local folder path also works.

### Assumptions

- Built-in packs are named with a flag, `--builtin`, not by a bare name or a reserved prefix: a bare name can't be told from a folder path, and a reserved `flume-` prefix would stop people naming their own packs that way with nothing to warn them. Change it if the flag proves clumsy in use.

- A pack's local name defaults to the `name` in its `pack.yaml`; renaming on install is fl-zmv8.
- A pack does not contain other packs: finding packs in a source does not look inside a folder that is already a pack. Change it if someone wants packs inside packs.

### Open questions

None right now.

### Intent

The decisions behind packs are drafted as intent in fl-hevg (docs/intent/packs.md, for the human's review).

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

Advisor packs, 2026-12-06, first proposal (summary): a pack is its own layer, a folder laid out like one with a `pack.yaml`; sources are a local folder or a git URL; flume ships built-in packs; install copies the pack whole into the tasks repo, records source and version and commits, after showing what it holds and what it changes; order base, workspace packs, workspace, project packs, project; update re-fetches and replaces the pack's folder, never the user's files. The alternative, copying pack files into `workspace/` like `flume workflow install`, was set aside: every update would have to find the user's edits.

The human, 2026-12-06 (to advisor packs, verbatim, dictated):

"Okay, on the first design point, completely agree. Pack is a folder laid out on disk in terms of where they're stored. Also agree: Flume can ship with as many as we want.

I think I'll also start a Flume packs public GitHub repository and start putting a bunch of them in there, and that would be something I would leave open for contributions. At work, I would do the same thing. I probably create an enterprise internal-only version of a Flume packs repo.

At end state, installing a pack would be able to take a Git URL or local file system path, and packs should all be organized as flat files in that folder structure. This would also make it easy in the future to ship packs as tar.gz files or zip files or something, because it would just contain exactly the same thing as the GitHub repo does. We could actually have versioned releases of a packs-only repo.

We also need a way to resolve the ordering of packs. I think that's a must-have for the first version. We have a strict ordering for base workspace and projects. We need the same thing for packs.

Please give me some proposals on how to do that. We could have, in the workspace or the project, a configuration file, like a YAML file, not a hidden file, but a visible YAML file in the packs folder. That would indicate which packs are active, as well as the order.

I should be able to clone a pack down, then explore it, and then disable it without having to actually delete the whole folder. That would be really handy for experimentation purposes.

And just to be clear, when we posted these in a GitHub repo, a GitHub repo would contain many packs, not just one pack. I would have an enterprise, like a Kubernetes repo or something, and it would contain things about Knative, Kubernetes, Kubeflow, and KServe. Those would all be separate packs, and then I would have some sort of coding standards pack repo, and it would have Spark, Python, and TypeScript coding standards packs in it.

Agree with this. In terms of MVP, I think this is very close. Let's make sure we have a long-term plan ticket or roadmap item to cover future needs."

(Its non-MVP list is quoted in fl-zmv8.)

Advisor packs, 2026-12-06, ordering proposals: (A) a plain list of names in `packs.yaml`, unlisted folders off; (B) a list of entries with name, source, path, version and `enabled`; (C) number prefixes on folder names. Recommended B. In A and B the list order is the merge order and later wins.

The human, 2026-12-06 (to advisor packs, verbatim, dictated):

"Let's go ahead and go with B. I think this is a good way to keep the metadata about the packs in the same place.

Yeah, I was considering C as well. It's very clear what's happening, but I also think it's a little bit annoying, frankly, to rename the folders.

One thing I don't fully understand is, when installing for the `install` command, how do I install into the workspace? Because the workspace isn't actually a project, right?

And then one more thing is that we should have sufficient logging or debugging, or there should be a command (maybe `packs list`, `pack list`, or something) that shows which packs are installed, as well as listing the disabled packs. That way, I can easily see somebody downloading and installing a pack and then forgetting that it's disabled and being confused by that.

Please, when you're done, update the ticket right now with everything we've been talking about, as well as the latest design decisions that we've made. And as you have open questions, issues, and discussions, please keep updating the ticket."

Advisor packs: on the workspace question, without `--project` every pack command acts on the workspace layer (`flume/workspace/`), as `flume workflow install` does; `--project P` targets one project. `flume pack list` added to the design.

The human, 2026-12-06 (to advisor packs, verbatim, dictated):

"Yeah, let's include update in the MVP. We can include remove as well. That seems fine.

For a built-in pack, let's just go with the base. I don't know. I'm concerned: is the bare name? How do we disambiguate between a bare name and a folder? That would be my question.

I'm not sure. A couple of options would be:

* a CLI parameter for indicating a shipped pack
* reserving a name like `flume-` at the beginning of the pack name to indicate a shipped pack

That's pretty annoying, though: nobody can name their packs starting with `flume`, which would probably trip up some people. That's a bad idea because there's no step to verify somebody's name.

Oh, I was thinking we could also have a short CLI parameter that points at the standard Flume packs GitHub repo, but that doesn't exist yet, so we can just put that in the future ticket. At work, I can get cloned from everything inside of work as well as from public GitHub, so there are no issues at all. I mean, the agents possibly cannot, but these are all run from the command line by a human anyway."

Advisor packs: update and remove added to the MVP commands; built-ins take the flag `--builtin` (recorded under Assumptions); the shortcut to the standard flume packs repo went to fl-zmv8.

The human, 2026-12-06 (to advisor packs, verbatim, dictated), on intent: "The path is really important to me because, inside of that repo, inside of the source, I want people to be free to nest packs arbitrarily according to their own decisions. I want that captured as an explicit intent." Advisor packs: the design now finds packs at any depth and names them by path; packs inside packs, and the default local name, are recorded under Assumptions. The intent draft is fl-hevg.

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Under 14, I want to be explicit about how this works. I'm not sure exactly what you mean here. Updating replaces the pack whenever you're changing. Updating the pack will completely overwrite the pack folder, so if the user has made any changes, they will be lost, and they'll be in Git history. That's the backup here.

If the user says, "Oh shoot, I accidentally edited my pack and didn't realize it," Flume is not responsible for doing any diffs or checking that at this point in time. You could add that to the packs later ticket.

An optional sanity check for Flume would be: for Git-based pack installations, Flume could do a comparison to see if the user has any local edits and just give a warning. Tell the user, "Hey, you've edited this locally. Please either resolve these edits, remove them, or run a force command to update it." That's not something we're shipping now."

Advisor packs: update no longer shows a diff; it overwrites the folder, git history is the backup, and a local-edit warning is in fl-zmv8.

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "I'm not sure what item 8 is that you asked about. "Installed pack" is a committed copy with its source and version recorded. Is that what you mean? If so, then yes, definitely.

I think for Git-based packs, I like having the commit SHA and a version if there's a version number. I don't know. Not sure how to do that. Are we, if there's a Git tag at the same version, then we should be able to install that?

Also, something that's free, we could do it now. If it's not free, add it to packs later, but we should be able to install a pack from a branch or a tag, and that should be recorded in the packs.yaml file."

Advisor packs: entries now record `ref` (branch or tag, when given), `commit` (always, for git) and `version` (from the pack's own pack.yaml); install and update take `--ref`. It costs next to nothing (git fetches a branch or a tag the same way), so it is in the MVP.

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "Okay, yeah, this is an improvement. I didn't notice that was my fault there, or maybe we didn't have this earlier, but I didn't think of having a pack of its own version. That's super, super good. That's a little bit of a pain on the person managing the pack, but I think it's really nice to have because a repository containing many packs, we'd want to independently version them so that you can tell at a glance: "Hey, this pack has had some changes or not," even though we have a repository with bunches and bunches of packs in them.

I'm pretty happy with that as an addition. That should be optional, of course, so that's fine. Something maybe for later, just as an idea, is: is there a platform-independent way to compute SHA-256 or something for a local pack, like a pack that doesn't come from Git, and store that as the SHA or commit?

Anyway, let's put that in maybe just later because I'm really not actually sure of the use case for it. It seems like a nice check that would enable us to do the same check if the user has modified the pack after installation. Let's put that in the packs later ticket, and I'm very happy with this.

Let me ask: can you add? Is there an example of what the pack.yaml looks like inside of a pack folder in the GitHub repo? I don't see one, so add that to the design.

I think the last thing to decide before we ship this is: we want to give it a different name. I feel like the name pack is fine. Another idea, maybe from Flume, would be bundle or something that would indicate a section of logs or a section of shoots. I don't like projects that go really, really too far with the whole metaphor analogy thing because it forces every user to learn a new language. Whatever we choose should be pretty generally acceptable to somebody who doesn't know what a flume is."

Advisor packs: `pack.yaml` fields and an example source added under "A pack"; the content hash for local packs went to fl-zmv8; the name is discussed with the human next.

The human, 2026-12-06 (to advisor packs, verbatim, dictated): "It's pretty compelling. Let's just stick with PAC. I'm fine with that.

The use case: I think the use case, mostly for the SHA-256, the only use case I can think of, is for giving a warning for local editing. I can't, so you should just make it clear that that's the only use case I can think of, and I'm not sure that it's necessarily worth it.

The idea is that if flume could do the SHA-256 over the pack folder, as well as the original pack definition folder, as well as the installation folder, then it could tell me. I could ensure that I'm actually running the same version and also get a warning if I've edited it. That's the only use case. It's kind of like a double-check: if somebody changed a file in the pack but didn't update the version, then it could tell me that. I suppose I could do the same. You could do the same thing with GitHub as well, but the GitHub commit will at least have moved, so we know. Even if the pack version didn't change, the commit moved, and we could do a diff in GitHub.

Anyway, that's the idea. Let's stick with PAC, and this ticket looks really good. I'm very, very happy with it, so let's go ahead and build it. When that's done, or we should have just built a very simple Vitest pack or something like that. The guide there is really on Vitest configuration or setup. I want the guide to be clear that this is a thing you need to do one time in the description of the guide."

Advisor packs: design approved by the human ("let's go ahead and build it"); `hold: design` removed and the ticket readied. The name stays "pack". The first pack to ship on it is fl-srjf (Vitest).
