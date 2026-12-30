# Packs

What a pack is, how to install and manage one, and how to write one. `flume help layers` says how
the layers merge and what a pack's files do once merged; this guide says how packs are used. The
facts are in the specs (design/specs/packs.md and the cli spec); the commands are `flume pack ...`
(`flume pack --help` lists them).

## What a pack is

A pack is a folder of layer files (`orientation.md`, `workspace.md`, `project.md`, `first-prompt.md`, `workflows/`, `roles/`,
`guides/`, `templates/`) with a `pack.yaml` at its top. A pack is a layer of its own: it is merged
between flume's base and the layers you write, by the same rules as those layers (see `flume help
layers`). The later layer wins where two overlap.

- A pack is installed for the **workspace** (every project shares it) or for **one project**.
- Installed packs sit in `packs/` in the workspace's text (`workspace/packs/` in the flume root) or a
  project's (`projects/P/packs/`), listed in `packs/packs.yaml`. The order in that file is
  the merge order: base, workspace packs, workspace, project packs, project.
- An installed pack is a committed copy: flume copies it into the flume root and commits it, so
  agents read plain files and need no network.
- A pack can be installed but off: `enabled: false` in `packs.yaml` (or `flume pack disable`)
  keeps its folder and takes its files out of every command.

`pack.yaml` gives the pack's `name` (a plain name) and `description`, both required, and an
optional `version`:

```yaml
name: vitest
description: Vitest setup for a project that uses Claude worktrees and Node 25+.
version: 1.0.0
```

`packs.yaml` lists each installed pack. Its entries are written by flume, not by hand:

```yaml
packs:
  - name: kubeflow
    source: https://example.com/flume-packs-k8s   # where it came from (optional)
    version: 1.4.0
  - name: experiment
    enabled: false          # on unless false
```

## Using packs

```sh
flume pack list [--project P] [--json]      # every pack, in order, disabled ones too
flume pack disable NAME [--project P]       # turn a pack off (its folder stays) and commit
flume pack enable NAME [--project P]
flume pack install SOURCE [PATH] [--ref R] [--project P] [--force] [--json]   # git URL, bare repo or folder
flume pack install --builtin [PACK] [--project P] [--force]          # packs shipped with flume
flume pack update NAME [--ref R] [--project P] [--force]
flume pack remove NAME [--project P] [--force]
```

In a project's folder these work on that project's packs (`list` shows the workspace's and its
own). `--project P` names another; `--workspace` (all but `list`) means the workspace's packs from
inside a project folder; `pack list --all-projects` shows every project's.

- **list** prints a header row and aligned columns; `--no-header` drops the header. Parse
  `--json`, not the text.
- **install** with no PATH lists the packs in the source: any folder holding a `pack.yaml`, at any
  depth, not inside a pack, with `--json` for one JSON array of the same records. Pick one and install it with its PATH. The source is a git URL or a
  bare repository (`--ref` picks a branch or tag) or a folder on disk (copied as it is).
- **install** fetches the source with your shell's git (or copies the folder), shows what the pack
  holds, copies it to `packs/NAME`, adds its `packs.yaml` entry (name, source, path, ref, commit,
  version) and commits. Nothing is pushed.
- **install asks first** when it replaces an installed pack from the same source, or when the
  pack's `workflows/standard/workflow.md` is `@replace` (the pack then stands alone). `update` and `remove` always
  ask. `--force` answers yes; with no terminal on standard input you must give it. A name already
  installed from another source is refused.
- **install --builtin** with no name lists the packs flume ships; with a name it installs that
  one. Built-in packs are the folders of `packs/` in flume's own checkout.
- **update** fetches the pack again and overwrites its whole folder. Edits inside the pack folder
  are lost (git history is the backup), so keep your own changes in the workspace or project
  files, above the packs.
- **remove** deletes the pack's folder and its entry.
- **enable** and **disable** change only the entry's `enabled` value and commit.

Where a pack is installed is `--project P`; without it, the workspace.

`flume check` reports a pack folder that `packs.yaml` does not list (it is not merged), an entry
whose folder is missing, and layer errors in a pack's files. Run it after you install, update or
change a pack.

## Writing a pack

A pack is a folder of plain files laid out like a layer, with no build step.

1. **Lay out the folder.** Put the layer files at the top: `orientation.md`, `workspace.md`, `project.md`,
   `first-prompt.md`, `roles/<role>.md`, `guides/<name>.md`, `templates/<part>.md`, `workflows/<name>/workflow.md` (only the ones
   you change). Write them as flume's layer files are written (`flume help layers`): one H1, and
   headings placed by name, with the tags `@add`, `@append`, `@remove` and `@replace`.
2. **Write `pack.yaml`** with `name` (the pack's name, a plain name) and `description`, and
   `version` when the pack has one.
3. **Give each guide its front matter**: `name` (equal to the file name without `.md`) and
   `description`. See "Guide front matter" in `flume help layers`.
4. **Check it.** In a workspace, install the pack with `flume pack install <folder>`, then run
   `flume check`. It must print nothing and exit 0. View the result with `flume prime --layers`,
   `flume guide NAME --layers` or `flume task template PART --layers`; each section shows the
   file it came from.
5. **Publish it in a git repository.** Commit the pack folder (or several packs, each in its own
   folder, at any depth) and push the repository with your own git. Tag a version to let people
   install that version: `flume pack install <git URL> [PATH] --ref v1.0.0`. Flume pushes nothing.

A workflow with `@replace` on its H1 makes the pack stand alone: anyone who installs it is asked
first, as above. A pack in a project's `packs/` folder applies to that project only.
