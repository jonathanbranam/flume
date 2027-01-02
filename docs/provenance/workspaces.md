
# Provenance: workspaces

Where each intent item in [workspaces](../intent/workspaces.md) came from. For reference only. Written for fl-fhay, after bug fl-87ym; the human's words verbatim.

## Scope

- 2026-12-07 (fl-87ym, to the aide): "I don't understand how this bug exists. It leads me to have a lot of doubt about our current testing scenario, and we should have clear intent and provenance files documenting this and specifications that govern this."
- 2026-12-07 (fl-fhay, to the advisor), asked whether the one-repo setup stays with fl-tf7c: "yes I still have single-repo setups they just aren't my workhorses". From fl-tf7c's ask: "The workspace is the workhorse: it is fine if the current version supports only the workspace."
- 2026-12-07 (fl-fhay, to the advisor), asked whether naming the root after the workspace (`raft-flume`; also floated: RAFT Yard, RAFT HQ, fl-84w9) belongs in the intent: "no".

## i-65b3 A workspace is one folder, so it is the agents' scope

- 2026-12-07 (fl-fhay, to the advisor, dictated): "There is one very significant reason why workspaces are organized the way they are, aside from convenience in putting them all in the same folder. The overriding reason for this is because of how Claude Code agents work. When you launch a Claude Code agent, particularly within a highly sandboxed environment, they are intended and constrained to edit files within that folder structure."
- Same message: "Generally, I recommend launching agents from the workspace root and then telling them which project they're working on. That way, agents are implicitly given an understanding that everything checked out in that folder, or all the files within that folder, are part of this agent's workspace."
- Same message: "This cuts down dramatically on the number of permission prompts and questions and strange behaviors. We can have strict permissions if we want in an enterprise sandbox: Claude only edits files that are rooted from the folder in which Claude is launched. This also helps Claude look around. It'll look at the folders that exist within that root, that workspace root, and not have to search across the hard drive for folders or get checkouts or get clones that exist elsewhere."
- Same message: "I think it's also very convenient for the human as well, but humans could tolerate various different setups. The nature of an agentic coding agent, their sandbox, and their scope is really the primary reason we're choosing and being strict about this layout."
- docs/flume.md (the human's description of flume): "The expected use case is for a single person working on a single workspace on a single computer (one file system)."
- Already the documented setup (flume help setup): `flume init` creates `.flume/` in the workspace, git-ignored, holding the daemon's address and the task root.

## i-b03a The workspace folder is never tracked in git

- 2026-12-07 (fl-fhay, to the advisor, dictated): "And another important fact that we're saying here is that the workspace root is never tracked in Git. Now, I've been through this a number of times. I've tried it both ways. I want this tracked in the provenance file. The workspace root should never be tracked in Git, and maybe that intent should also be added, but it breaks many, many things if you try to track the workspace root in Git."
- Same message, on submodules: "One approach would be that the workspace root is a Git repo and all the projects are submodules, and this has some significant downsides with how submodules work: They, by default, check out bare head references. They don't actually check out branches, so then you have to go in and do the branch management yourself. They don't really expect you to change branches when you're working on them, but when we do PRs, we're constantly changing branches. The way that Git tracks the submodules to the parent is just kind of irrelevant for everything. If I'm working on a specific branch in a specific repo, there's no reason that that submodule should be on the branch if somebody else were to check this out or anything like that." And: "They just really don't work well. Additionally, work trees on submodules is a nightmare, so there are lots and lots of reasons why we don't use submodules for these repos."
- Same message: "Now, a submodule could work for a reference repo, but that's a different situation here. That's not what Flume is primarily concerned with."
- Same message, on a workspace repo that ignores its project folders: "The other approach you could use with tracking the workspace is to make the workspace repo a Git repo and then git ignore all the subfolders, all the project folders that are also Git repos, but this also does not work. Basically, many tools will search up for the root Git repo and make decisions based on it, and those tend to get confused when Git repos are nested." And: "The other problem is that Ripgrep, fd, FZF (fuzzy find), and various tools (and more and more every day) honor the .gitignore files. I think Claude Code also honors .gitignore files. What happens is, all of a sudden, you can't search for anything in any of your project repos because those tools search up the directory tree. They don't honor the Git repo boundaries, and they then ignore every file in your repository."

## i-7685 The flume root is a repository the workspace names

- docs/flume.md: "Flume keeps its files (tasks, workflows, configuration) in a repository the user chooses".
- 2026-12-07 (fl-84w9, to advisor/context): "I think what we're resolving here is that a context repo is distinct from the Flume HQ, whatever we're calling it, Flume Yard. I think that's the decision for this ticket."

## i-0b9b Projects are repositories beside the root

- docs/flume.md: "a project is a single git repository; a workspace is a collection of related projects."
- 2026-12-07 (fl-84w9): "For the first decision level, we don't have to treat them specially. Just treat them as any other Flume project".
- The RAFT bug report (fl-87ym, mailed by the human) describes this layout: the workspace folder with `.flume/config.yaml` naming `raft-flume`, and the project repo `raft-payment-fraud-parity` beside it.

## i-c1be Each project in a workspace can work its own way

- 2026-12-07 (fl-fhay, to the advisor, dictated): "I would say an additional item would be that we expect different projects may have different workflows. That goes beyond just workflows as well. Different projects in the same workspace may have: distinct workflows, distinct agents, agent roles, distinct guides, responsibility for very different things, a different architecture"
- Same message: "There may be a frontend works project in the workspace and a backend project in the workspace. Another project might be a documentation repo. Another one might be a library. In my situation, we have a library or two that are shared between a training and serving environment, or we might have a library that's used by multiple, deployed in a batch or in a real-time context, both."
- Same message: "Another example would be that security requirements are very different between a backend system that has no exposure to end users (where we don't have to worry about input sanitation and we don't have to worry about DDoS attacks) and a front-facing UI or a public-facing API, which could be exposed to many different kinds of attacks." And: "For example, a batch nightly job that's internal, completely on our own hardware or our own cloud, has very different security exposure and needs than a front-facing UI or a public-facing API."
- Same message: "Similarly, the same workspace may have a Java project, a Python project, a TypeScript project, a Go project, and a Scala project. Even within TypeScript, we could have Angular or React. We could have different backends, different APIs. That's the reason why we organize things in a workspace. Some types of workflows or guides may be shared among the workspace, but individual projects can fully customize their setup."
- How the sharing and overriding work is the layers intent (fl-e9dc); packs per workspace or project are i-10cf in docs/intent/packs.md.

## i-6c44 Choosing a workflow is apart from writing one

- The human, 2026-12-08: quoted in the item itself.
- The change of words follows from i-ff22 A workflow applies to a task, not to a project; the wording is the advisor's, approved by
  the human the same day.
- The workflow for a kind follows from i-0818 A task's kind chooses its workflow, and a task can choose another; the wording is the advisor's.
- "A project's tasks follow", in place of "a project follows", was approved by the human on f53y, 2026-12-31.

## i-d9d9 Agents' tools and permissions fit their project and role

- 2026-12-07 (fl-fhay, to the advisor, dictated): "And then the projects may have different agents, and the agents may have different constraints on them. For example, we might restrict browser usage for most agents because they don't need it and we want to keep a secure system. But for a frontend project, we want to have an agent that knows how to work a browser, uses Playwright or whatever to use the browser, verify, and take screenshots. We want specific agents to be responsible for that."
- Related future plan: role-specific agent settings overridable per project, fl-2fde.
- 2026-12-07 (fl-fhay, to the advisor, dictated), after the advisor noted that flume does not restrict tool access: "you're right: it doesn't. But if I write into an agent's instructions, like "you are not allowed to use the browser," then that can be something that Auto Mode will react to and refuse browser access controls."
- Same message: "Yes, on the one hand, we don't have tool use restriction. I guess Bridle does. I'm not totally sure, but I've been down this with Bridle already, where specifically browser access was not allowed. I'm not sure the exact state of that within Bridle, exactly how it's implemented, but it would be at least a possibility for the future of Flume."
- Same message: "In any case, whether or not we're restricting tool use, the instructions for that, or at least the instructions for how to do those things, would only be given to a frontend agent."

## i-b231 An agent and a task usually belong to one project

- 2026-12-07 (fl-fhay, to the advisor, dictated): "What I was going to say also was that, generally, we expect agents to work on a single project. Tasks can be assigned to a project and then would follow that project's workflow and rules."
- Today (checked by the advisor, 2026-12-07): a task has an optional project field (design/specs/task-files.md); an agent's workflow and project text come from its own project at prime; a plan's Guide lines are checked against the task's project.

## i-bc68 Work can span the projects of a workspace

- 2026-12-07 (fl-fhay, to the advisor, dictated): "We can also have pairs of tasks that would do a frontend and a backend implementation. I believe we should also be able to have tasks that span work projects within a workspace. I believe that's supported with a task that has no project specified."
- Same message: "Anyway, I'm not sure if that's fully implemented, but it is possible for agents to make coordinated changes between multiple projects, or to at least create tasks and task dependencies between multiple projects. That's also important. We need to make a change to a library before a Fargate deployment can make use of it, or we may want to make a change to the API before the frontend is updated."
- Today (checked by the advisor, 2026-12-07): tasks of all projects share one folder, so blocked_by and related can name a task of any project; a task with no project is allowed and is listed outside any project's folder (cli spec, flume task list).

## i-c81d The root rebuilds the workspace

- Already the documented behaviour (flume help setup): `flume clone <git-url>` "clones the tasks repo, runs init, and clones each project listed in its flume.yaml." No separate decision by the human; recorded here as part of the layout for review.

## i-6f6c Every command finds the root the same way from anywhere in the workspace

- flume help usage: "Run commands from any folder inside the workspace." Quoted by the human's bug report (fl-87ym) as the expected behaviour.
- 2026-12-07 (fl-87ym): the bug report, and the human's words above under Scope.
- The fl-xxrv audit found the lookups disagreeing beyond fl-87ym (fl-m5j7, fl-twyb, fl-dsny).

## i-91f1 The documented layout is the tested layout

- 2026-12-07 (fl-87ym): "It leads me to have a lot of doubt about our current testing scenario". The fl-xxrv audit found almost every test fixture put the workspace, the root and the current folder in one folder; fixed by fl-cdea.

## i-4c52 Flume keeps the tasks repo's remote up to date

Ticket fl-ecce.

- The human, 2026-12-12 (to the aide, dictated): "I think the daemon, the Flume serve, should always push that repo, and it could pull as well. It doesn't really matter. I think it could pull. What we need is some default behavior with pushing and pulling that repo, and then some configuration to control that, to turn it off if I need to turn it off for some reason."
- Same message: "I don't see any reason for the daemon not to push in most cases, because even at work, the daemon should most likely be able to push. There are times when maybe the network's down, or I occasionally have authentication errors, so it needs to be designed intelligently."
- Same message: "I want that in most cases there should be automatic pushing, and I hate to push for every commit. It seems like a waste of network resources and whatnot. There should be at least some sort of 1-minute or 5-minute debounced pushing".
- Rejected: a push for each commit (the human, above). Pulling too, for now: the human had no strong view, and it only matters with two computers.
- The human, 2026-12-12 (to the advisor, verbatim), on the setting: "configuration flags should be set to read from the true sense wherever possible, not be double negatives. Generally, it should say something like: the daemon pushes the flume repo, and it should default to yes or true."
- The advisor's proposal, not the human's words: a new workspace of one repository, which also holds a project's code, starts with it turned off.
- The human, 2026-12-12 (to the aide, verbatim), on adding "when flume can tell", so that pushing starts on for `flume init --root` on a code repo new to flume: "I'm having trouble thinking through this problem in my head, so I think I'm fine with your recommendation, which is A." Rejected: starting with pushing off for every `--root` setup, real tasks repos included.
- Before this, flume never pushed (docs/help/setup.md).

## i-0619 Flume leaves git conflicts to the human

Ticket fl-ecce.

- The human, 2026-12-12 (to the aide, dictated): "That's obviously going to bring up the issue of potential conflicts, which we'll have to handle somehow. At a minimum, I think for those conflicts, we should just try to push, and if there are conflicts, then somehow we notify the human."
- Rejected: force-pushing, and merging or rebasing automatically (the aide's suggestion, on this ticket).

## i-af37 The tasks repo has one branch, and flume knows which

Ticket fl-ecce.

- The human, 2026-12-12 (to the advisor, verbatim): "we might as well, for the tasks for our other projects in Flume, record the branch, but for the tasks repo, we don't. Let's go ahead and add that to this ticket as well. I forget how the default should be. If you can read the default branch, it's the default branch, or it should just be `main` unless specified as something else."
- The advisor's proposal, not the human's words: when another branch is checked out, flume keeps working, pushes nothing from it and tells the human.

## i-48be The computer's own settings live in the workspace folder, outside git

Ticket fl-yatv; shared with i-6093.

The human, 2026-12-21 (to the advisor, verbatim), on where `ui_url` and `daemon_port` go: "right, I think
.flume/config.yaml is better b/c of these reasons. Can we add an intent explaining what this file is used for and
why config lives there and then another intent describing what config should go in the git repo?" And: "REasoning
here: free ports vary between machines".

The reasons the human agreed with (advisor, 2026-12-21): they describe this computer, not the work (its tailnet name,
a port free of the other workspaces on it); i-65b3 says machine-local settings must not travel with a clone; and
i-c81d rebuilds a workspace on a new computer from the root, which would carry the old machine's address.

Rejected: `ui_url` and `daemon_port` in the flume root's `flume.yaml`, in git (the advisor's draft).

## i-6093 What the work needs is configured in the flume root, in git

Ticket fl-yatv. See i-48be above.

## i-0c53 Any computer may run many flumes, so each one is sparing

Task dmqu.

- The human, 2026-12-31, on bnkg: "it needs to be efficient b/c many UIs will run on the same under-powered machine.", and: "I mean, many instances of 'flume serve' may be running on the same computer."
- The human, 2026-12-31, on this task: "yes we want to be sure the flume ui is efficient, we should file a ticket to ensure that we are not abusing system calls like 'git ls-files' in loops or on page loads excessively."
- The human, 2027-01-01 (to ui-advisor), asked whether this covers the whole daemon or only what the UI does, with the whole daemon recommended: "DMQU can probably go ahead. That seems fine as well".
- The human, 2027-01-01 (to ui-advisor), on this item, before its present wording: "this is maybe just a general principle or an intent that any computer will be running many instances of flume serve, and so they should be efficient in what they do. I think that's just a general rule. If we need to specify it as an intent, that sounds good. Mostly, I'm just concerned about things that have the potential for looping issues and processes. We've run into a lot of these with bridle as well: running `ps` too much to look at processes has been a problem repeatedly. Watching files on disk has been a problem. Builds: building up temporary resources, node modules, or temporary builds, those have been a problem. Those aren't specifically flume problems, but they're related to how flume is used."
- The tools are bridle and meta-notes-ui. What happened in meta-notes-ui was traced by its aide; the account is in this task's comments.
- The human, 2027-01-01 (to ui-advisor), asked to approve the item in its present wording: "Yes, I approve all four of these, along with your notes here."
- Rejected: covering only what the UI does, as the background work runs in every daemon, with or without a page open.
- Rejected: a principle in docs/principles.md (the human named both). It says what must hold of flume as it runs, which is what intent is for; the principles are the few rules for every decision.

## i-2902 A change to a task is recorded whole, or not at all

Task m2fg.

- The human, 2026-12-31 (to flume-dispatcher), verbatim: "please record any issues with flume during our work as new tasks and send them to @general-advisor agent for follow up". umn9-review and ze2a-design found the gap on 2027-01-01.
- The human, 2027-01-01 (to flume-dispatcher), asked "Do you approve the proposal for m2fg, that flume retries a failed commit and otherwise puts the files back?": "Yes".
- general-advisor's proposal, not the human's words: that it is an item of its own, and that nobody is told of a change that was not recorded. The latter follows from the review of 4e5c, which saw that a change whose commit failed notified nobody, also when the command was given again.
- Rejected: leaving the change in the files and committing it later. Until then the command would have failed and the change would stand.
- Rejected: going back to the last commit. A file can hold an edit somebody made by hand, which would be lost.
- Rejected: undoing a rename too. It was decided on fl-rpz9 that its message names what is not committed.
