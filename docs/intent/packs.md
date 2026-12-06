
# Intent: packs

"Layer" and "layered" are defined in the layers intent (docs/intent/layers.md, fl-e9dc).

A pack is a shareable bundle of the documents flume uses to instruct agents (workflows, guides, roles, templates, and later skills), which people can publish, install into a workspace or a project, turn on and off, and update. Packs let several projects share the same know-how (e.g. how to use Kubeflow) and let one project add its own on top.

## i-f3bc A pack is a layer

An installed pack is its own layer, merged by the same rules as the other layers. Installing, updating or removing a pack never writes over the user's own workspace or project files. An enabled pack's files are found and listed by every command, the same as the layer's own files (guides, roles, templates and the workflow documents; a pack in the workspace or in a project; a disabled pack counts nowhere).

Why: the user's own changes sit in the layers above the packs, so a pack can be replaced wholesale and nothing the user wrote is lost or needs merging by hand. And an agent never learns of a file it isn't shown, so a file that only some commands find is as good as missing.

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

