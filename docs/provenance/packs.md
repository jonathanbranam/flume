
# Provenance: packs

Where each intent item in [packs](../intent/packs.md) came from. For reference only. All from the packs design talk, fl-j4dn; the human's words verbatim (dictated).

## i-f3bc A pack is a layer

- 2026-12-06 (fl-j4dn), to advisor's proposal that a pack be its own layer rather than files copied into the workspace: "Okay, on the first design point, completely agree."
- 2026-12-05 (fl-j4dn), the concern it answers: "If we install a pack, it could overwrite the workflows. It could overwrite guides. It could have some destructive effects".
- 2026-12-06 (fl-jjhh, via aide): "be sure when fixing this bug to add tests for this and update the intent to reflect how this should work; be sure this works for guides in workspaces and projects and any other types of files such as agent roles". The bug: a pack's guide was found by flume preview but not listed or primed (found in 0.3.0 by the trial workspace).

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

