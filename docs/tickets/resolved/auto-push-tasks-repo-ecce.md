---
id: fl-ecce
title: "Tasks repo: the daemon pushes it automatically, debounced, with a setting to turn it off"
kind: feature
created: 2026-12-12
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: [fl-te76]
related: [fl-ha37, fl-g4yx]
resolved: 2026-12-12T17:04:05Z
---

## The ask

The flume daemon (`flume serve`) pushes the flume tasks repo (the "flume yard" of each project) to its remote by itself, by default.

- Pushes are debounced, not one per commit: something like 1 or 5 minutes.
- Configuration can turn it off.
- It copes with the network being down and with occasional authentication errors.
- On a conflict, at a minimum: it tries to push, and if there are conflicts it notifies the human.
- It could pull as well; the human has no strong view on that. Whatever is chosen, pushing and pulling have a defined default behaviour.

## Design

### What flume does

- **Every 5 minutes, and once when it starts, the daemon looks whether the tasks repo has commits its remote lacks, and pushes them if so.** All commits of those minutes go in one push. It pushes whatever is committed, the human's own commits included; it never commits anything for the sake of pushing.
- It pushes the tasks branch (below) to the branch of the same name on `origin`, and no other branch. With no remote it pushes nothing, and that is not an error.
- **Every failure is handled the same way**: the commits stay local, nothing else is affected, and the next look tries again. So a network that comes back, or a conflict the human has resolved, needs no restart and no command.
- **It never pulls, merges, rebases or force-pushes.**
- A push never asks for a password or passphrase, and one that hangs is ended after a minute. Other requests to the daemon are served while a push runs.

### The tasks branch

- `flume.yaml` may name the tasks repo's own branch, as it already may for each project: `branch: main` at the top level, beside `dir`.
- Without it, the tasks branch is the remote's default branch, as the clone on disk knows it (no network call); when that cannot be read, `main`.
- `flume clone` checks out the tasks branch when `flume.yaml` names one.
- **When another branch is checked out**, flume works as it does today and commits there, but pushes nothing from it. `flume status` says so, and the human is told at once, as for a conflict: the work is going where nobody looks for it. With pushing off there is no such warning: in a one-repo layout, changing branches is normal.

### What the human sees

- `flume status` has a line for pushing: when it last pushed; or how many commits wait and why; or that it is off, or that there is nowhere to push. `--json` has the same facts.
- A problem is also printed in the `flume serve` pane once when it starts and once when it is over, not at each try.
- **A conflict** (the remote has commits this computer does not) and **the wrong branch** are told at once. **A network or authentication failure** is told only after an hour, as those usually pass.
- Being told means: a one-line warning on every flume command the human runs until it is resolved, with the reason and what to do. Agents do not get the warning: git conflicts in the tasks repo are the human's.

### The setting

- `push_tasks_repo: true` in the workspace's `.flume/config.yaml`, beside the daemon's other settings: the daemon pushes the tasks repo. `false` turns it off. It is per computer.
- **The default is true**, in every layout, when the line is missing.
- `flume init` writes the line, so that the setting is seen without reading the help: `true`, or `false` when the tasks repo is also a project's code repo (the one-repo layout), where a push would publish unfinished code and may start builds. Init says which it wrote. Flume can tell when the repo is the workspace folder itself, or when an existing `flume.yaml` lists no projects (as after `flume clone` of such a repo). It cannot tell for `flume init --root` on a code repo with no `flume.yaml` yet: there it writes `true`.
- A one-repo workspace made before this has no line, so it starts to push after the update. The changelog and the help say to add `push_tasks_repo: false` there first.

### Also changes

- `docs/architecture.md`, which says flume never pushes: the daemon pushes the tasks repo, and only that. The human's word on this ticket is the confirmation.
- The same statement in the help pages (setup) and in the assumptions of the api spec. Installing a pack still pushes nothing.
- The changelog says loudly that after the update flume starts to push, and how to turn it off.

### Not in this ticket

- Pulling. Added when someone works on one tasks repo from two computers.
- Pushing or pulling the projects' own repos (fl-ha37).
- A setting for the 5 minutes.

---

## Intent

Area: workspaces. Approved by the human, 2026-12-12 (quoted in the Discussion).

Touches: i-7685 (the flume root is a repository the workspace names), i-c81d (the root rebuilds the workspace).

### New: i-4c52 Flume keeps the tasks repo's remote up to date

What is committed in the tasks repo reaches its remote within minutes, without anyone asking. The human can turn this off. When it cannot be done, work goes on, flume keeps trying, and the human is told if it lasts. A new workspace whose one repository also holds a project's code starts with this turned off, when flume can tell.

Why: the remote is the backup of all the work and its history, and what rebuilds the workspace elsewhere (i-c81d); a push someone must remember gets forgotten. Networks and logins fail now and then, so a failure must be neither an interruption nor a secret.

### New: i-0619 Flume leaves git conflicts to the human

When the tasks repo and its remote have gone different ways, flume tells the human and changes neither. It never overwrites the remote's history and never combines the two by itself.

Why: the tasks repo is the record of the work (P6). Combining two versions takes judgement, and a wrong automatic choice could lose work without anyone noticing (P2).

### New: i-af37 The tasks repo has one branch, and flume knows which

The tasks repo's record is kept on one branch. The workspace can say which, as it can for each project; when it does not, it is the repository's own default branch, or main when that is not known.

Why: every project can already name its branch, and the tasks repo could not. Flume must know the branch to push the right one, and to notice work that is being recorded somewhere else.

