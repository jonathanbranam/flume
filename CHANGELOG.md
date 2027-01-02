# Changelog

## Unreleased

## 0.62.1 - 2027-01-02

- Fixed: a change to a task that git refuses to commit is put back, nobody is notified, and the command can be given again; flume first waits about a second for other git commands. Restart each workspace's flume serve after updating (m2fg)

## 0.62.0 - 2027-01-02

- Added: in the web UI, answer a request on the page Waiting on you, under the text it is about: approve, approve with comments, or send comments only; also from your other devices, once you have set a login and logged in there; the page also lists the agents that have not read your answer yet, and why (ze2a)
- Changed: flume task return needs --answer when the human was asked for anything but input or action: --answer approved, --answer approved-with-comments or --answer comments (not approved), and the agent's notification says which it was; a workspace's own workflows, roles and guides that show flume task return ID --consent "..." have to add it; an answer that cannot be committed changes nothing, so that the request still waits. Restart each workspace's flume serve after updating (ze2a)

## 0.61.0 - 2027-01-02

- Changed: with agents: managed, flume ends an agent (stop, done, restart) by telling its Claude Code to end and types nothing into its pane for it, so the size of the pane and vim's modes no longer matter; where the pane is too small to show the whole input line, a flexible agent is ended, and one that keeps its place only once flume can see the line (flume agent list says "not ended yet" and why in NOTE); flume's own restart at a high context leaves an agent alone that has ended meanwhile, and is given up when its context starts anew. Restart each workspace's flume serve after updating (x8xw)
- Fixed: stop, done and restart no longer hang at "Background work is running" when an agent keeps a wait running in the background, so notify_through_inbox is no longer needed for them; and an agent that was ended and launched again by hand at once can be ended again right away (x8xw)

## 0.60.0 - 2027-01-02

- Added: flume tells an agent when something happens that concerns its work (a task that comes to it or is answered, a comment, a blocker that is gone, an agent it started that did not start, ended or stopped), keeps each notification until the agent has read it (flume agent notifications read, list, wait), can wake an idle agent, and shows the human what stays unread for long; see flume help notifications (4e5c)
- Changed: context notices and the request for a handover note are notifications and are no longer typed into the agent's pane. Before the update, with agents: managed, put notify_through_inbox: true into .flume/config.yaml and only then restart each workspace's flume serve: for now flume cannot end an agent that keeps a wait running in the background, and it then hangs at a question in its pane (flume help notifications says what to do) (4e5c)

## 0.59.0 - 2027-01-02

- Added: in the web UI, the page Waiting on you shows every request that waits on you, in all projects, with the text it is about; an answered one goes away by itself (umn9)
- Added: in the web UI, every page has the link Waiting at the top, with the number of requests that wait on you (umn9)
- Fixed: in the web UI, a file or folder that you reach by back after loading the page again follows changes too (umn9)

## 0.58.4 - 2027-01-02

- Changed: starting an agent asks once which agents run, however many there are (e5mr)

## 0.58.3 - 2027-01-02

- Fixed: a suggestion of Claude Code's in an agent's input line no longer keeps flume from stopping, ending, restarting or notifying the agent when the cursor stands on its first letter (qssc)

## 0.58.2 - 2027-01-02

- Fixed: flume help install points to package.json and package-lock.json for the packages it installs, in place of a list that had fallen behind (26k8)

## 0.58.1 - 2027-01-02

- Fixed: when flume agent stop could not end an agent, flume agent list says so and why in NOTE, until the agent has ended; the reason is no longer shown for an agent that has ended (k8yw)
- Fixed: flume agent stop during a restart ends the restart too, so the agent does not come back, and flume agent restart right after a stop brings the agent back (k8yw)

## 0.58.0 - 2027-01-02

- Added: in the web UI, an open file or folder shows changes by itself within a few seconds, and what you are reading stays in place (bnkg)
- Added: in the web UI, the last text of an open file that was deleted or moved stays, under a line that says it is gone (bnkg)

## 0.57.0 - 2027-01-02

- Changed: agents_max counts only the agents that run, so more may run under the same number than before, and flume agent start fills empty panes in every window with agents before it opens one; restart each workspace's flume serve after updating (ypqk)
- Added: flexible agents (--flexible with flume agent and flume agent stage), which may come back in any pane, and flume agent done --handover --wait, which ends an agent once its note is written and returns when its place is free (ypqk)

