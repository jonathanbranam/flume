# Intent: workspaces

A workspace is the set of repositories one person works on together with flume, on one computer: the flume root, which holds flume's own files, and the projects it manages.

This is the layout of a workspace of several repositories, flume's main use. A single repository that holds its own flume files is also used; how it fits is ticket fl-tf7c.

## i-65b3 A workspace is one folder, so it is the agents' scope

The workspace is one folder on disk. It holds `.flume/`, flume's local settings (the daemon's address and which repository is the flume root, kept out of git), and the repositories of the workspace beside each other. Agents are best launched from the workspace folder and told which project they work on.

Why: a Claude Code agent works within the folder it is launched in, and a sandbox may hold it strictly to that folder. With every repository of the workspace inside that one folder, everything the agent may read and edit is in its scope: it finds the repositories by looking around the folder, not by searching the disk, and meets far fewer permission prompts and odd behaviours. This, not the human's convenience, is why flume is strict about the layout. Machine-local settings must not travel with a clone.

## i-b03a The workspace folder is never tracked in git

The workspace folder is not a git repository, and its repositories are not submodules of one. Only the flume root and the projects inside it are git repositories.

Why: tracking the workspace breaks things either way it is done. Submodules check out a bare commit, not a branch, and don't expect their branch to change, while work on a project changes branches all the time (pull requests, worktrees); the parent recording which commit each project is on means nothing for this work. A workspace repository that git-ignores its project folders nests repositories: tools that search up for the enclosing repository get confused, and tools that honour .gitignore (ripgrep, fd, fzf, likely Claude Code) then ignore every file in the projects. (A read-only reference repository is a different case: fl-7gay.)

## i-7685 The flume root is a repository the workspace names

Flume's files (tasks, workflow, roles, guides, templates, packs and the list of projects) live in one git repository, the flume root, which the workspace's settings name. It is the harness the agents work in, not a project's documentation or context repository (fl-84w9).

Why: everything that instructs and records the work is in one repo, in git, readable without flume (P6), and kept apart from the code and docs it is about.

## i-0b9b Projects are repositories beside the root

Each project is its own git repository in the workspace folder, beside the flume root, and listed by name in the root. A context or docs repository is an ordinary project (fl-84w9).

Why: flume adds nothing to a project's own repository, so an existing project joins a workspace unchanged.

## i-c1be Each project in a workspace can work its own way

The projects of one workspace can be very different: a frontend, a backend, a documentation repository, a library shared by several systems; in different languages and frameworks, with different architectures, responsibilities and security needs. Each project can have its own workflow, roles, agents and guides. What projects share can be set once for the whole workspace, and each project can add to it, change it or replace it entirely.

Why: this is why related projects are gathered in a workspace instead of forced into one way of working. A public-facing UI or API must guard against attacks that an internal nightly batch job never sees; a Java service, a Python library and a React app need different guides; a docs repository needs a different workflow from the code.

## i-4e1a What every agent is told is apart from the workflow

Instructions meant for every agent (how to use flume, what the workspace is, what the project asks) are documents of their own, not part of a workflow. Changing or replacing a project's workflow leaves them in place. Nothing is private: a project can override any of them.

Why: a project that replaced its workflow also lost every workspace-wide line, so its agents never saw them (the human's work case, fl-apm6). The human, 2026-12-08: "I actually don't like having anything private, basically."

## i-6c44 Choosing a workflow is apart from writing one

A workspace holds several named workflows. Which of them a project's tasks follow is configuration, kept separate from the
workflow files: a list of names, the first the default, and a workflow for any kind of task that needs its own, set for the
workspace and replaceable by a project.

Why: a project's tasks can follow a different workflow without redefining or overlaying one. The human, 2026-12-08: "the
workflow defaults have to be in a config that lives separate from the workflow"; and, approving the design (fl-apm6):
"yes, build it".

## i-d9d9 Agents' tools and permissions fit their project and role

The agents of one workspace can work under different constraints, set by their project and role. A capability most agents are kept from can be given to the agents of the one project that needs it, and the instructions for using it are given only to those agents. A constraint can be stated in an agent's instructions (Claude Code's auto mode honours a stated "not allowed"); enforcing tool access is a possibility for later.

Why: a secure setup gives each agent only what its work needs. For example, browser use can be off for most agents, while a frontend project has an agent that drives a browser (with Playwright or similar) to verify its work and take screenshots.

## i-b231 An agent and a task usually belong to one project

An agent generally works on a single project. A task can be assigned to a project, and then follows that project's workflow and rules.

Why: each project works its own way (i-c1be), so the work in it, and the agent doing it, follow that project's way.

## i-bc68 Work can span the projects of a workspace

Work that touches several projects can be planned and done in one workspace: a task with no project can cover work across projects, tasks can come in pairs (a frontend and a backend implementation), and a task in one project can depend on a task in another. Agents can make coordinated changes across projects, or at least create the tasks and the dependencies between them.