---

## Provenance

### i-4c52

- The human, 2026-12-12 (to the aide, dictated): "I think the daemon, the Flume serve, should always push that repo, and it could pull as well. It doesn't really matter. I think it could pull. What we need is some default behavior with pushing and pulling that repo, and then some configuration to control that, to turn it off if I need to turn it off for some reason."
- Same message: "I don't see any reason for the daemon not to push in most cases, because even at work, the daemon should most likely be able to push. There are times when maybe the network's down, or I occasionally have authentication errors, so it needs to be designed intelligently."
- Same message: "I want that in most cases there should be automatic pushing, and I hate to push for every commit. It seems like a waste of network resources and whatnot. There should be at least some sort of 1-minute or 5-minute debounced pushing".
- Rejected: a push for each commit (the human, above). Pulling too, for now: the human had no strong view, and it only matters with two computers.
- The human, 2026-12-12 (to the advisor, verbatim), on the setting: "configuration flags should be set to read from the true sense wherever possible, not be double negatives. Generally, it should say something like: the daemon pushes the flume repo, and it should default to yes or true."
- The advisor's proposal, not the human's words: a new workspace of one repository, which also holds a project's code, starts with it turned off.
- The human, 2026-12-12 (to the aide, verbatim), on adding "when flume can tell", so that pushing starts on for `flume init --root` on a code repo new to flume: "I'm having trouble thinking through this problem in my head, so I think I'm fine with your recommendation, which is A." Rejected: starting with pushing off for every `--root` setup, real tasks repos included.
- Before this, flume never pushed (docs/help/setup.md).

### i-0619

- The human, 2026-12-12 (to the aide, dictated): "That's obviously going to bring up the issue of potential conflicts, which we'll have to handle somehow. At a minimum, I think for those conflicts, we should just try to push, and if there are conflicts, then somehow we notify the human."
- Rejected: force-pushing, and merging or rebasing automatically (the aide's suggestion, on this ticket).

### i-af37

- The human, 2026-12-12 (to the advisor, verbatim): "we might as well, for the tasks for our other projects in Flume, record the branch, but for the tasks repo, we don't. Let's go ahead and add that to this ticket as well. I forget how the default should be. If you can read the default branch, it's the default branch, or it should just be `main` unless specified as something else."
- The advisor's proposal, not the human's words: when another branch is checked out, flume keeps working, pushes nothing from it and tells the human.

---

## Acceptance tests

i-4c52:

1. Given a tasks repo with a remote and a running daemon, when several tasks are created, then within the interval the remote has all those commits, and it received them in one push.
2. Given commits made by hand in the tasks repo while the daemon was stopped, when the daemon starts, then the remote gets them.
3. Given push_tasks_repo is false, when a task is created, then the remote does not change, and flume status says pushing is off.
4. Given a workspace with no push_tasks_repo line, when a task is created, then the remote gets the commit. Given a new workspace, when flume init is run, then the line is there: true for a tasks repo of its own, false when it is also a project's code repo.
5. Given a tasks repo with no remote, when a task is created, then the command succeeds, with no warning.
6. Given a remote that cannot be reached, when a task is created, then the command succeeds at its usual speed, and flume status says how many commits wait and why; when the remote can be reached again, they arrive without anyone doing anything.
7. Given a remote that has been out of reach for over an hour, when the human runs a flume command, then it prints one warning line; when an agent runs it, it does not.

i-0619:

8. Given the remote has a commit this computer lacks, when the daemon tries to push, then neither the remote nor the local branch changes, and the next command the human runs prints a warning that says so and what to do.
9. Given that conflict, when the human has merged the remote's commits, then the daemon pushes the result by itself and the warning is gone.

i-af37:

10. Given flume.yaml names the branch work, when that branch is checked out and a task is created, then the remote's branch work gets the commit and its other branches do not change.
11. Given flume.yaml names no branch and the remote's default branch is trunk, when a task is created on trunk, then the remote's trunk gets the commit.
12. Given neither a named branch nor a known default, when a task is created on main, then the remote's main gets the commit.
13. Given a branch other than the tasks branch is checked out, when a task is created, then the command succeeds, nothing on the remote changes, and the next command the human runs prints a warning naming both branches.
14. Given a tasks repo whose flume.yaml names the branch work, when flume clone is run with its URL, then the tasks repo is on the branch work.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-12 (to the aide, verbatim): "there's another issue with push and pull, get push and pull, that I had overlooked, and that's for the Flume tasks repo itself, the Flume yard, whatever we're calling it for each project.

I think the daemon, the Flume serve, should always push that repo, and it could pull as well. It doesn't really matter. I think it could pull. What we need is some default behavior with pushing and pulling that repo, and then some configuration to control that, to turn it off if I need to turn it off for some reason.

I don't see any reason for the daemon not to push in most cases, because even at work, the daemon should most likely be able to push. There are times when maybe the network's down, or I occasionally have authentication errors, so it needs to be designed intelligently.

Anyway, record this as the ticket, though: I want that in most cases there should be automatic pushing, and I hate to push for every commit. It seems like a waste of network resources and whatnot. There should be at least some sort of 1-minute or 5-minute debounced pushing, I don't know. That's obviously going to bring up the issue of potential conflicts, which we'll have to handle somehow. At a minimum, I think for those conflicts, we should just try to push, and if there are conflicts, then somehow we notify the human."

The human, 2026-12-12 (to the advisor, verbatim), on the three intent items and the design above: "Yes, I approve those intents and the ticket to be worked."