## 0.56.0 - 2027-01-02

- Changed: task IDs in task.yaml are always in double quotes, so other YAML readers take none for a number; flume serve migrates the files: first commit open changes and stop every flume serve on the tasks repo (49jt)

## 0.55.0 - 2027-01-02

- Fixed: a plan may open with text before its first group, such as "Governed by:"; flume task next prints it with every group, and prints no comments (dxsa)
- Fixed: marking a plan item done or skipped changes only that item; comments and blank lines stay, and no title is added (dxsa)

## 0.54.2 - 2027-01-02

- Internal: the check fails when two intent items have the same ID, and the list of intent IDs kept by hand is gone (tkeu)

## 0.54.1 - 2027-01-02

- Fixed: in the web UI, going through the links at the top of a task's page with the Tab key no longer scrolls the page, and shows the whole of each link (w84n)

## 0.54.0 - 2027-01-02

- Changed: in the web UI, a page's title starts with what sets it apart: a task's page has the part and the task's title, any other page its own name and its folder's or project's (pfcg)

## 0.53.0 - 2027-01-02

- Changed: an agent that asks the human (flume task ask ID human) gives a question and --document NAME, with --heading TEXT for the part to look at, or --standalone; a workspace's own texts that show the old form have to be changed by hand (64pz)
- Added: flume task requests and flume task show print the whole request that waits on the human, with the address that opens the document and whether it changed since; the recorded answer names what it was about (64pz)

## 0.52.2 - 2027-01-02

- Internal: the check fails when an acceptance scenario has no test (szbs)

## 0.52.1 - 2027-01-02

- Fixed: flume help install no longer tells users to check out release tags, which do not exist, or says that an update builds and pushes nothing (eb3w)
- Fixed: the first steps in README.md now also build the web UI, with npm run build (eb3w)

## 0.52.0 - 2027-01-02

- Added: in the web UI, a line that stays at the top of a task's pages links to each of its parts (yqzt)
- Added: in the web UI, Prev and Next above and below a file lead to the files before and after it in its folder (yqzt)

## 0.51.0 - 2027-01-02

- Changed: an agent that sends back a task another agent holds has it from then on and assigns it on without --force; a task that is the human's stays theirs, and a question to the human stays open (e2ej)
- Changed: an agent of another project can no longer send a task back when that would make it the task's holder or owner (e2ej)

## 0.50.0 - 2027-01-02

- Added: an agent puts a task at any step, or closes one with steps left, with the human's words: --consent "TEXT" on flume task step go and flume task close (rm5v)
- Added: flume tells every agent to ask the human once, on the task, and that an answer recorded there counts for every agent; a running agent gets this at its next start (rm5v)

## 0.49.1 - 2027-01-01

- Internal: the spec of flume agent list and show names every value of LIVE: yes, no, unknown and, in the list's table, done (eds4)

## 0.49.0 - 2027-01-01

- Changed: the web UI opens a document or folder of a large repository about as fast as one of a small repository, and search and Recently changed no longer hold up flume serve (dmqu)
- Changed: flume serve starts far fewer processes to watch its agents, and looks less and less often while it waits for one, so a notice or /exit may be typed up to 10 s after the agent's turn ends; restart each workspace's flume serve after updating (dmqu)

## 0.48.2 - 2027-01-01

- Fixed: a task that has started can no longer be made an epic, which took it out of its workflow's steps; make a new epic instead, and close the task as dropped if it is no longer needed (b9tp)

## 0.48.1 - 2027-01-01

- Internal: the test of the commands' help checks a handful of commands and no longer times out on a busy computer (9bn7)

## 0.48.0 - 2027-01-01

- Fixed: an agent the human has answered returns the task lent to them, with their words: flume task return ID --consent "TEXT"; flume's help, messages, workflows and roles tell agents to do this (h7d9)

## 0.47.1 - 2027-01-01

- Fixed: what flume types to an agent arrives whole also when its input line was left in vim's NORMAL or VISUAL mode; when the line does not take it, flume serve says so (8psb)

## 0.47.0 - 2027-01-01