Why: changes often cross project lines in a set order: a library must change before a deployment can use it, and an API before the frontend that calls it.

## i-c81d The root rebuilds the workspace

Cloning the flume root from its URL is enough to rebuild the whole workspace on a new computer: the root lists every project and where to clone it from.

Why: the root is the one repository that describes the workspace; the folder and its local settings are made again, not copied.

## i-6f6c Every command finds the root the same way from anywhere in the workspace

Every flume command, and the daemon, finds the workspace and its flume root the same way from any folder inside the workspace: the workspace folder, the flume root, any project repository, and any folder below each. It then sees the same files and gives the same answer, whichever of these folders it runs in.

Why: agents work in their project's repository, not in the root, and the human runs commands from wherever they are. A command that finds the root only from inside it silently drops the workspace's and projects' files (bug fl-87ym).

## i-91f1 The documented layout is the tested layout

The layout described here is the one flume's specs and tests are written against: each command that finds the root has scenarios run from each kind of folder in a workspace laid out this way.

Why: tests whose fixtures put the current folder at the flume root could never catch fl-87ym; only the layout users have can.

## i-4c52 Flume keeps the tasks repo's remote up to date

What is committed in the tasks repo reaches its remote within minutes, without anyone asking. The human can turn this off. When it cannot be done, work goes on, flume keeps trying, and the human is told if it lasts. A new workspace whose one repository also holds a project's code starts with this turned off, when flume can tell.

Why: the remote is the backup of all the work and its history, and what rebuilds the workspace elsewhere (i-c81d); a push someone must remember gets forgotten. Networks and logins fail now and then, so a failure must be neither an interruption nor a secret.

## i-0619 Flume leaves git conflicts to the human

When the tasks repo and its remote have gone different ways, flume tells the human and changes neither. It never overwrites the remote's history and never combines the two by itself.

Why: the tasks repo is the record of the work (P6). Combining two versions takes judgement, and a wrong automatic choice could lose work without anyone noticing (P2).

## i-af37 The tasks repo has one branch, and flume knows which

The tasks repo's record is kept on one branch. The workspace can say which, as it can for each project; when it does not, it is the repository's own default branch, or main when that is not known.

Why: every project can already name its branch, and the tasks repo could not. Flume must know the branch to push the right one, and to notice work that is being recorded somewhere else.

## i-48be The computer's own settings live in the workspace folder, outside git

The workspace folder's `.flume/config.yaml` holds what belongs to this computer and this copy of the workspace:
which repository is the flume root, and values that may differ from one computer to the next, such as the daemon's
port, the address the human opens the UI at, whether the daemon pushes, and how many agents may run. It is never
in git and never travels with a clone: a new computer writes its own.

Why: these values are true of one machine, not of the work. Free ports vary between machines, each machine has its
own host name, and what one machine may do another may not. A value carried in git would be wrong on the next
computer that clones the root.

## i-6093 What the work needs is configured in the flume root, in git

Settings that describe the work and how it is done, and are the same on every computer, live in the flume root and
are kept in git: the projects and where to clone them from, the workflows and which project follows which, packs,
roles and guides. The test for a new setting: if it would be the same on another computer that clones the root, it
goes in the root; if it could differ, it goes in `.flume/config.yaml` (i-48be).

Why: the root is the record (P6) and rebuilds the workspace on a new computer (i-c81d), so what the work depends on
must travel with it and keep its history.

## i-0c53 Any computer may run many flumes, so each one is sparing

Each workspace runs its own flume, and any computer, a slow one too, may run many of them at once. So flume is sparing in all
it does, and above all in what it repeats. A flume that nobody is using does close to nothing. Looking at processes, watching
files and reading a repository cost about the same for one agent, page or changed file as for many, and nothing flume does
sets itself off again. Work stops when what it was for is gone. What flume makes for its own use, it removes when it is done
with it.

Why: the human runs many flumes at once, so a small cost in each adds up. In the tools they used before, the trouble came
again and again from work that repeats or piles up: looking at processes too often, watching files, and temporary files and
builds left behind.

## i-2902 A change to a task is recorded whole, or not at all

When flume says that it changed a task, the change is in the files and committed. When it cannot commit the change, it puts the
files back as they were, says that nothing was changed and why, and tells nobody of the change; the same command can then be given
again. Another git command that is at work in the tasks repo for a moment is not a failure: flume waits for it briefly. An edit
somebody made by hand and did not commit is never lost by this. If flume cannot put the files back, it names those that are still
changed. Renaming a task's folder is the exception: it touches many files, so flume does not undo it, but names every path that is
not committed.

Why: an agent or the human who is told that a command failed acts as if nothing had happened. When half of it did happen, giving the
command again can be refused, those who should hear of it never do, and the uncommitted files stand in the way of other work later.
