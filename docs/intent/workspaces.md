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

## i-c81d The root rebuilds the workspace

Cloning the flume root from its URL is enough to rebuild the whole workspace on a new computer: the root lists every project and where to clone it from.

Why: the root is the one repository that describes the workspace; the folder and its local settings are made again, not copied.

## i-6f6c Every command finds the root the same way from anywhere in the workspace

Every flume command, and the daemon, finds the workspace and its flume root the same way from any folder inside the workspace: the workspace folder, the flume root, any project repository, and any folder below each. It then sees the same files and gives the same answer, whichever of these folders it runs in.

Why: agents work in their project's repository, not in the root, and the human runs commands from wherever they are. A command that finds the root only from inside it silently drops the workspace's and projects' files (bug fl-87ym).

## i-91f1 The documented layout is the tested layout

The layout described here is the one flume's specs and tests are written against: each command that finds the root has scenarios run from each kind of folder in a workspace laid out this way.

Why: tests whose fixtures put the current folder at the flume root could never catch fl-87ym; only the layout users have can.