- Changed: the web UI leaves files and folders whose name starts with a dot out of folder pages, search and Recently changed; their address and links to them still open them (gc3z)

## 0.46.1 - 2027-01-01

- Changed: flume's commands start faster, through a cache in ~/.cache/flume that can be deleted at any time (2j3f)

## 0.46.0 - 2027-01-01

- Changed: flume agent start and restart bring an agent back in its own pane whatever its label says, else in a free or new pane among the agents' panes; a new window opens only when those windows are full (jbzp)
- Changed: flume agent restart leaves the agent running when it is known that it could not start again, and flume agent list shows in a new column, NOTE, why a restart failed; restart each workspace's flume serve after updating (jbzp)

## 0.45.0 - 2027-01-01

- Added: a login for the web UI on your other devices: set one username and password with `flume ui hash-password <username> >> .flume/.env`; each device then logs in once before it is shown anything, and this computer needs no login (htdj)
- Added: flume serve and flume doctor say when no login is set, or what is wrong with it; until you set one, reading from your other devices works as before (htdj)

## 0.44.4 - 2027-01-01

- Internal: the tests of agent sessions no longer fail now and then on a busy computer, when one test's agent was held up by the test before (g7ry)

## 0.44.3 - 2027-01-01

- Internal: the old bridle tickets are closed in docs/tickets/resolved/, and each says which flume task took it over or why it was closed (u5ry)

## 0.44.2 - 2027-01-01

- Internal: the release notes for developers say that a change that followed the process lands without the human's approval (77ef)

## 0.44.1 - 2027-01-01

- Internal: the architecture page now describes the web UI as showing documents, not tasks (r236)

## 0.44.0 - 2027-01-01

- Added: workflows.kinds in flume.yaml names a workflow for a kind of task, such as bug: light, for the workspace or a project; flume workflow and flume check cover it (h8ty)
- Added: choose one task's workflow with flume task new --workflow or flume task update ID workflow NAME; once the task has started, an agent needs the human's approval (--consent); flume task show says what it follows (h8ty)

## 0.43.3 - 2027-01-01

- Fixed: An agent that runs flume agent start, stop, restart or done, or flume prime, without --name acts on itself or gets its own text, whatever its tmux pane's label says (rxtd)

## 0.43.2 - 2027-01-01

- Fixed: flume types to an agent only once its turn is over, and no longer takes Claude Code's own hint in the input line for text you typed; when it cannot tell, it types nothing and flume serve says why (jyje)

## 0.43.1 - 2027-01-01

- Fixed: flume agent labels a tmux pane, and records it, only when it is launched at that pane's own terminal and no other agent runs there; otherwise it leaves the label alone and says why (8ess)
- Internal: flume's tests reach no real tmux pane, agent, daemon or workspace, wherever they are run (8ess)

## 0.43.0 - 2027-01-01

- Fixed: The limit agents_max, flume agent list and flume agent prune keep to the workspace's own agents; flume agent list --all-workspaces, new, shows every agent on the computer with its workspace; restart each workspace's flume serve after updating (ascq)

## 0.42.0 - 2027-01-01

- Fixed: A workspace's flume serve watches, notifies, restarts and types to its own workspace's agents only, and flume agent start, stop, restart, done, stage and remove refuse an agent of another workspace, naming it; restart each workspace's flume serve after updating (jvx5)

## 0.41.2 - 2027-01-01

- Internal: flume's changes are landed and released from its own workspace, and bridle no longer writes to main (v29j)

## 0.41.1 - 2027-01-01

- Internal: two tests no longer fail at random when a task's ID looks like a number, such as 6646 (3cdn)

## 0.41.0 - 2027-01-01

- Added: flume workflow show NAME prints a workflow's text and the file each part came from, for writing and checking workflows; --step and --template show only one step's instructions or one template (f53y)
- Changed: agents get a workflow with the task they take, not at startup: flume task claim and flume task step print its text, also for a workflow with no steps (f53y)
- Changed: flume tells every agent when to make a task: for a change to a project's code, or when the human asks; if you chose none so that agents work without tasks, say so in workspace.md (f53y)
- Changed: move any rule in your workflow that applies before there is a task to project.md or workspace.md; {name} and {project} in a workflow.md are now printed as written (f53y)
- Internal: the tests no longer use the real home folder (fl-p4qx)

