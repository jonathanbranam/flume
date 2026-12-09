# Layers and guides

How flume's text is built up from layers, how to change it, and how to write a guide. `flume
help usage` says what to run and when; this guide says what the files are and what they do.

## The layers

What flume tells an agent is made of Markdown documents. Each one is read from these layers, in
order, and the later layer wins where they overlap:

1. **base**: the documents flume ships with (`orientation.md`, `workspace.md`, `project.md`, `workflow.md`, `first-prompt.md`,
   `templates/{body,design,spec,plan}.md`, `workflows/{standard,light,none}.md`). You never edit these.
2. **workspace packs**: the enabled packs in the workspace's `packs/` folder, in the order of
   `packs/packs.yaml`.
3. **workspace**: `workspace/` in the flume root (the `flume/` folder of the tasks repo by default).
4. **project packs**: the enabled packs in `projects/<project>/packs/`.
5. **project**: `projects/<project>/` in the flume root.

Packs are folders of layer files, installed with `flume pack`. `flume help packs` says what a pack
is, how to install and manage packs, and how to write one.

A file of the same name in a higher layer is an **overlay**: it changes the document below it,
and the result is the **layered document**. Roles (`roles/<role>.md`) and guides
(`guides/<name>.md`) merge the same way.

## What each document is for

`flume prime` puts each document in its own element, in this order:

| File | Element | What goes in it |
| --- | --- | --- |
| `orientation.md` | `flume_orientation` | how an agent uses flume (built in) |
| `workspace.md` | `workspace` | what this workspace is and what every agent in it must know; empty until you write it |
| `project.md` | `project` | instructions for one project (only when the agent has a project) |
| `workflows/<name>.md` (and `workflow.md`) | `workflow` | how to work a task: the chosen workflow ("Workflows" below) |
| `roles/<role>.md` | `role_instructions` | instructions for one role |

Keep instructions every agent needs out of `workflow.md`: replacing a workflow
(`# Flume workflow @replace`) drops only workflow text, so `orientation.md` and `workspace.md`
still reach that project's agents. A project can overlay `orientation.md` and `workspace.md` too,
but that is rarely wanted. For example, `workspace/workspace.md` in the flume root:

```markdown
# Workspace

Flume is an early release here: report bugs in it to the human.
```

The built-in `workspace.md` has no sections, so add yours as text under the H1, or as
`## Name @add` sections.

The `## Using flume` section was part of `workflow.md` before 0.14.0. A `workflow.md` overlay of
it still works: flume reads that section as part of `orientation.md`. `flume check` names each
such file until you move the section to an `orientation.md` beside it (H1 `# Using flume`, with
any sub-headings one level up).

## Merging by heading

Every such file has exactly one `# H1`, and it must match the H1 of the file below it (a guide's
H1 comes after its front matter). Each heading in an overlay is placed by its name:

- A heading with no tag replaces that section's own text; sub-sections you don't mention stay.
- `## Name @add` adds a new section; `@append` adds text; `@remove` drops a section (give it no
  text); `@replace` replaces the section and all its sub-sections.
- `# Name @replace` on the H1: your file stands alone.
- Anything flume cannot place (such as a heading that matches nothing) is an error: the command
  that needs the file stops, and `flume check` lists every error with its file and line.

```markdown
# Flume workflow

## Guides @replace

Read the guide testing before you write any code.

## The human is in control @append

Ask the human to read the plan before you start.
```

## Checking your files

```sh
flume check              # validate task files, workflow files, guides and roadmap; exit 1 if any
flume check --json       # the same as JSON, if you want to read the problems with jq
```

Run `flume check` after you change any file in the flume root. It lists every layer error with
its file and line, and every guide whose front matter is bad. It needs no daemon.

## Viewing the result

```sh
flume prime --layers --project P --role worker   # prime's documents, each section preceded by the file it came from
flume prime --first-prompt --layers              # the first prompt, the same way
flume guide NAME --layers                        # a guide, with the file each section came from
flume task template PART --layers                # a part's template
flume guide NAME --layers --json                 # the sections as JSON, each with its sources
flume guide NAME                                 # a guide as an agent would get it (needs the daemon)
```

`--layers` reads the files, so it needs no daemon. A layer error prints its file, line and heading and exits 1.

## Workflows

