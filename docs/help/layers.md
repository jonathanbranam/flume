# Layers and guides

How flume's text is built up from layers, how to change it, and how to write a guide. `flume
help usage` says what to run and when; this guide says what the files are and what they do.

## The layers

What flume tells an agent is made of Markdown documents. Each one is read from these layers, in
order, and the later layer wins where they overlap:

1. **base**: the documents flume ships with (`orientation.md`, `workspace.md`, `project.md`, `first-prompt.md`,
   `templates/{body,design,spec,plan}.md`, the folders `workflows/{standard,light,none}/`). You never edit these.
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
| `roles/<role>.md` | `role_instructions` | instructions for one role |

A workflow (`workflows/<name>/workflow.md`, how to work a task) is not among them: an agent gets it
with its task ("Workflows" below). So instructions every agent needs do not go in a workflow. A project can overlay `orientation.md` and `workspace.md` too,
but that is rarely wanted. For example, `workspace/workspace.md` in the flume root:

```markdown
# Workspace

Flume is an early release here: report bugs in it to the human.
```

The built-in `workspace.md` has no sections, so add yours as text under the H1, or as
`## Name @add` sections.

A rule that holds with no task, such as when to make one, goes in `project.md` for a project and
`workspace.md` for the workspace, not in a workflow, which an agent gets only with a task. Flume's
general rule (a task for a change to code, or when the human asks for one) says that yours comes
first. For example, `projects/web/project.md`:

```markdown
# Project

## When to make a task @add

A change to the docs needs a task too.
```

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
flume workflow show NAME                         # a workflow's text, the same way, also one not chosen
flume workflow show NAME --step STEP             # only the instructions of one step
flume workflow show NAME --template PART         # only the template it uses for a part
flume guide NAME --layers                        # a guide, with the file each section came from
flume task template PART --layers                # a part's template, from the chosen workflow
flume guide NAME --layers --json                 # the sections as JSON, each with its sources
flume guide NAME                                 # a guide as an agent would get it (needs the daemon)
```

`--layers` and `flume workflow` read the files, so they need no daemon. A layer error prints its file, line and heading and exits 1.

## Workflows

A workspace can hold several workflows, and `flume.yaml` says which one a project's tasks follow. Flume ships
three, usable by name everywhere with nothing copied: `standard` (the default), `light` and `none`.

```sh
flume workflow                    # the chosen and the available workflows (--json too)
flume workflow --project web      # another project's
```

Its column KINDS names the kinds that `flume.yaml` gives each workflow; it is left out when no kind
has one.

`flume workflow show NAME` prints a workflow's merged text. It is for writing and checking workflows:
an agent gets its workflow with its task.

### Choosing

In `flume.yaml` (top of the tasks repo), for the workspace and, if it differs, for a project:

```yaml
dir: flume
workflows:
  default: [standard, light]     # the first is the default, which new tasks follow
  kinds: { bug: light, research: none }   # one workflow for a kind, instead of the default
projects:
  web:
    url: git@example.com:web.git
    workflows:
      default: [light]           # replaces the workspace's default list for web
      kinds: { bug: standard }   # only for bugs: web's research tasks still follow none
```

A task follows the first there is of: the workflow chosen for the task itself; the one for its kind,
the project's, then the workspace's; the first of the `default` list that applies; `standard`. The
kinds are feature, bug, chore, docs and research: an epic has no workflow. `flume help tasks` says
how to choose a workflow for one task, and until when.

Commit `flume.yaml` yourself and run `flume check`: it reports a name that is no workflow and a kind
that does not exist. A task cannot be claimed or assigned for the first time while the workflow it
would follow is such a name, or while `workflows` has a wrong kind or is not in this form.

### Changing a workflow or writing one

A workflow is the folder `workflows/<name>/` with a `workflow.md` in it: the text an agent gets with a task. Any
layer (a pack, `workspace/` or `projects/<project>/`) may have the folder, holding only what it
changes; the `workflow.md` files are layered by heading like any document. To change one section of
`light` for a project, write `projects/<project>/workflows/light/workflow.md`:

```markdown
# Flume workflow

## Working a task @append

Ask the human to review the change before you close the task.
```

The built-in workflows all have the H1 `# Flume workflow`. A new name (say `review`) is a new
workflow with whatever H1 you give it; its lowest `workflow.md` starts with front matter holding
`name` (equal to the folder name) and `description`:

```markdown
---
name: review
description: a review before a task is closed
---

# Review
```

A file that only changes a lower layer's workflow needs no front matter. To replace a built-in
workflow outright, tag its H1: `# Flume workflow @replace`.

### Steps

A workflow with no steps is text only (`standard`, `none`). One with steps (`light`) has, beside
`workflow.md`, which an agent gets once with the task it claims, not again at every step:

```
workflows/<name>/workflow.yaml          the steps
workflows/<name>/instructions/<step>.md what an agent is told at that step
workflows/<name>/templates/<part>.md    optional: a template for a part a step writes
```

```yaml
steps:
  proposal: { writes: [body] }
  design: { needs: [proposal], writes: [design] }
  specs: { needs: [proposal], writes: [spec] }
  code: { needs: [design, specs] }
```

`needs` lists the steps immediately before a step, `writes` the parts it writes; leave out what is
empty. `design` and `specs` here are a branch: whoever completes `proposal` may choose with
`--next`, else the first in the file comes first. Completing the last step closes the task.

A task gets its workflow, and its first step if the workflow has steps, when it is first claimed or
assigned, and keeps them when its kind or `flume.yaml` changes. `flume task claim ID` prints the text of
`workflow.md` and then the step: its instructions, then each part to write and its template, then how
to end it. `flume task step ID` prints the same at any time, as for an agent that was assigned the
task or restarted. Completing a step or sending it back prints only the step that comes next. So
instructions say only what to do in the step; they name no next step, as flume works that out.
An agent that sends back a task another agent holds has it from then on, which is printed after the
step, and assigns it on with `flume task assign ID NAME`, without `--force`. A task that is the
human's stays as it is, also when they have lent it, and a question to the human stays open.
A template not in the workflow's folder is taken from the shared `templates/<part>.md`.

To change one part, put only that file in the folder of a higher layer. Instructions and templates
merge by heading: `projects/<project>/workflows/light/instructions/code.md`:

```markdown
# Code @append

Run `npm test` before you complete the step.
```

A higher `workflow.yaml` replaces the whole `steps` map. `flume check` reports a `workflow.yaml`
not in this form, a step in `needs` that does not exist, steps that need each other in a circle, a
step with no instructions, and instructions for no step.

Before 0.36.0 the files were `workflows/<name>.md`, and `workflow.md` in a layer for `standard`.
`flume serve` moves them; `flume check` reports any that turn up later, such as from a merge.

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