## 0.40.1 - 2026-12-31

- Fixed: a command that changes things no longer uses an agent's saved project that flume.yaml does not list; use --project or --workspace (fl-7kng)

## 0.40.0 - 2026-12-31

- Changed: light has a design step, and light and standard have a fuller proposal template; standard no longer reads a shared templates/body.md overlay; a light body overlay now starts with # Proposal (fl-t7ny)
- Changed: for each light task already past proposal, run `flume task step go ID STEP` once, STEP being its current step, so it is not sent to design later (fl-t7ny)

## 0.39.1 - 2026-12-30

- Fixed: flume check reports a workflow folder that has no workflow.md, and flume --help says flume takes a task through declared steps (fl-nhgj)

## 0.39.0 - 2026-12-30

- Added: light has the steps proposal, plan, code and land, with instructions and templates; agents are told to discuss a task on the task and how to end a step; flume help layers and usage cover steps (fl-2a6n)
- Added: a task is at a step of its workflow: flume task step shows it, and step complete, back and go (the human) move it with a comment; the last step closes the task, and an agent cannot close it as done before that (fl-whhc)
- Added: a workflow can declare its steps in workflow.yaml, with instructions for each step and templates of its own; flume check reports mistakes in them (fl-fa59)
- Changed: a workflow is a folder (workflows/NAME/workflow.md) and flume workflow install is gone; flume serve migrates the files: stop every flume serve on the tasks repo and commit first (fl-cq5g)

## 0.35.0 - 2026-12-21

- Added: web pages to read the workspace's documents, made for a phone; after a pull run `npm ci --omit=dev` then `npm run build` (fl-hpcm)

## 0.34.0 - 2026-12-21

- Added: flume ui link prints a file's or folder's web UI address for you; flume serve and doctor say how to reach the UI; see flume help web (fl-zudr)

## 0.33.0 - 2026-12-21

- Added: flume serve serves the workspace's documents read-only; ui_url and daemon_port in .flume/config.yaml open them to your own network (fl-vfyf)

## 0.32.0 - 2026-12-21

- Added: `flume agent roles` lists the roles a project can use and the layers each comes from (fl-qnvy)

## 0.31.2 - 2026-12-14

- Fixed: agents are told about handover notes: the orientation names `flume agent handover write`, the first context notice names it, and writing a note prints its first line (fl-968z)

## 0.31.1 - 2026-12-14

- Switching agent management off now also cancels typing the daemon had already queued (a context notice waiting for a turn to end, the automatic restart): nothing is typed and the daemon logs what it dropped (fl-rnbb)
- Version 0.31.1 for fl-rnbb (fl-ptgp)

## 0.31.0 - 2026-12-14

- Added: `flume task claim` and `assign` warn on standard error when a task in blocked-by is still open; the task is still taken (fl-rb2j)

## 0.30.0 - 2026-12-12

- Changed: **after this update `flume serve` STARTS TO PUSH THE TASKS REPO** to its remote `origin`, at start and every 5 minutes. **In a one-repo workspace add `push_tasks_repo: false` to `.flume/config.yaml` BEFORE you update**, or unfinished code is published and builds may start (`flume help workspace`) (fl-ecce)
- Added: the daemon's push never pulls or forces; `flume status` says how pushing stands, your commands warn of a conflict, the wrong branch or an hour of failures, and `flume.yaml` may name the tasks repo's `branch` (fl-ecce)

## 0.29.5 - 2026-12-12

- Internal: vitest runs at most 6 test workers, so `just check` passes on a busy machine (fl-mhjm)

## 0.29.4 - 2026-12-12

- Internal: rule `settings-read-true`: a configuration setting reads in the true sense (`push_tasks_repo: true`, never a `no_` or `disable_` name), defaults to the behaviour most people want, and a number's name carries its unit (fl-fj2c)

## 0.29.3 - 2026-12-12

- Internal: the version and git code shared by the CLI, the daemon and migrations moved to `core/` (fl-te76)

## 0.29.2 - 2026-12-12

- Internal: intent and provenance are captured as flume is built: rule `intent-as-we-build`, the ticket's Intent, Provenance and Acceptance tests sections, and the reading step in `read-the-principles` (fl-9v4u)