A workspace can hold several workflows, and `flume.yaml` says which one agents follow. Flume ships
three, usable by name everywhere with nothing copied: `standard` (the default), `light` and `none`.

```sh
flume workflow                    # the chosen and the available workflows (--json too)
flume workflow --project web      # another project's
```

### Choosing

In `flume.yaml` (top of the tasks repo), for the workspace and, if it differs, for a project:

```yaml
dir: flume
workflows:
  default: [standard, light]     # the first is the default, which flume prime gives
projects:
  web:
    url: git@example.com:web.git
    workflows:
      default: [light]           # replaces the workspace's default list for web
```

With no `workflows` anywhere, agents get `standard`. Commit `flume.yaml` yourself and run
`flume check`: it reports a name that is no workflow. `flume prime` stops with a message when the
default it needs is such a name.

### Changing a workflow or writing one

A workflow is `workflows/<name>.md` in any layer (a pack, `workspace/` or `projects/<project>/`),
layered by name like any document. Every such file starts with front matter holding `name` (equal
to the file name) and `description`:

```markdown
---
name: light
description: a task for each code change, then a review
---

# Flume workflow

## Working a task @append

Ask the human to review the change before you close the task.
```

The built-in workflows all have the H1 `# Flume workflow`. A new name (say `review.md`) is a new
workflow with whatever H1 you give it.

A `workflow.md` in a layer is an overlay of `standard` only (read before that layer's
`workflows/standard.md`). It has no effect on a project that chooses another workflow.

### Copying a built-in workflow

`flume workflow install` copies `light` or `none` as a `workflow.md` that replaces `standard`,
for you to edit; choosing by name in `flume.yaml` needs no copy.

```sh
flume workflow install --list     # none, light (--json too)
flume workflow install light                 # copy into projects/<current project>/, else workspace/, and commit
flume workflow install light --workspace     # the workspace's, from inside a project folder (--project P: another's)
```

The copies are yours to edit; a flume update does not change them. An existing file stops the
install (`--force` overwrites the workflow's files). To go back to the standard workflow, remove
the installed files. A `light` or `none` copy installed by an older flume still has its own
`## Using flume` text, which now repeats `orientation.md`; remove it from the copy or install again
with `--force`.

## Guide front matter

A guide file (`guides/<name>.md`) starts with a front matter block: two `---` lines around flat
`key: value` lines. Both fields are required:

```markdown
---
name: vitest-worktrees        # required; equals the file name without .md
description: One line shown by flume guide.   # required
---

# Vitest with Claude worktrees
```

- `name` must equal the file name without `.md`. Otherwise `flume check` reports a `front matter
  name ... differs from the file name ...` line, and `front matter field name missing` when there
  is no `name` field.
- `description` is what `flume guide` lists. A block with nothing in it reports `front matter is
  empty (needs name, description)`.
- A `stage` key, if present, is ignored.
- An overlay (a guide of the same name in `projects/<project>/` or `workspace/`) needs its own
  front matter too, with both fields: today flume parses the front matter of every layer's file,
  so a layer without it is an error, and `flume check` names it. The overlay's front matter is the
  one used.

## Writing a guide

A guide is a Markdown file that tells an agent how to do one kind of work in this workspace. When
the human asks for "a flume guide for X", these steps take you from that ask to a finished guide.
Flume gives agents no other help with this: the guide is the part you write.

1. **Find out what the work needs.** Read the repo and the files the guide covers, so the guide
   names real paths, commands and tools.
2. **Write the file** in the flume root, at `workspace/guides/<name>.md` for every project, or
   `projects/<project>/guides/<name>.md` for one project only. `<name>` is short and lower case,
   and is the guide's name.
3. **Give it front matter**: `name` (equal to `<name>`) and `description` (one line). See "Guide
   front matter" above.
4. **Run the check**: `flume check`. Fix every problem it names, then run it again until it exits 0.
5. **View the result**: `flume guide <name> --layers` shows the guide with the file each section
   came from; `flume guide <name>` prints it as an agent gets it (the daemon must be running).
   Read it as the agent would, and fix anything unclear.
6. **Commit the file yourself.** Flume does not commit guide files: in the tasks repo, `git add`
   the new file and `git commit` it, with a message that names the guide.

Agents may edit these files directly or through the CLI; the steps above hold either way.