## 0.29.1 - 2026-12-12

- Changed: `flume check` no longer reports a folder in `tasks/open` or `tasks/resolved` as an old layout; it reports it as a folder that is not a task (fl-5y6b)
- Changed: a `## Using flume` section in a `workflow.md` overlay is no longer read as part of `orientation.md`; it is now a layer error that stops `flume prime` and `flume agent`. Before updating, run `flume check` on the old version, and if it names such a file, move the section to an `orientation.md` beside it (H1 `# Using flume`, sub-headings one level up) (fl-5y6b)

## 0.29.0 - 2026-12-12

- Added: `flume task update <id> area|slug|project <value>` renames or moves the task's folder, and an epic's tasks follow the epic; `[[links]]` in `roadmap.md` and the tasks' Markdown files follow in the same commit, refused while such a file has uncommitted changes. `flume task list` has an AREA column and `--area` (fl-rpz9)
- Changed: task folders are named `<area>-<epic>-<slug>-<id>` and sit in `projects/<project>/tasks/`; `flume task new` needs `--area` or `--parent`, and takes `--slug` (fl-rpz9)
- Changed: the first `flume serve` migrates the files: it moves and renames every task folder, with area `misc` until you set one. Before it, merge your other branches into main, stop every `flume serve` on the tasks repo and commit open changes (`flume help workspace`) (fl-rpz9)
- Fixed: closing a task whose folder was never committed moved it and then failed with a git error (fl-rpz9)
- Fixed: `flume task update` with the value a field already has failed with a git error (fl-rpz9)

## 0.28.0 - 2026-12-12

- Added: `flume serve` migrates the tasks repo's files to a new form, once, as one commit, recorded in `migrations.yaml`; other commands refuse files in another form. Before the first `flume serve` after updating, stop every `flume serve` on the tasks repo, commit open changes and be on the main branch (`flume help workspace`) (fl-n7wu)
- Added: the first migration, task-owner, writes `owner` into every task that has an assignee and no owner; flume no longer reads such a task as owned by its assignee, and `flume check` reports it (fl-n7wu)

## 0.27.0 - 2026-12-12

- Added: a task has an owner and an assignee; `flume task ask <id> <name> --for <what> ["details"]` lends it (the owner stays, "waiting on" is the assignee, for input, decision, review, validation or action) and `flume task return <id> "<result>"` gives it back to the owner, with `task list` showing "human, for decision" and an OWNER column, `--json` carrying owner and asked_for, and the agents' text and help teaching both (fl-jde4)
- Added: `flume agent start --task` now makes the started agent the task's owner and assignee once it has started, after the rules of `task assign` are checked, and `flume agent remove` counts an owner who lent its task as busy (fl-jde4)

## 0.26.0 - 2026-12-12

- Added: `flume task new "<title>" --assignee <name>` creates the task already held by that name (an agent, or `human`), in one commit with its history reading create then assign; the same name rule and project rule as `task assign`, and a refused name creates nothing (fl-xwns)

## 0.25.0 - 2026-12-12

- Changed: `flume statusline` prints agent, model, context (percent and tokens), 5h and 7d usage, folder (the repository's name), branch and cost, leaving out any part with no data (fl-76qk)

## 0.24.0 - 2026-12-12

- Added: `flume doctor` tests which capabilities work in this environment or sandbox (node and git, the daemon, files, tmux, the agent's name, session ID and transcript), one line each with what flume loses; run it in your shell and as an agent. Each run is saved as `environment/<time>-<shell|agent>.yaml` in the tasks repo; `flume doctor --last` prints the latest of each (fl-hjfb)

## 0.23.0 - 2026-12-12

- Added: `flume agent done` ends a finished agent (its pane stays open) and it stops counting toward the new cap `agents_max` (default 12) on `agent start` (fl-g8xa)
- Added: under `agents: managed`, `flume agent start --name N --task <id>` (or `--epic`) launches a staged agent into a tmux pane flume picks: an idle shell pane or room in a window of the task's epic (6-up, tiled), else a new window (fl-g8xa)

## 0.22.0 - 2026-12-12

- Added: flume saves the Claude model an agent is launched with (`--model` on `flume agent` and `flume agent stage`, before or after `--`) and uses it again on every launch, including `agent start` and `agent restart`; `agent show` and `agent list --json` hold `model` (fl-878v)

## 0.21.0 - 2026-12-12

- Added: where `flume statusline` cannot be installed, the daemon learns a running agent's context from its Claude Code session transcript (the session ID comes with its flume commands), so the handover notices and restart work there too (fl-2b5x)

## 0.20.2 - 2026-12-10

- Changed: `flume help bug` template starts a report as `drafted` and its note names every status (drafted, submitted, accepted, fixed, verified, dropped) with what sets it, and how to close a resolved report (commit the final status, then git rm in a separate commit) (fl-2ht9)

## 0.20.1 - 2026-12-09

- Fixed: `flume pack install <source>` with no path takes `--json` (one JSON array of path, name, version and description, as the list shows them), as every list does (fl-xty7)

## 0.20.0 - 2026-12-09

- Added: `flume agent stage --name <name> [--project] [--role] (<prompt> | --file <path|->)` pre-registers an agent and a staged first prompt without launching it (`--clear` removes it; refused while the agent is live or unknown); `flume agent --name <name>` with no prompt then uses it once, before the handover note, and `agent show` / `list --json` carry `staged_prompt` (fl-dbja)

## 0.19.0 - 2026-12-09

- Added: built-in pack `coordinator` (`flume pack install --builtin coordinator`) with the coordinator and worker roles, so `flume prime --role coordinator` works without writing roles/coordinator.md (fl-dqab)

## 0.18.1 - 2026-12-09

- Fixed: agent liveness is live, not live or unknown: when ps cannot run (a sandbox) `agent list/show` say `unknown`, `agent remove` refuses it like a live agent (--force overrides) and `agent prune` skips it and says how many; remove and prune go through the daemon, so they work from a sandboxed session, and a filesystem error is one line, not a stack trace (fl-6wzr)

## 0.18.0 - 2026-12-09

- Added: `flume agent remove <name>` (deletes an agent's entry and handover note; refused naming --force when the agent is live or holds an open task) and `flume agent prune` (removes every idle entry; --older-than, --dry-run, --json) (fl-fcut)

## 0.17.0 - 2026-12-09

- Added: `flume help workspace` and `flume help tasks` topics (a task's life moved out of usage, which now has a daemon table, roles, agent names and a shorter text; topics stay within 150 lines and 8 KB), and the help of check, guide, task new and task update and of agents says the current rules, with agents expected to be launched from the workspace folder (best practice, not required) (fl-a7xr)
- Fixed: stale help lines: usage's `flume serve stop` and which commands are human-only, setup's claim about which commands use the daemon, the `check` description, the not-set-up text of `flume prime` (which now says `flume init --root` for a folder of repos and no longer opens with "the workflow text is missing") (fl-a7xr)

## 0.16.0 - 2026-12-09

- Changed: an agent can claim (or assign to itself) only a task of its own registered project, or a task with no project; a task of another project is refused with exit 1 and a message to start an agent in that project (flume agent --project). An agent with no project takes only workspace tasks. --force does not bypass it; the human is never refused (fl-k52d)

## 0.15.0 - 2026-12-09

- Added: named workflows: flume ships standard, light and none by name, a workflows/NAME.md in any layer changes or adds one, and workflows: { default: [...] } in flume.yaml (workspace, or per project) chooses what flume prime gives; flume workflow shows the choice and flume check flags unknown names. With nothing configured, and for existing workflow.md files, nothing changes (fl-kpsq)

## 0.14.0 - 2026-12-09

- Changed: flume prime gives each document its own element: flume_orientation (new orientation.md, the "Using flume" section moved out of the workflow), workspace (new workspace.md, empty until you write it), project, workflow and role_instructions, so replacing a workflow no longer drops what every agent is told. A workflow.md overlay of "## Using flume" still applies, now to orientation.md, and flume check asks you to move it (fl-apm6)

## 0.13.0 - 2026-12-08

- Added: flume task list --blocked-by lists what a task blocks, task close names the open tasks it blocks and --unblock removes it from them, task list and show mark resolved blockers, and the help says blocked-by and related are not enforced (fl-ccuh)

## 0.12.1 - 2026-12-08

- Fixed: wiki links in task bodies, comments and other task files are no longer checked as task links, so flume check and flume task new with --related or --blocked-by accept links to any page; roadmap.md links are still checked (fl-a8cq)

## 0.12.0 - 2026-12-08

- Changed: every Markdown file flume composes has one H1 at the top and no skipped heading level: a new body.md starts with # <title>, comments.md with # Comments and ## entries (older ### entries stay), a handover note with # Handover for <agent>, a marked plan keeps its title; retitling updates the body's H1; flume check reports body.md or comments.md that break this (fl-y725)

## 0.11.0 - 2026-12-08

- Added: every command with a project scope works on the current folder's project (prime, guide, task new/list/template, pack, workflow install, agent launch and list), takes --project from anywhere (an unknown project exits 1), --all-projects on the lists and --workspace on the commands that change things; the tmux pane's name no longer picks a project (fl-r868)

## 0.10.2 - 2026-12-08

- Fixed: flume guide list lists the guides, as flume guide does; a guide that is not found says so by name and points to flume guide list; flume check reports a guide named list (fl-cgzk)

## 0.10.1 - 2026-12-08

- Fixed: an agent holding a task can hand it on to the human or another agent with flume task assign, without --force; --force is needed only when someone else holds it (fl-7jzk)

## 0.10.0 - 2026-12-08

- Added: flume help packs explains what a pack is, how to list, install, update, remove, enable and disable packs, and how to write and publish one; flume pack --help points to it (fl-xgyb)

## 0.9.0 - 2026-12-08

- Added: flume help layers explains the layers, merging and tags, how to check your files, and how to write a guide step by step; flume guide --help points to it (fl-8nn4)

## 0.8.0 - 2026-12-08

- Added: flume serve prints its version line (as flume --version prints it) before the address line, so the human sees which flume the daemon runs; waiters read the address from the line starting http:// (fl-z257)

## 0.7.0 - 2026-12-07

- Changed: task list has a PROJECT column and, in a project's folder, lists only that project's tasks; --project and --all-projects choose from any folder (fl-zc33)

## 0.6.0 - 2026-12-07

- Changed: list commands print a header row and space-aligned columns instead of tab-separated rows, and take --no-header; parse --json, not the text (fl-gk9s)

## 0.5.6 - 2026-12-07

- Fixed: a roadmap link written with a task's ID now says which link to write; flume help usage explains the link form, and task --json output (task new too) has name, the file name to link (fl-73y2)
- Internal: docs/release.md shows the Fixed: prefix on the example bullet and says why it stays (release drops the headings); .gitignore ignores .bridle/check.log and .bridle/check.exit (fl-ewyn)
- Internal: every test suite gets a 30 s timeout from one place (vitest.config.ts) instead of only the task-cli suites, so the CLI and daemon suites no longer time out at 5 s under load (fl-natq)
- Internal: tests and specs now run every command group from the sibling project repo and the workspace folder in the documented layout, on a shared fixture, and the layout specs point at the root requirement (fl-cdea)
- Internal: docs/release.md: CHANGELOG lines go under a ### Added, Changed, Fixed or Internal heading inside Unreleased, with an example; release flattens them (fl-d5cx)

## 0.5.5 - 2026-12-07

- Reading piped standard input no longer fails now and then with EAGAIN (task new, task write, task comment, agent handover write, statusline); a real read failure is an error with exit 1 and no usage text (fl-ydw3)

## 0.5.4 - 2026-12-07

- Fixed: flume init inside a workspace now refuses instead of making a nested one, and flume serve there names the workspace folder to run it in (fl-twyb)

## 0.5.3 - 2026-12-07

- Fixed: every command finds the same workspace (the nearest .flume, never the home folder's); outside one, check, roadmap check, --layers and the daemon commands now stop with "no flume workspace here" instead of reading the current folder or another workspace (fl-m5j7)

## 0.5.2 - 2026-12-07

- Fixed: agent start and restart --new-window open the window in the folder the agent was launched from, not the workspace folder (fl-dsny)

## 0.5.1 - 2026-12-07

- Fixed: prime --layers, guide --layers, task template --layers, check and roadmap check find the workspace and project overlays from any folder in the workspace, not only inside the tasks repo (fl-87ym)

## 0.5.0 - 2026-12-07

- Changed: flume stop, flume bug and flume preview are now flume serve stop, flume help bug and --layers on prime, guide and task template; flume help changelog is new (fl-fbg6)

## 0.4.0 - 2026-12-07

- Fixed: flume status shows the daemon's version and commit, and any command warns on stderr when the daemon is from another flume; flume bug adds a daemon field (fl-vdds)
- Internal: fresh IDs for two duplicated packs spec scenarios (fl-pyjm)

## 0.3.1 - 2026-12-06

- Fixed: flume prime and flume agent with a role that has no file now stop with flume: no role NAME (exit 1) instead of silently going without it; tests and intent confirm an enabled pack's guides, roles, templates and workflow files are found by every command (fl-jjhh)
- Internal: packs intent and provenance in docs/intent/packs.md (fl-hevg)

## 0.3.0 - 2026-12-06

- Added: built-in pack vitest: one-time Vitest setup to skip agent worktree tests under .claude/ and the Node 25+ localStorage fix (fl-srjf)

## 0.2.0 - 2026-12-06

- Added: `flume pack install`, `update` and `remove`: packs from a git URL, a folder or flume's built-in packs, with confirmation or `--force` (fl-z6bp)

## 0.1.0 - 2026-12-06

- Added: packs as layers: `packs/` folders and `packs.yaml` in the workspace and project layers, merged between base, workspace and project, with `flume pack list`, `enable` and `disable` (fl-j4dn)

## 0.0.12 - 2026-12-06

- Changed: the changelog has a dated section per version with short user-facing lines (fl-z2t6)

## 0.0.11 - 2026-12-06

- Fixed: `flume bug` prints the template with front matter on top, and says that the project filing the issue owns the file and updates it from this changelog (fl-ubb3)

## 0.0.10 - 2026-12-06

- Fixed: `flume check` gives a clear message for an empty or nameless guide front matter, and `flume help usage` documents the fields (fl-xsdn)

## 0.0.9 - 2026-12-06

- Added: with `agents: managed`, agents register with Remote Control by default; set `remote_control: false` in `.flume/config.yaml` to turn it off (fl-x95s)

## 0.0.8 - 2026-12-06

- Fixed: `flume agent handover show` only reads the note; it no longer marks it read (fl-c64j)

## 0.0.7 - 2026-12-06

- Added: `flume agent restart` asks the agent for a handover note first when there is none unread; `--no-handover` skips that (fl-3ubu)

## 0.0.6 - 2026-12-06

- Fixed: `flume agent list` LIVE comes from the launcher's process, so an agent whose pane shows `node` is no longer reported as not running (fl-jhcr)

## 0.0.5 - 2026-12-06

- Added: `flume statusline` reports an agent's context use to the daemon; `flume agent list` shows it, and a handover is requested at 200k and a restart at 250k (fl-22rj)

## 0.0.4 - 2026-12-06

- Added: opt-in agent management (`agents: managed` in `.flume/config.yaml`): `flume agent start`, `stop` and `restart` drive the agent's tmux pane (fl-kwv4)

## 0.0.3 - 2026-12-05

- Added: handover notes: `flume agent handover write|show|mark` keeps one note per agent, read once at launch (fl-b6z4)

## 0.0.2 - 2026-12-04

- Added: `flume task close` on an epic with an open child is refused and names the children to close first (fl-na9m)
- Changed: `flume agent list` LIVE is `yes`, `no` or `other`, and taking over a different pane prints a note (fl-7zar)

## 0.0.1 - 2026-11-16

- Added: tasks as plain files (`flume task new|show|list|update|comment|close|reopen`), a daemon you start with `flume serve`, `flume init`, `flume check`, `flume roadmap`, `flume bug` (fl-w89j, fl-jc84)
- Added: `flume agent` and `flume prime` start Claude Code as a named agent with a layered workflow, roles and guides; `flume workflow install`, `flume preview`, `flume help` (fl-mv4r, fl-q6cm, fl-vpvk, fl-u725)
- Added: task history, resolution (`close --dropped REASON`), projects as names and `flume project clone`, `--json` on the commands that print data (fl-eg2q, fl-ws3h, fl-gr36)
- Fixed: the daemon refuses requests with a foreign Host or Origin header, and `flume agent` refuses unsafe names (fl-gnef, fl-wryg)
