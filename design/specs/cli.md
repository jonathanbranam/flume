# Command line

The flume command is a thin client of the daemon (see the api spec). It writes no task files itself; only version and check work without the daemon. Ticket: fl-47b8.

Assumptions (recorded on fl-47b8): exit code 0 is success, 1 is a refused or failed request, 2 is wrong usage; errors go to standard error and results to standard output; commands take a bare task ID; the daemon commits each task change in the task root's repository and pushes that repository by itself (see the push spec); the task root may be a separate task repository. Not yet specified (open questions on fl-47b8): prime, guide, rules, step, workflow, roadmap, task start, projects, tmux and agent commands.

## Requirements

### Requirement: Usage errors exit 2  {#r-2faf}
When flume is run with an unknown command, a missing required argument or an unknown option, it SHALL print a usage message to standard error and exit with code 2.

#### Scenario: Unknown command  {#s-2c86}
*Verification*: **executable**
- **GIVEN** any project
- **WHEN** flume frobnicate is run
- **THEN** standard error holds a usage message and the exit code is 2

### Requirement: Every command prints its usage with --help  {#r-7fd1}
When --help (or -h) is given to flume, to any command or to any subcommand, flume SHALL print that command's usage to standard output, do nothing else and exit with code 0; flume help followed by a command, and a subcommand if it has one, SHALL print exactly what --help prints for it. Every command and subcommand listed in the top-level help or in a group's help is covered.

#### Scenario: Help on a command, a group and a subcommand  {#s-1df5}
*Verification*: **executable**
- **GIVEN** any folder with no daemon running
- **WHEN** flume --help is run, and then --help and help are run on a command (serve), on a group of commands (task), on a subcommand (task new) and on a subcommand of a subcommand (agent handover write)
- **THEN** each prints a usage line to standard output, nothing to standard error, exits with code 0, and flume help prints the same text as --help for the same command

### Requirement: Help prints guides  {#r-99ef}
When flume help is run with no argument, flume SHALL print the list of help topics (install, setup, workspace, usage, tasks, notifications, layers, packs, web, bug and changelog), one line each with a one-line summary, and say how to print one, and exit with code 0; when flume help TOPIC is run, flume SHALL print that topic's guide to standard output and exit with code 0; when the argument is neither a topic nor a command, flume SHALL print the topic list to standard error and exit with code 1; and no topic name SHALL be the name of a command. The top-level help SHALL list the help command and say, before the command list, what flume is and that flume help setup is the place to start.

#### Scenario: The topic list  {#s-b8ca}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help is run
- **THEN** standard output names install, setup, workspace, usage, tasks, notifications, layers, packs, web, bug and changelog, each with a summary, and the exit code is 0

#### Scenario: Each topic prints  {#s-71b0}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help install, flume help setup, flume help workspace, flume help usage, flume help tasks, flume help notifications, flume help layers, flume help packs, flume help web, flume help bug and flume help changelog are run
- **THEN** each prints a non-empty guide to standard output, nothing to standard error, and exits with code 0

#### Scenario: An unknown topic  {#s-56a4}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help frobnicate is run
- **THEN** standard output is empty, standard error holds the topic list, and the exit code is 1

#### Scenario: Topics are never commands  {#s-3e8e}
*Verification*: **executable**
- **GIVEN** the commands listed in the top-level help
- **WHEN** each help topic name is compared with them
- **THEN** no topic name is a command name

#### Scenario: The top-level help lists help  {#s-6710}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume --help is run
- **THEN** standard output lists the help command, mentions flume help setup before the command list, and the exit code is 0

### Requirement: help tasks  {#r-e0ed}
When flume help tasks is run, flume SHALL print a guide to standard output and exit with code 0; the guide SHALL name the six kinds (feature, bug, chore, docs, research and epic); SHALL say that a parent must be an epic and that an epic closes only when no child is open; SHALL say that blocked-by and related are recorded and not enforced, and that close with --unblock removes a task from the blocked-by of the tasks it blocks; SHALL name the states open and resolved and the commands close, reopen and assign; SHALL say how a folder is named and that a task needs an area or an epic, to give a slug and to reuse an area in use; SHALL say that area, slug, project and parent rename or move the folder, which links are rewritten and which are not; SHALL say that errors start with "flume:" and that the exit codes are 0, 1 and 2; and SHALL say that --json prints one JSON document.

#### Scenario: The tasks guide names the rules  {#s-c55b}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help tasks is run
- **THEN** standard output holds feature, epic, --area, --slug, _epic, roadmap.md, blocked-by, --unblock, reopen, "flume:" and --json, nothing is written to standard error, and the exit code is 0

### Requirement: help workspace  {#r-be19}
When flume help workspace is run, flume SHALL print a guide to standard output and exit with code 0; the guide SHALL say that the workspace folder is not a git repository and holds a .flume folder; SHALL say that the tasks repo holds flume.yaml, which names the flume root folder and lists the projects; SHALL say that each project is a repository in the workspace folder named after the project; SHALL name the folders tasks, archive/tasks, workspace, projects and agents and the file roadmap.md; SHALL say which files the CLI commits and which the human commits; and SHALL say that agents are expected to be launched from the workspace folder, as best practice and not as a requirement; and SHALL say that flume serve brings the files of the tasks repo to a new form after an update, what to do before it (stop every flume serve on the tasks repo, commit open changes, be on the main branch), how to undo it, and to merge other branches into main before an update that moves task folders, as git can put an edit into the wrong one of two tasks with a file of the same content.

#### Scenario: The workspace guide names the layout  {#s-40c0}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help workspace is run
- **THEN** standard output holds flume.yaml, .flume, archive/tasks, projects/PROJECT/tasks, "other branches", roadmap.md, migrations.yaml, git revert and "best practice", nothing is written to standard error, and the exit code is 0

### Requirement: Help topics stay short  {#r-11ad}
flume SHALL print each help topic in at most 150 lines and 8192 bytes, so that a reader can take it in one go. The changelog topic (the release history) and the layers topic are exempt: layers is longer than the limit and is to be shortened by a change of its own.

#### Scenario: Each short topic fits the limit  {#s-5327}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help is run, and then flume help is run on each topic except changelog and layers
- **THEN** each topic's standard output has at most 150 lines and at most 8192 bytes

### Requirement: Help says where agents are launched  {#r-3709}
Wherever the help shows how to launch an agent, flume SHALL first say that agents are expected to be launched from the workspace folder, presented as best practice and not as a requirement. The guides setup, usage and workspace, and the help of flume agent, SHALL say this.

#### Scenario: The launch advice is in the help  {#s-679e}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help setup, flume help usage, flume help workspace and flume agent --help are run
- **THEN** each holds "launched from the workspace folder" and "best practice", and the exit code is 0

### Requirement: Agent help names the model option  {#r-29ef}
flume agent --help and flume agent stage --help SHALL each list --model and say that flume saves the model and uses it on every launch. Ticket: fl-878v.

#### Scenario: The model option is in the help  {#s-74e3}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume agent --help and flume agent stage --help are run
- **THEN** each holds "--model" and "saved", and the exit code is 0

### Requirement: Agent start and done help  {#r-f8e1}
flume agent start --help SHALL list --task and --epic and say that flume picks a pane for an agent that has none or whose own cannot be used, and name the limit on agents that run (agents_max, 12) and the way out (flume agent done, for a flexible agent); flume agent done --help SHALL say that the agent's pane stays open and its place becomes free, when to use --handover, and what --wait returns; flume agent --help SHALL list done among the commands. Ticket: fl-g8xa.

#### Scenario: The help names start placement and done  {#s-f8e2}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume agent start --help, flume agent done --help and flume agent --help are run
- **THEN** the first holds "--task", "--epic", "agents_max" and "flume agent done" and not "prune", the second holds "stays open", "place", "--handover" and "--wait", the third holds "done", and each exits 0

### Requirement: Command help names the current rules  {#r-9ff2}
flume check --help SHALL say that it validates the task files, workflow files, guides, roadmap and packs; flume guide --help SHALL say that it needs the daemon except with --layers; flume task new --help SHALL list the six task kinds; flume task update --help SHALL say that area, slug, project and parent rename or move the folder, and that a started task cannot become an epic; and the top-level help SHALL name flume help tasks and flume help workspace.

#### Scenario: The help names the rules  {#s-9e63}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume check --help, flume guide --help, flume task new --help, flume task update --help and flume --help are run
- **THEN** check's help holds "workflow files", guide's holds "Needs the daemon", task new's holds "research or epic", task update's holds "renames the folder" and "cannot become an epic", the top-level help holds "flume help tasks" and "flume help workspace", and each exit code is 0

### Requirement: The CLI finds the daemon by walking up  {#r-656f}
When a command needs the daemon, flume SHALL use the address in the FLUME_URL environment variable if set, and otherwise the address in the file .flume/daemon.json of the workspace (the requirement "Every command finds the same workspace"); it SHALL NOT use the daemon of a workspace further up.

#### Scenario: From a folder inside the workspace  {#s-bdbc}
*Verification*: **executable**
- **GIVEN** a daemon running for a workspace folder that holds a subfolder src
- **WHEN** flume status is run inside src
- **THEN** it prints the daemon's address and exits with code 0

#### Scenario: FLUME_URL wins  {#s-fe01}
*Verification*: **executable**
- **GIVEN** a daemon running for a workspace and FLUME_URL set to its address
- **WHEN** flume status is run in a folder outside the workspace
- **THEN** it prints the daemon's address and exits with code 0

### Requirement: Every command finds the same workspace  {#r-dd10}
The workspace of a folder is the nearest folder at or above it that holds a .flume folder, where the home folder's own .flume (the agent registry) never counts. Every command and the daemon SHALL use that workspace; its task root is the root in its .flume/config.yaml, else the main checkout of the git repository it is in, and the flume root is the folder that the dir of the task root's flume.yaml names. When a command that needs a workspace (flume check, roadmap check and show, prime, guide and task template with --layers, guide, task, project, pack, workflow, status, serve, serve stop, agent start, stop, restart, done and handover, ui link) is run outside one, with FLUME_URL unset for a command that asks the daemon, flume SHALL print "flume: no flume workspace here: run flume init first" to standard error, nothing to standard output, exit with code 1, and read no files of the current folder in its place. When flume init is run in the home folder, flume SHALL change nothing, say so on standard error and exit with code 1.

#### Scenario: Outside a workspace  {#s-8c42}
*Verification*: **executable**
- **GIVEN** a folder under the home folder holding flume.yaml and flume/tasks, with no .flume folder above it but the home folder's own, and FLUME_URL unset
- **WHEN** a command that needs a workspace is run in it, in a subfolder of it or in the home folder
- **THEN** standard error is exactly the line "flume: no flume workspace here: run flume init first", standard output is empty and the exit code is 1

#### Scenario: A workspace inside a workspace  {#s-9348}
*Verification*: **executable**
- **GIVEN** a workspace with a running daemon, holding a second workspace whose flume.yaml says dir: work, with no daemon
- **WHEN** flume project list, flume check, flume task list and flume status are run in the second workspace
- **THEN** the first two read the second workspace's task root and its work folder, and the last two report that no daemon is running

#### Scenario: Init in the home folder  {#s-6607}
*Verification*: **executable**
- **GIVEN** the home folder
- **WHEN** flume init --root PATH is run in it
- **THEN** the exit code is 1, standard error names the home folder and no config.yaml is written in the home folder's .flume

### Requirement: The flume root is found the same way from any folder  {#r-6728}
When a command reads the flume root's files itself (flume prime --layers, flume prime --first-prompt --layers, flume guide NAME --layers, flume task template PART --layers, flume check and flume roadmap check), flume SHALL use the task root of the workspace, the same one flume serve uses there. When the workspace has no task root, flume SHALL say so on standard error and exit with code 1. When the root named in config.yaml does not exist, flume SHALL print a message naming it to standard error and exit with code 1. Commands that ask the daemon get the daemon's task root wherever in the workspace they are run.

#### Scenario: The tasks repo  {#s-6132}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in the tasks repo, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: A subfolder of the tasks repo  {#s-51b0}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in a subfolder of the tasks repo, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: A sibling project repo  {#s-a315}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in the sibling project repo, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: A subfolder of a project repo  {#s-05fe}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in a subfolder of the sibling project repo, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: The workspace root  {#s-1a6e}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in the workspace folder, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: A subfolder of the workspace  {#s-576e}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and workspace and proj overlays in the tasks repo, one of each with a bad tag, and a roadmap linking to no task
- **WHEN** in a subfolder of the workspace folder that is in no repository, for project proj, the prime, guide and template commands (with a daemon, and with --layers with none running), flume workflow show standard, flume check and flume roadmap check are run
- **THEN** each prime, guide, template and workflow output holds the workspace and proj overlay text, flume check reports both bad files and flume roadmap check reports the link

#### Scenario: A root that is not there  {#s-6062}
*Verification*: **executable**
- **GIVEN** a workspace whose config.yaml names a folder that does not exist
- **WHEN** flume check, flume roadmap check and flume prime --layers are run in the workspace folder
- **THEN** each prints a message naming that folder to standard error, nothing to standard output, and exits with code 1

### Requirement: Every command group finds the workspace from a sibling repo and the workspace folder  {#r-4222}
When a command of any group (task, pack, project, status, agent handover, agent start, restart and done, init and serve) is run in a sibling project repository or in the workspace folder, flume SHALL find the same workspace and flume root as it does from the tasks repository, and give the same result for the same change.

#### Scenario: Task commands from the sibling repo and the workspace folder  {#s-caf1}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and a running daemon
- **WHEN** flume task new "Probe" is run in the sibling project repo, and then flume task list in the workspace folder
- **THEN** both exit with code 0, the new task's folder is in the flume root of the tasks repo, and the list holds the task's ID

#### Scenario: Pack commands from the sibling repo and the workspace folder  {#s-fa86}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and a local folder holding a pack named cloud with a guide
- **WHEN** flume pack install with that folder, the path ., --force and --workspace is run in the sibling project repo, and then flume pack list in the workspace folder
- **THEN** both exit with code 0, the pack's files are in workspace/packs/cloud of the flume root, and the list holds one line with the layer workspace, the name cloud and the word enabled

#### Scenario: Project commands from the sibling repo and the workspace folder  {#s-9f54}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it and a sibling project repo proj
- **WHEN** flume project list is run in the sibling project repo, and then flume project add other in the workspace folder
- **THEN** the list names proj, the add exits with code 0, and the flume.yaml of the tasks repo names other

#### Scenario: Status from the sibling repo and the workspace folder  {#s-689e}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and a running daemon
- **WHEN** flume status is run in the sibling project repo and in the workspace folder
- **THEN** both exit with code 0 and print the daemon's address and the tasks repo as the root

#### Scenario: Agent handover from the sibling repo and the workspace folder  {#s-ad79}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and a running daemon
- **WHEN** a handover note with the text NEXT STEPS is written on standard input for agent a in the sibling project repo, and then flume agent handover show --name a is run in the workspace folder
- **THEN** both exit with code 0, the note is in agents/a/handover.md of the flume root, and the show prints NEXT STEPS

#### Scenario: Agent start and restart from the sibling repo and the workspace folder  {#s-4d58}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, with no agents line, and a sibling project repo proj
- **WHEN** flume agent start --name a and flume agent restart --name a are run in the sibling project repo and in the workspace folder
- **THEN** each exits with code 1, types nothing into any pane, and its first standard error line is "Sorry, agent session management is not enabled in this workspace."

#### Scenario: Init from the sibling repo and the workspace folder  {#s-6ee0}
*Verification*: **executable**
- **GIVEN** a workspace folder holding a tasks repository and a sibling project repository
- **WHEN** flume init is run in the sibling project repository, and then in the workspace folder
- **THEN** the first exits with code 1 and says "flume: already inside the workspace PATH, nothing set up" naming the workspace folder, the second exits with code 0, and the tasks repository has no new commit

#### Scenario: Serve from the sibling repo and the workspace folder  {#s-d8ef}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo inside it, a sibling project repo proj, and no daemon running
- **WHEN** flume serve is run in the sibling project repo, and then in the workspace folder
- **THEN** the first exits with code 1, standard error is exactly "flume: run flume serve in the workspace folder: PATH" naming the workspace folder, and creates nothing; the second prints an address on its second line and keeps running

### Requirement: Without a daemon, commands say so  {#r-67a9}
When a command needs the daemon and none answers, in a workspace or with FLUME_URL set, flume SHALL print to standard error exactly these two lines: "flume: the flume daemon is not running for this workspace." and "Ask the human to start it: flume serve (in its own pane)." and exit with code 1. flume SHALL NOT start a daemon itself.

#### Scenario: Daemon not running  {#s-41e6}
*Verification*: **executable**
- **GIVEN** a workspace with no daemon running and FLUME_URL unset
- **WHEN** flume task list is run
- **THEN** standard error is exactly the two lines "flume: the flume daemon is not running for this workspace." and "Ask the human to start it: flume serve (in its own pane).", and the exit code is 1

### Requirement: Version prints the version  {#r-5465}
When flume --version is run, it SHALL print the Flume version and git commit on one line to standard output and exit with code 0, without needing the daemon.

#### Scenario: Version offline  {#s-129b}
*Verification*: **executable**
- **GIVEN** no daemon running
- **WHEN** flume --version is run
- **THEN** one non-empty line is printed and the exit code is 0

#### Scenario: version as a command is unknown  {#s-7662}
*Verification*: **executable**
- **GIVEN** no daemon running
- **WHEN** flume version is run
- **THEN** standard error holds a usage message and the exit code is 2

### Requirement: Serve starts the daemon  {#r-495d}
When flume serve is run in a folder (the workspace) that holds a .flume folder (made by flume init), it SHALL start the daemon on the local machine only, write its address to .flume/daemon.json in that folder, print on standard output first the line that flume --version prints and then one line stating the address, and keep running until stopped, removing daemon.json when it stops; with --port N it SHALL listen on port N, otherwise on the daemon_port of .flume/config.yaml, and with neither on a free port. The workspace folder need not be a git repository, and flume SHALL NOT run git init or create a repository.

#### Scenario: Serve prints its address  {#s-a4db}
*Verification*: **executable**
- **GIVEN** a git repository set up with flume init and no daemon running
- **WHEN** flume serve --port 0 is run
- **THEN** the first output line is the line flume --version prints, the second output line holds an address beginning http://127.0.0.1:, and flume status then exits with code 0

#### Scenario: The flume folder is ignored  {#s-fe02}
*Verification*: **executable**
- **GIVEN** a git repository set up with flume init and no daemon running
- **WHEN** flume serve is run
- **THEN** the folder .flume holds daemon.json and a .gitignore whose content is *, and git status in the repository lists nothing untracked

### Requirement: Serve needs init  {#r-1d10}
When flume serve is run outside a workspace, flume SHALL print "flume: no flume workspace here: run flume init first" to standard error, exit with code 1, and create nothing. When flume serve is run in a folder inside a workspace that is not the workspace folder, flume SHALL print "flume: run flume serve in the workspace folder: PATH" (PATH is the workspace folder) to standard error, exit with code 1, and create nothing. flume serve SHALL NOT accept --root (exit code 2).

#### Scenario: Serve without init  {#s-1d01}
*Verification*: **executable**
- **GIVEN** a folder with no .flume folder
- **WHEN** flume serve is run
- **THEN** the exit code is 1, standard error says to run flume init first, and no .flume folder exists

#### Scenario: Serve takes no root option  {#s-1d02}
*Verification*: **executable**
- **GIVEN** a folder
- **WHEN** flume serve --root x is run
- **THEN** the exit code is 2

#### Scenario: Serve inside a workspace  {#s-9b10}
*Verification*: **executable**
- **GIVEN** a workspace folder holding a tasks repository and a sibling project repository
- **WHEN** flume serve is run in the tasks repository, in the project repository or in a subfolder of it
- **THEN** standard error is exactly the line "flume: run flume serve in the workspace folder: PATH" naming the workspace folder, the exit code is 1, and no .flume folder is made

### Requirement: Help says agents never start serve  {#r-49f3}
flume SHALL say, in its top-level help, that the serve command is for the human and that agents never run it; flume serve --help SHALL print the serve usage and the line "Only the human runs flume serve, in its own pane. Agents never start it." and exit with code 0; and a serve usage error SHALL print that same line after its usage message.

#### Scenario: Top-level help serve line  {#s-7eb6}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume --help is run
- **THEN** standard output lists the serve command with a description saying the human runs it and agents never do, and the exit code is 0

#### Scenario: Serve help  {#s-0396}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume serve --help is run
- **THEN** standard output holds the usage line "Usage: flume serve [options]" and the line "Only the human runs flume serve, in its own pane. Agents never start it.", and the exit code is 0

#### Scenario: Serve usage error  {#s-f885}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume serve --bogus is run
- **THEN** standard error holds the line "Only the human runs flume serve, in its own pane. Agents never start it." and the exit code is 2

### Requirement: Serve chooses the task root  {#r-fe03}
When flume serve is run, it SHALL use as the task root, in this order: the root in .flume/config.yaml of the workspace folder; the current folder's git repository (main checkout). A relative path in config.yaml is relative to the workspace folder, and an absolute path also works. A config.toml in .flume is not read. When the task root is not a git repository, or there is none, flume SHALL print a message to standard error and exit with code 1.

#### Scenario: Root from config  {#s-fe04}
*Verification*: **executable**
- **GIVEN** a folder that is not a git repository holding a git repository named tasks, set up with flume init --root tasks
- **WHEN** flume serve is run
- **THEN** config.yaml in .flume holds root: tasks, and the server's task root is the tasks repository

#### Scenario: A bad flume.yaml stops serve  {#s-bdb3}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init, and then flume.yaml in the task repository edited to say dir: a/b
- **WHEN** flume serve is run
- **THEN** the exit code is 1 and standard error says flume.yaml dir must be . or one folder name

### Requirement: Init sets up a workspace  {#r-1d11}
When flume init [--root PATH] [--dir NAME] [--workflow NAME] is run in a folder (the workspace, which need not be a git repository), flume SHALL create .flume in it (if missing) with a .gitignore holding * and, when --root is given, a config.yaml holding root (relative to the workspace folder when inside it; without --root an existing config.yaml is kept), and writes into config.yaml the line push_tasks_repo (push spec); the task root is --root, else the root in config.yaml, else the current folder's git repository (main checkout). When the task root has no flume.yaml, flume SHALL write one there holding dir: NAME (default flume; NAME is . or one plain folder name, else exit with code 2 and create nothing) and commit it as one commit (with the start of the record of migrations for a new tasks repository, see the migrations spec), and when it has one flume SHALL keep it unchanged and exit with code 1, changing nothing, if --dir names a different folder. --workflow is in the layers spec. flume SHALL NOT copy any workflow into the task root; flume SHALL NOT push, run git init, start the daemon, create task folders, or write anything else in a project or in .flume. When the task root is not a git repository, or there is none, flume SHALL print a message to standard error saying there is no task root, exit with code 1, and create nothing. flume init SHALL NOT accept --force.

#### Scenario: Init in a workspace  {#s-1d03}
*Verification*: **executable**
- **GIVEN** a folder that is not a git repository holding a git repository named tasks
- **WHEN** flume init --root tasks is run in the folder
- **THEN** .flume holds a .gitignore of * and config.yaml with root: tasks, tasks/flume.yaml holds dir: flume and is committed in tasks as one new commit, and the folder is not a git repository

#### Scenario: Init in a repository  {#s-1d06}
*Verification*: **executable**
- **GIVEN** a git repository
- **WHEN** flume init is run in it
- **THEN** flume.yaml in the repository holds dir: flume, git status lists nothing, and there is no workflow folder

#### Scenario: Init with another folder name  {#s-91f1}
*Verification*: **executable**
- **GIVEN** a git repository
- **WHEN** flume init --dir . is run in it
- **THEN** flume.yaml in the repository holds dir: .

#### Scenario: Init with no task root  {#s-1d07}
*Verification*: **executable**
- **GIVEN** a folder that is not a git repository
- **WHEN** flume init is run
- **THEN** the exit code is 1, standard error says there is no task root, and no .flume folder exists

#### Scenario: Force is gone  {#s-88ec}
*Verification*: **executable**
- **GIVEN** a git repository
- **WHEN** flume init --force is run in it
- **THEN** the exit code is 2 and no .flume folder exists

### Requirement: Init does not nest workspaces  {#r-fb5a}
When flume init is run in a folder that has a workspace in a folder above it, flume SHALL print "flume: already inside the workspace PATH, nothing set up" (PATH is that workspace folder) to standard error, exit with code 1, and create, change and commit nothing, with any options.

#### Scenario: Init inside a workspace  {#s-7e3c}
*Verification*: **executable**
- **GIVEN** a workspace folder holding a tasks repository and a sibling project repository
- **WHEN** flume init, or flume init --root PATH, is run in the tasks repository, in the project repository or in a subfolder of it
- **THEN** standard error is exactly the line "flume: already inside the workspace PATH, nothing set up" naming the workspace folder, the exit code is 1, no .flume folder is made, and neither repository gains a file or a commit

### Requirement: Init does not look at projects  {#r-e839}
When flume init is run, flume SHALL NOT read or check the projects in flume.yaml or look for their folders, and it SHALL NOT accept --clone (an unknown option, exit code 2). It SHALL end by telling the human that flume project clone clones the projects and that flume serve is run in the workspace.

#### Scenario: Init ignores project folders  {#s-9b23}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project backend whose folder is not there
- **WHEN** flume init is run
- **THEN** the exit code is 0, the output mentions flume project clone and flume serve but not backend, and no backend folder exists

#### Scenario: Init no longer clones  {#s-9766}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project backend
- **WHEN** flume init --clone is run
- **THEN** the exit code is 2 and no backend folder exists

#### Scenario: Init again is safe  {#s-1d04}
*Verification*: **executable**
- **GIVEN** a workspace already set up with flume init
- **WHEN** flume init is run again
- **THEN** the exit code is 0 and the task repository has no new commit

### Requirement: Project clone clones projects  {#r-7e4b}
When flume project clone [<name>...] [--json] is run in a workspace, flume SHALL clone each named project, or every project in flume.yaml when no name is given, into <workspace>/<name>/ (on the project's branch when flume.yaml gives one, else the repository's own default branch). It SHALL skip, with a line saying so, a project whose folder already exists (leaving it unchanged) and a project with no URL; report a failed clone on standard error with the project's name and URL and carry on with the rest; and be safe to run again. It SHALL exit with code 0 when no clone failed, 1 when any failed, and 2 for a name not in flume.yaml or an unknown option. With --json it SHALL print one JSON array on standard output with one object per project holding name and status (cloned, skipped or failed) and, for skipped and failed, reason. It SHALL work without a running daemon.

#### Scenario: Project clone on a branch  {#s-5c01}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project backend with a branch develop of a local repository
- **WHEN** flume project clone is run
- **THEN** the exit code is 0 and backend holds a clone with develop checked out

#### Scenario: A failed clone is reported and the rest carry on  {#s-7930}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project bad with a URL that is not a repository, then a project good with a local repository
- **WHEN** flume project clone is run
- **THEN** the exit code is 1, standard error names bad and its URL, and the good folder holds a clone

#### Scenario: An existing folder is skipped  {#s-3782}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project backend and a folder backend already holding a file
- **WHEN** flume project clone is run
- **THEN** the exit code is 0, the output says backend was skipped, and the file in backend is unchanged

#### Scenario: Named projects only, with JSON  {#s-5c02}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists backend and frontend (local repositories), with the backend folder already there
- **WHEN** flume project clone frontend --json and flume project clone --json are run
- **THEN** the first prints one record, frontend cloned, and the second prints backend skipped with a reason and frontend skipped with a reason

#### Scenario: Unknown project name  {#s-5c03}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists backend
- **WHEN** flume project clone nosuch is run
- **THEN** the exit code is 2 and no folder is made

#### Scenario: A project with no URL is skipped  {#s-5c04}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists a project with no url
- **WHEN** flume project clone --json is run
- **THEN** the exit code is 0 and the record for the project has status skipped

### Requirement: Clone sets up a workspace from the tasks repository  {#r-1dd4}
When flume clone <git-url> [<workspace>] is run, flume SHALL use the current folder, or <workspace> when given, as the workspace (making it if missing), clone the tasks repository into it as a folder named after the repository (the last part of the URL without .git), then check out the tasks branch when flume.yaml names one (exiting with code 1 when it cannot), then run flume init there with the clone as the task root, and then flume project clone for every project (not when the tasks repository is in an older form, see the migrations spec). It SHALL NOT start the daemon, and it SHALL end by telling the human to run flume serve in the workspace. When the clone fails, or the folder for the tasks repository already exists, it SHALL print a message to standard error and exit with code 1; with no URL, or an unknown option, it SHALL exit with code 2.

*Intent*: i-af37

#### Scenario: Clone makes the whole workspace  {#s-2a1f}
*Verification*: **executable**
- **GIVEN** a local tasks repository named fluff-flume whose flume.yaml lists a project backend of a local repository
- **WHEN** flume clone with the repository's path and a workspace path that does not exist yet is run
- **THEN** the exit code is 0, the workspace holds fluff-flume and backend, and .flume/config.yaml holds root: fluff-flume

#### Scenario: Clone checks out the tasks branch  {#s-ad25}
*Verification*: **executable**
- **GIVEN** a tasks repository whose flume.yaml names the branch work
- **WHEN** flume clone is run with its URL
- **THEN** the tasks repository is on the branch work

#### Scenario: Clone into the current folder  {#s-bc32}
*Verification*: **executable**
- **GIVEN** a local tasks repository named fluff-flume and an empty folder
- **WHEN** flume clone with the repository's path is run in the folder
- **THEN** the exit code is 0 and the folder holds fluff-flume and .flume

#### Scenario: Clone of a bad URL  {#s-566d}
*Verification*: **executable**
- **GIVEN** an empty folder
- **WHEN** flume clone with a path that is not a repository is run in it
- **THEN** the exit code is 1, standard error says the clone failed, and no .flume folder exists

#### Scenario: Clone without a URL  {#s-e816}
*Verification*: **executable**
- **GIVEN** an empty folder
- **WHEN** flume clone is run with no arguments
- **THEN** the exit code is 2

### Requirement: Project list shows the projects  {#r-de77}
When flume project list is run in a workspace, flume SHALL print a list with the columns NAME, URL and BRANCH, one line per project in flume.yaml (BRANCH blank when not set), and SHALL NOT look at project folders; with --json it SHALL print one JSON array on standard output of objects with name, url and branch (empty string when not set). It SHALL work without a running daemon.

#### Scenario: List as text and JSON  {#s-52c6}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists backend with branch develop and frontend with no branch, and no project folders
- **WHEN** flume project list and flume project list --json are run
- **THEN** the text has the line backend, its URL and develop, and the line frontend, its URL and an empty branch, and the JSON is the same data without any present or missing field

#### Scenario: Project list with no header and empty  {#s-e833}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml lists no projects
- **WHEN** flume project list and flume project list --no-header are run, then a project is added and flume project list --no-header is run
- **THEN** the first prints the header line NAME, URL, BRANCH alone, the second prints nothing, the last prints one line starting with the project's name, and every exit code is 0

### Requirement: Project add sets a project up  {#r-b6a8}
When flume project add <git-url | name> [--name NAME] [--branch BRANCH] is run in a workspace, flume SHALL treat the argument as a git URL when it contains "://", or has the form user@host:path, or contains a path separator; otherwise it SHALL treat it as the project's name. For a URL, flume SHALL add the project to flume.yaml (the name defaults to the last part of the URL without .git; branch is written only when --branch is given), commit flume.yaml in the tasks repository as one commit, and clone the project into <workspace>/<name>/ as flume project clone does. For a name, flume SHALL add the project to flume.yaml with no url, commit it the same way, and clone nothing; it SHALL print a warning to standard error that the project has no URL and so cannot be set up on another machine until a url is added to flume.yaml, and exit with code 0. It SHALL refuse, changing nothing and exiting with code 1, when the name is already in flume.yaml, or, for a URL, when <workspace>/<name>/ exists and is not a clone of that URL. It SHALL refuse, changing nothing and exiting with code 2, a name given with --branch, or a name given with --name. It SHALL NOT start the daemon or push.

#### Scenario: Add a project  {#s-9440}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init and a local repository
- **WHEN** flume project add with that repository's path and --branch develop is run
- **THEN** the exit code is 0, flume.yaml lists the project under the repository's name with url and branch develop, the task repository has one new commit, and the project is cloned in the workspace

#### Scenario: Add a project by name, with no URL  {#s-8d3e}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init
- **WHEN** flume project add backend is run
- **THEN** the exit code is 0, standard error warns that project backend has no URL, flume.yaml lists backend with no url, the task repository has one new commit, and no folder backend is made in the workspace

#### Scenario: Add by name refuses a branch  {#s-f003}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init
- **WHEN** flume project add backend --branch develop is run
- **THEN** the exit code is 2 and flume.yaml and the task repository's history are unchanged

#### Scenario: Add refuses a known name  {#s-bd6a}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml already lists backend
- **WHEN** flume project add is run with --name backend
- **THEN** the exit code is 1 and flume.yaml and the task repository's history are unchanged

#### Scenario: Add refuses a folder in the way  {#s-9cec}
*Verification*: **executable**
- **GIVEN** a workspace with a folder backend that is not a repository
- **WHEN** flume project add is run with --name backend
- **THEN** the exit code is 1 and flume.yaml and the task repository's history are unchanged

### Requirement: A second serve is refused  {#r-6579}
When flume serve is run in a workspace folder whose .flume/daemon.json names a running daemon, it SHALL print a message naming the running daemon's address to standard error and exit with code 1.

#### Scenario: Two serves  {#s-7e28}
*Verification*: **executable**
- **GIVEN** a daemon running for a workspace
- **WHEN** flume serve is run again in the workspace folder
- **THEN** the exit code is 1 and standard error names the first daemon's address

### Requirement: Status reports whether the daemon runs  {#r-4ebf}
When flume status is run, it SHALL print the daemon's address, the task root and the daemon's version and commit (as a line version <version> (<commit>)) and, when the daemon serves a workspace, the line about pushing (push spec), and exit with code 0 if the daemon answers, and otherwise print "not running" and exit with code 1.

#### Scenario: Status when stopped  {#s-62cc}
*Verification*: **executable**
- **GIVEN** a workspace with no daemon running
- **WHEN** flume status is run
- **THEN** it prints not running and exits with code 1

### Requirement: Serve stop ends the daemon  {#r-563a}
When flume serve stop is run, it SHALL ask the daemon to exit, wait until it has, and exit with code 0; when no daemon runs it SHALL print "not running" and exit with code 1.

#### Scenario: Stop then status  {#s-8ee4}
*Verification*: **executable**
- **GIVEN** a daemon running
- **WHEN** flume serve stop is run, then flume status
- **THEN** stop exits with code 0 and status prints not running with exit code 1

### Requirement: Task new creates a task  {#r-9812}
When flume task new is run with a title, flume SHALL create the task and print its ID alone on one line (no path in the tasks repository); options are -k or --kind (default feature), --area AREA and --slug SLUG (the task-files spec; an area or a parent is required), --project NAME (default: the current project, see the requirement on it), --workspace, --parent ID, --blocked-by IDS and --related IDS (comma separated lists), --assignee NAME (see the requirement after this one), --workflow NAME (the workflow chosen for the task: the workflow spec), and the body as --body TEXT or --body-file PATH (a dash means standard input).

#### Scenario: New with a body from standard input  {#s-f616}
*Verification*: **executable**
- **GIVEN** a daemon running for a project
- **WHEN** flume task new "Fix redirect" -k bug --body-file - is run with the text Users land on the home page on standard input
- **THEN** one line is printed holding only a 4 character ID, and that task's body is Users land on the home page

#### Scenario: Default kind  {#s-803e}
*Verification*: **executable**
- **GIVEN** a daemon running for a project
- **WHEN** flume task new "Add search" --area web is run
- **THEN** the new task's kind is feature

#### Scenario: No area and no parent  {#s-61e0}
*Verification*: **executable**
- **GIVEN** a daemon running and a task in the area web
- **WHEN** flume task new "Add search" is run, and then the command in the message with the area web in the place of AREA
- **THEN** the first exits with code 1 and prints at most two lines on standard error, with the command and the area web; the second prints an ID

#### Scenario: Bad parent  {#s-a33e}
*Verification*: **executable**
- **GIVEN** a daemon running and no task with ID abcd
- **WHEN** flume task new "Child" --parent abcd is run
- **THEN** the exit code is 1, standard error says no task abcd, and no file is written

#### Scenario: Links and a body argument  {#s-5a1c}
*Verification*: **executable**
- **GIVEN** open tasks k7tm and q3rp
- **WHEN** flume task new "Follow up" --blocked-by k7tm --related q3rp --body "Details here" is run
- **THEN** the new task's task.yaml has blocked_by holding k7tm and related holding q3rp, and its body.md is the title as an H1 heading, a blank line and Details here

### Requirement: Task new can hold the task from the start  {#r-ab5e}
When flume task new is run with --assignee NAME, flume SHALL create the task held by NAME exactly as flume task assign would leave it: assignee NAME, and agent NAME too unless NAME is human. The name SHALL be non-empty with no whitespace, and an agent ($AGENT_NAME) SHALL be refused, as for assign, when it names itself on a task of another project. A name that is refused SHALL exit with code 1, print the reason on standard error and create nothing: no folder, no history line and no commit. A creation that holds the task SHALL be one commit whose history reads a create line and then an assign line with field assignee and from empty. Without --assignee the task SHALL have no assignee and no agent, and nothing else changes.

#### Scenario: An agent name holds the new task  {#s-bc83}
*Verification*: **executable**
- **GIVEN** a daemon running for a project and AGENT_NAME set to scout
- **WHEN** flume task new "Import" --assignee scout is run, then flume task show and flume task list are run for it
- **THEN** the task's assignee and agent are scout, both commands show scout, the git history gained exactly one commit, and history.jsonl holds a create line followed by an assign line with field assignee, from empty and to scout

#### Scenario: The human holds the new task  {#s-cf6d}
*Verification*: **executable**
- **GIVEN** a daemon running for a project and AGENT_NAME not set
- **WHEN** flume task new "Review" --assignee human is run
- **THEN** the task's assignee is human and its task.yaml has no agent field

#### Scenario: An invalid name creates nothing  {#s-2b36}
*Verification*: **executable**
- **GIVEN** a daemon running for a project and the git history of the project's tasks repository
- **WHEN** flume task new "Two words" --assignee "two words" is run
- **THEN** the exit code is 1, standard error says the assignee must be an agent name or human, and no task folder or commit is added

#### Scenario: An agent cannot hold another project's new task  {#s-3bd8}
*Verification*: **executable**
- **GIVEN** a daemon running for a project, an agent scout registered in project api, and AGENT_NAME set to scout
- **WHEN** flume task new "Web work" --project web --assignee scout is run
- **THEN** the exit code is 1, standard error names web and api, and no task folder or commit is added

#### Scenario: New without an assignee  {#s-57a7}
*Verification*: **executable**
- **GIVEN** a daemon running for a project
- **WHEN** flume task new "Plain" is run, then flume task show for it
- **THEN** the task has no assignee and no agent, its history holds one create line, and the git history gained one commit

### Requirement: Task new gives scripts the name a link uses  {#r-899e}
When flume task new is run with --json, flume SHALL print one JSON object on standard output holding at least id (the task's ID), name (the task's file name, which a wiki link uses) and path (the task folder).

#### Scenario: New as JSON  {#s-4896}
*Verification*: **executable**
- **GIVEN** a daemon running for a project
- **WHEN** flume task new "Add search" --area web --json is run
- **THEN** standard output is one JSON object whose name is web-add-search- followed by its id, and whose path is a folder of that name

### Requirement: Task commands take --json  {#r-3d7e}
When any flume task command is given --json, flume SHALL print the daemon's JSON answer (a task object, or a list of task objects for list) to standard output instead of the human-readable form; errors stay on standard error with exit code 1.

#### Scenario: List as JSON  {#s-6b2f}
*Verification*: **executable**
- **GIVEN** two open tasks
- **WHEN** flume task list --json is run
- **THEN** standard output is a JSON list of two task objects, each with an id, title, kind and state

#### Scenario: Task usage error  {#s-0c9d}
*Verification*: **executable**
- **GIVEN** any project
- **WHEN** flume task new is run with no title, and flume task list --bogus is run
- **THEN** both print a usage message to standard error and exit with code 2

### Requirement: Task show prints the task  {#r-c36b}
When flume task show is run with an ID, flume SHALL print the task's task.yaml exactly as stored, but without the fields asked_by, asked_at, asked_question, asked_document, asked_headings and asked_sha256 of a lent task, which the request below it says (the workflow spec, r-c779e), then a blank line, then the line "parts: " and the names of the parts the task has, separated by a comma and a space, to standard output, followed by a line "follows: " with the workflow of the task and, in brackets, what it came from (chosen for this task, from its kind, or the default) with ", once it starts" after that while the task has not started, or why it cannot be worked out (no such line for an epic or a task closed before it started), and, when a blocked_by entry names a resolved task, by a line "blocked-by: " and the entries as in task list's BLOCKED-BY column, and exit with code 0; for an ID that names no task it SHALL print a message to standard error and exit with code 1. (The text of one part: see the workflow spec.)

#### Scenario: Show a task by bare ID  {#s-8c13}
*Verification*: **executable**
- **GIVEN** an open task with ID k7tm
- **WHEN** flume task show k7tm is run
- **THEN** the output is task.yaml as stored, a blank line, the line parts: body and the line with the workflow it follows, and nothing more

#### Scenario: Show a resolved task  {#s-e84a}
*Verification*: **executable**
- **GIVEN** a task with ID k7tm, resolved before anyone held it
- **WHEN** flume task show k7tm is run
- **THEN** the output is task.yaml as stored, a blank line and the line parts: body, and nothing more

#### Scenario: The workflow a task follows  {#s-fd52}
*Verification*: **executable**
- **GIVEN** a flume.yaml that names a workflow for bug, and a feature, a bug and a feature with a chosen workflow, none of them held
- **WHEN** flume task show is run for each, before and after it is claimed
- **THEN** each has a line naming its workflow and that it is the default, from its kind or chosen for this task, with "once it starts" only before the claim

#### Scenario: A workflow that cannot be worked out  {#s-3f32}
*Verification*: **executable**
- **GIVEN** a flume.yaml that names x, which is no workflow, for bug, a bug nobody has held, and an epic
- **WHEN** flume task show is run for both
- **THEN** both exit with code 0, the bug has a line starting follows: that names x, and the epic has no such line

### Requirement: Lists print a header row and aligned columns  {#r-cafd}
Flume SHALL print every list of records as text as a header row naming each column in capitals, then one line per record, with each column starting at the same position on every line (padded with spaces and separated by at least two), no spaces at the end of a line, and a line break or tab inside a value shown as a space; with --no-header it SHALL print the same lines without the header row; an empty list SHALL print the header row alone, and nothing with --no-header, and exit with code 0; --no-header SHALL change nothing in what --json prints. The lists are task list, task history, agent list, agent roles, project list, pack list, pack install with no path, guide with no name, workflow and roadmap show.

#### Scenario: Aligned columns  {#s-cde3}
*Verification*: **executable**
- **GIVEN** a running daemon with an open task of kind bug assigned to scout and titled A, and an open task of kind feature with no assignee and titled B
- **WHEN** flume task list is run
- **THEN** the output is a header line ID, KIND, AREA, PROJECT, STATE, ASSIGNEE, TITLE and two task lines, with each column starting at the same position on all three lines and no line ending in a space

### Requirement: Task ask and return are commands  {#r-24a9}
Flume SHALL provide flume task ask ID NAME --for WHAT [DETAILS], with --document NAME, --heading TEXT (which may be given again) and --standalone, and flume task return with ID RESULT or ID --consent TEXT, each with --answer ANSWER where approval was asked of the human (behaviour: the workflow spec, r-6400 and r-da49), each also taking --json to print the task object as one JSON document and nothing else, and print nothing else on success without it, but for one line on standard error when the human's answer was recorded and the task's owner is not running, cannot be woken, could not be notified or is no agent (agent spec, "How it stands with an agent"), which says so and what to do; ask without --for, with --heading but no --document, or with both --document and --standalone, and return with both RESULT and --consent, with neither unless --answer approved is given, or with an --answer that is not approved, approved-with-comments or comments, SHALL be a usage error (exit 2) and change nothing; flume task ask --help SHALL list the common words input, decision, review, validation and action with a short meaning of each, a pick between options being input, say that any other text of one line and at most 40 characters is accepted and that review, or the kind followed by -review, is the one to use when the kind matters, and say that the task's owner stays and that flume task return gives it back, which an agent the human has answered does for them with --answer and --consent; say what each of the three answers means for the agent, that the answer is the comment on the task and has to be read there, and that an agent never sends an answer to the address of the web UI; it SHALL also say that an agent that asks the human gives a question and either a document or --standalone, that a request is about one document, and that the task is returned before anything is written into the document, name flume task requests, and say to ask the human once, on the task, and not in the agent's own session as well; flume task return --help SHALL say that the caller need not know the owner, and that an agent the human has answered returns a task lent to them with --consent and their words, when --answer is required and what its three words mean. Ticket: fl-jde4, 64pz, ze2a.

*Intent*: i-5f01, i-733d, i-87c8

#### Scenario: Ask help lists the words  {#s-e58c}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume task ask --help is run, and flume task ask with a task and a name but no --for, with --heading and no --document, and with --document and --standalone
- **THEN** the help lists input, decision, review, validation and action, says 40 characters, names flume task return, --answer, --consent, --document, --heading, --standalone and flume task requests, and says that one request is about one document and to return the task before writing into the document and to ask the human once, on the task, and says what each of the three answers means; and the other commands exit with code 2

#### Scenario: Ask and return print the task as JSON  {#s-7898}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** scout runs flume task ask with --json, and then rook, asked, runs flume task return with --json
- **THEN** each prints one JSON object, the first with assignee rook, owner scout and asked_for review, the second with assignee scout and asked_for empty, and nothing else on standard output

#### Scenario: Return takes a result or the human's words  {#s-e7f9}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** scout runs flume task return with the ID alone, then with a result and --consent, then flume task return --help, and then flume task return with --answer approved, --consent and --json
- **THEN** the first two exit with code 2 and change nothing; the help names --consent and the human's words, and --answer with its three words; and the last prints one JSON object, with assignee scout and asked_for empty, and nothing else on standard output

#### Scenario: Return says when the agent does not know yet  {#s-bcc08}
*Verification*: **executable**
- **GIVEN** tasks owned by the agent alpha, by a name that is no agent, and by an agent whose notifications cannot be written, each lent to human for decision
- **WHEN** the human returns them while alpha does not run, while it runs and flume cannot wake it, while it has a wait open, and with --json
- **THEN** standard error has one line that names the owner and says that it is not running, that flume cannot wake it, with "flume agent notifications read", that there is no such agent, or that flume could not notify it; it has none for an open wait nor with --json, where the key told holds it

### Requirement: Task requests prints what waits on the human  {#r-6f43}
When flume task requests is run, flume SHALL print every open task that is lent to human, each as a line with its ID and title and then its request as flume task show prints it (the workflow spec, r-c779e), with an empty line between two tasks, the one that has waited longest first: one with no recorded time before all others, and equal times by ID. A task the human holds and is not asked about, and a task lent to an agent, SHALL not be printed. It SHALL cover the projects that flume task list covers in the same folder (r-741f), and take --project and --all-projects as that does, both together being a usage error (exit 2). When nothing waits it SHALL print one line that says so, naming the project when it covers one. With --json it SHALL print the task objects, in the same order, as one JSON list, empty when nothing waits. Ticket: 64pz.

*Intent*: i-5f01, i-733d, i-fe74

#### Scenario: What waits on the human  {#s-3ce9}
*Verification*: **executable**
- **GIVEN** a running daemon, a task lent to human about a heading of its design, one lent before it with --standalone, one from before requests were recorded, one the human holds, and one lent to rook
- **WHEN** flume task requests is run, with and without --json
- **THEN** it prints the three that are lent to human, the one from before first and then by the time of the ask, each with its ID and title, what is asked for, the question when one is recorded, who asked and the address, and the one about a design also with that and the heading; and the JSON is a list of the same three task objects in that order

#### Scenario: The requests of a project  {#s-e211}
*Verification*: **executable**
- **GIVEN** a workspace with two projects, each with a task lent to human, and one such task of no project
- **WHEN** flume task requests is run in the folder of the first project, in the workspace folder, with --project for the second, with --all-projects in the first's folder, and with both options
- **THEN** the first prints the first project's, the second all three, the third the second project's, the fourth all three, and the last exits with code 2

#### Scenario: Nothing waits on the human  {#s-d9da}
*Verification*: **executable**
- **GIVEN** a running daemon and a task that is not lent
- **WHEN** flume task requests is run, and again with --json
- **THEN** the first prints one line that says that no request waits, the second [], and both exit with code 0

### Requirement: Task list prints one line per task  {#r-1a8b}
When flume task list is run, it SHALL print a list with the columns ID, KIND, AREA, PROJECT, STATE, ASSIGNEE and TITLE, one line per task, ordered by created date and then ID, holding the ID, kind, area, project (empty when none), state (open or resolved), assignee (empty when none) and title, with a column STEP after STATE when a listed task is at a step (empty for one that is not), a column OWNER before ASSIGNEE when a listed task is lent (the workflow spec, r-c779e), followed, only when a listed task has a blocked_by entry, by a column BLOCKED-BY holding the task's blocked_by IDs separated by a comma and a space, each naming a resolved task followed by " (resolved)"; it SHALL list open tasks unless --closed (resolved only) or --all (both) is given, and --kind K, --area AREA, --parent ID and --blocked-by ID (the tasks that list ID in blocked_by) SHALL keep only matching tasks, together with each other (more filters: the workflow spec; which projects are listed: r-741f).

#### Scenario: Default is open only  {#s-9e76}
*Verification*: **executable**
- **GIVEN** two open tasks and one resolved task
- **WHEN** flume task list is run
- **THEN** two lines are printed, both with state open

#### Scenario: Filter by parent  {#s-c56f}
*Verification*: **executable**
- **GIVEN** an epic with two children and one unrelated open task
- **WHEN** flume task list --parent with the epic's ID is run
- **THEN** exactly the two children are printed

#### Scenario: Filter by area  {#s-f522}
*Verification*: **executable**
- **GIVEN** a task in the area web and one in the area docs
- **WHEN** flume task list is run with --area web, and then with --area none
- **THEN** the first prints the header and the web task, the second the header alone, and both exit with code 0

#### Scenario: Closed and all  {#s-fcb0}
*Verification*: **executable**
- **GIVEN** two open tasks and one resolved task
- **WHEN** flume task list --closed is run, and then flume task list --all
- **THEN** the first prints one line with state resolved and the second prints three lines

#### Scenario: An epic's children, all of them, as JSON  {#s-8dba}
*Verification*: **executable**
- **GIVEN** an epic with one open child and one resolved child, and one unrelated open task
- **WHEN** flume task list --parent with the epic's ID, --all and --json is run
- **THEN** the output is JSON holding exactly the two children, one with state open and one with state resolved

#### Scenario: Task list header, no header and empty  {#s-ec3c}
*Verification*: **executable**
- **GIVEN** a running daemon with no tasks
- **WHEN** flume task list and flume task list --no-header are run, then a task is created and both are run again
- **THEN** with no tasks the first prints the header line alone and the second nothing, with the task the second prints exactly the first's output without its header line, and every exit code is 0

#### Scenario: What a task blocks  {#s-0ab5}
*Verification*: **executable**
- **GIVEN** an open task A, two open tasks that list A in blocked_by (one of kind bug), a resolved task that lists A, and an unrelated open task
- **WHEN** flume task list --blocked-by with A's ID is run, then with --kind bug added, then with --json
- **THEN** the first prints exactly the two open dependents with A's ID in the BLOCKED-BY column, the second only the bug, and the third is JSON holding the two open dependents

#### Scenario: A resolved blocker is marked  {#s-7a64}
*Verification*: **executable**
- **GIVEN** a resolved task A, an open task B, and an open task C with blocked_by A and B
- **WHEN** flume task list and flume task show with C's ID are run, each also with --json
- **THEN** both texts show A followed by (resolved) and then B unmarked, task show printing it as a blocked-by line after the parts line, and both JSON outputs give blocked_by as A and B and blocked_by_resolved as A

### Requirement: Task list is scoped to the project of the folder  {#r-741f}
When flume task list is run in the folder of a project named in flume.yaml (the repository of that name in the workspace folder, a folder inside it, or a git worktree of that repository), it SHALL list only that project's tasks, leaving out those of other projects and of no project, and when run elsewhere in the workspace it SHALL list every task, except that a flume agent with a saved project sees that project's (the requirement on the current project); with --project P it SHALL list only project P's tasks from any folder, or, when flume.yaml names no project P, print "flume: no project P in flume.yaml" to standard error, nothing to standard output, and exit with code 1; with --all-projects it SHALL list every task from any folder; --project with --all-projects SHALL exit with code 2; these SHALL combine with the other filters and apply to --json alike; and flume task list --help SHALL state the default.

#### Scenario: In a project's repository  {#s-2cdb}
*Verification*: **executable**
- **GIVEN** a running daemon, projects proj and other in flume.yaml, a repository for each in the workspace folder, and an open task of proj, one of other and one of no project
- **WHEN** flume task list is run in the repository of proj
- **THEN** exactly the task of proj is listed, with proj in the PROJECT column

#### Scenario: In a folder inside a project's repository  {#s-b94a}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks
- **WHEN** flume task list is run in the folder src of the repository of proj
- **THEN** exactly the task of proj is listed

#### Scenario: In a git worktree of a project's repository  {#s-243b}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks, and a git worktree of the repository of proj elsewhere in the workspace folder, and one inside the repository of other
- **WHEN** flume task list is run in each worktree
- **THEN** each lists exactly the task of proj

#### Scenario: Elsewhere in the workspace  {#s-ac4c}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks
- **WHEN** flume task list is run in the workspace folder, in a folder of it that is no project's, and in the tasks repository
- **THEN** each lists all three tasks, with an empty PROJECT column for the task of no project

#### Scenario: One project from any folder  {#s-1b383}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks
- **WHEN** flume task list --project other is run in the repository of proj and in the workspace folder
- **THEN** each lists exactly the task of other

#### Scenario: Unknown project  {#s-357e}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks
- **WHEN** flume task list --project nope is run
- **THEN** it prints "flume: no project nope in flume.yaml" to standard error, nothing to standard output, and exits with code 1

#### Scenario: All projects  {#s-25fa}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks
- **WHEN** flume task list --all-projects is run in the repository of proj, and then with --project proj as well
- **THEN** the first lists all three tasks and the second exits with code 2 and prints nothing to standard output

#### Scenario: Project scope with the other filters and JSON  {#s-4caa}
*Verification*: **executable**
- **GIVEN** the same workspace and tasks, and a resolved task of proj of kind bug
- **WHEN** flume task list --all --kind bug --json is run in the repository of proj, and flume task list --closed --project other in the workspace folder
- **THEN** the first is JSON holding exactly the resolved task of proj and the second lists no task

#### Scenario: Help states the default  {#s-9bb9}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume task list --help is run
- **THEN** the output names --project and --all-projects and says that in a project's folder only that project's tasks are listed

### Requirement: Every command with a project scope has the same current project  {#r-d6e3}
The current project of a command is, in this order: the one that --project names (or none, with --workspace); else the project of the current folder, which is a project named in flume.yaml whose repository of that name in the workspace folder, a folder inside it, or a git worktree of that repository the command is run in; else, for a flume agent, the project saved on its registry entry (the agent that AGENT_NAME names, or for flume prime and guide the one --name names, and for flume agent the agent being launched); else none, which is the workspace. The name of the tmux pane SHALL NOT choose a project. flume SHALL use the current project in: prime (also with --layers and --first-prompt), guide (the list, a guide's text and --layers), task new, task list, task template (also with --layers), pack list, install, update, remove, enable and disable, workflow, agent (the launch), agent list and agent roles. An agent list of the whole computer (with --all-workspaces, or outside any workspace; the agent spec) has no current project. Where the current project is none, task list SHALL show every record, agent list SHALL show every agent of the workspace, task new SHALL create a task with no project, and the others SHALL use the workspace's files only. Commands that name a task, an agent or a project themselves, and check, doctor, roadmap, project, init, clone, serve, status, statusline and ui link, have no project scope. When a command that changes things would take its project from the project saved on an agent's registry entry, and there is a flume.yaml that names no such project, flume SHALL change nothing, print to standard error "flume: agent NAME's saved project P is not in flume.yaml; use --project or --workspace" (naming --all-projects in place of --workspace for agent prune, which takes that flag), nothing to standard output, and exit with code 1. The commands that change things here are task new, pack install of a pack, pack update, remove, enable and disable, and agent prune without --dry-run; every other command, the launch of an agent included, SHALL use the saved project as above.

#### Scenario: The project's files from its folder  {#s-c494}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and project proj has its own guide, project text, workflow section, first prompt and design template
- **WHEN** flume guide, flume prime --name a, flume prime --layers, flume prime --first-prompt, flume workflow show standard and flume task template design are run in the repository of proj, in a folder inside it and in a git worktree of it
- **THEN** each uses the files of project proj, and the prime text says that the agent works on project proj

#### Scenario: Outside a project's folder  {#s-5444}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** the same commands are run in the workspace folder and in the tasks repo
- **THEN** none of them uses the files of a project

#### Scenario: A new task from a project's folder  {#s-6545}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** flume task new is run in the repository of proj, in the workspace folder, in the tasks repo, and in the repository of proj with --workspace
- **THEN** the first task has the project proj and the others have no project

#### Scenario: An agent outside any project folder  {#s-6f30}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and agent a has the saved project proj
- **WHEN** flume guide is run with AGENT_NAME a in the workspace folder, and again in the repository of other
- **THEN** the first lists the guides of project proj and the second those of project other

#### Scenario: An agent whose saved project flume.yaml does not name  {#s-8849}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and agent w has the saved project web
- **WHEN** flume pack install with a local pack, flume task new, flume agent prune and flume pack list are run with AGENT_NAME w in the workspace folder with no --project, and then the pack install again with --workspace
- **THEN** the first three print a message naming agent w and project web to standard error, exit with code 1 and change nothing, pack list exits with code 0, and the last installs into workspace

#### Scenario: The tmux pane's name does not choose a project  {#s-8e26}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and agent a has the saved project proj
- **WHEN** flume guide and flume prime are run in the workspace folder, with AGENT_NAME unset, in a tmux pane named for agent a
- **THEN** neither uses the files of project proj

#### Scenario: A launch takes the folder's project  {#s-fb3a}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** flume agent --name a is run in the repository of other, then in the workspace folder, then with --workspace in the repository of other
- **THEN** the agent's saved project is other after the first and second runs and empty after the third, and only the first two give claude AGENT_PROJECT

### Requirement: --project names a project from anywhere  {#r-ec0d}
When a command that has a project scope is given --project P, flume SHALL use project P from any folder of the workspace; when flume.yaml names no project P, flume SHALL change nothing, print "flume: no project P in flume.yaml" to standard error, nothing to standard output, and exit with code 1. --project together with --workspace SHALL exit with code 2.

#### Scenario: Another project from a project folder, the workspace folder and the tasks repo  {#s-a30c}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** flume guide --project other and flume task new X --project other are run in the repository of proj, the workspace folder and the tasks repo
- **THEN** each uses project other

#### Scenario: A project flume.yaml does not name  {#s-35be}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** each command that has a project scope is run with --project nope
- **THEN** each prints flume: no project nope in flume.yaml to standard error and nothing to standard output, exits with code 1 and changes nothing

### Requirement: --workspace says the workspace from a project folder  {#r-0a5c}
The commands that change things, which are task new, pack install, update, remove, enable and disable, and agent (the launch), SHALL take --workspace, which makes the current project none.

#### Scenario: A change to the workspace from a project folder  {#s-c77e}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** flume pack install with a local pack is run in the repository of proj, and then again with --workspace
- **THEN** the first installs into projects/proj of the flume root and the second into workspace

#### Scenario: Both flags  {#s-72a4}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** a command that takes --workspace is given --workspace and --project proj
- **THEN** it exits with code 2 and changes nothing

### Requirement: --all-projects shows every project  {#r-3407}
task list, guide (the list), pack list, agent list and agent roles SHALL take --all-projects (the agent spec says what agent roles shows). task list SHALL then show every record, and agent list every agent of the workspace (of the whole computer outside any workspace, or with --all-workspaces); pack list SHALL show the workspace's packs and those of every project in flume.yaml; the guide list SHALL show, with the columns PROJECT, NAME and DESCRIPTION (and in --json the field project, empty for the workspace), the workspace's guides, then for each project of flume.yaml the guides that the project's own folder or packs have a file for. --all-projects with --project SHALL exit with code 2, and so SHALL --all-projects with a guide name.

#### Scenario: Every project's records  {#s-722b}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and an agent of the workspace in each
- **WHEN** flume guide --all-projects, flume pack list --all-projects and flume agent list --all-projects are run in the repository of proj
- **THEN** each shows what belongs to proj and to other, and the guide list names the project of each guide

#### Scenario: Agent list in a project folder  {#s-c992}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder, and of the workspace's agents one with the saved project proj and one with other
- **WHEN** flume agent list is run in the repository of proj, with --project other, and in the workspace folder
- **THEN** the first lists only the agents of proj, the second only those of other and the third every agent of the workspace

#### Scenario: All and one together  {#s-e9d9}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** guide, pack list and agent list are given --all-projects and --project proj
- **THEN** each exits with code 2

### Requirement: Help states the default project  {#r-92f9}
The --help of each command that has a project scope SHALL say which project it uses without --project.

#### Scenario: Help of every command  {#s-ec37}
*Verification*: **executable**
- **GIVEN** a workspace folder whose config.yaml names a tasks repo raft-flume inside it, whose flume.yaml names the projects proj and other, each a repository in the workspace folder
- **WHEN** --help of each command with a project scope is run
- **THEN** each names --project and the project of the folder you are in

### Requirement: Task update changes one field  {#r-6eca}
When flume task update is run with an ID, a field and a value, flume SHALL set that field in the task's task.yaml and print nothing else; the fields are title, kind, area, slug, project, parent, blocked-by, related and workflow (with the option --consent TEXT: see the workflow spec); a project SHALL be one that flume.yaml names, as for --project, or empty for none; for blocked-by and related the value is a comma separated list of IDs, and an empty value clears a field; an unknown field or a value that would break a rule of the task-files spec SHALL be refused with exit code 1 and the file left unchanged.

#### Scenario: Set blocked-by  {#s-9277}
*Verification*: **executable**
- **GIVEN** open tasks k7tm and q3rp
- **WHEN** flume task update k7tm blocked-by q3rp is run
- **THEN** the task.yaml of k7tm has blocked_by holding q3rp

#### Scenario: Unknown field refused  {#s-4fd6}
*Verification*: **executable**
- **GIVEN** an open task k7tm
- **WHEN** flume task update k7tm color red is run
- **THEN** the exit code is 1 and task.yaml is byte for byte unchanged

#### Scenario: Clear the parent  {#s-cf95}
*Verification*: **executable**
- **GIVEN** an open task with a parent
- **WHEN** flume task update with that task's ID, the field parent and an empty value is run
- **THEN** task.yaml has no parent field

#### Scenario: Update the project  {#s-0713}
*Verification*: **executable**
- **GIVEN** a workspace whose flume.yaml names web and api, and a task with project web
- **WHEN** flume task update is run for it with project api, with project nope and with project and an empty value
- **THEN** the first moves the folder to the tasks of api, the second exits with code 1 naming nope and changes nothing, and after the third the task has no project

### Requirement: Standard input is read to its end  {#r-1a30}
When flume task new, task write, task comment or agent handover write takes its text from standard input, flume SHALL read all of it to the end, waiting for text that has not arrived yet even when standard input does not block, and when standard input cannot be read it SHALL change nothing, print on standard error a message saying it cannot read standard input, with no usage text, and exit with code 1.

#### Scenario: Slow text on a non-blocking pipe  {#s-c4f9}
*Verification*: **executable**
- **GIVEN** a daemon running for a project, and standard input that is a non-blocking pipe whose text arrives in two pieces after flume has started
- **WHEN** flume task new with --body-file - and flume task write are each run many times
- **THEN** every run exits with code 0 and the stored text is the whole text sent

#### Scenario: Standard input that cannot be read  {#s-c19d}
*Verification*: **executable**
- **GIVEN** a daemon running, an open task, and a folder as standard input
- **WHEN** flume task new with --body-file -, task write, task comment with --body-file - and agent handover write are run
- **THEN** each exits with code 1, standard error says cannot read standard input and holds no usage text, and the tasks repository has no new commit

### Requirement: Task comment adds a comment  {#r-52c7}
When flume task comment is run with an ID and text (as an argument after --text, or from a file with --body-file PATH, where a dash means standard input), flume SHALL add the text as a comment per the task-files spec (appended to comments.md, each comment under a heading ### header), using the actor (AGENT_NAME when set; agent-<first 8 characters of CLAUDE_CODE_SESSION_ID> or agent-unknown when CLAUDECODE is set; see the workflow spec) as the author, and the operating system user name otherwise, and leave task.yaml and body.md unchanged; with neither --text nor --body-file it SHALL exit 2.

#### Scenario: Two comments in order  {#s-2660}
*Verification*: **executable**
- **GIVEN** an open task with the default body and AGENT_NAME set to scout
- **WHEN** flume task comment adds First and then adds Second
- **THEN** comments.md holds a header line ending in ", scout" and First, then a header line ending in ", scout" and Second, in that order

### Requirement: Task close and reopen change the state  {#r-7226}
When flume task close is run with an ID, flume SHALL resolve the task as done; when it is run with --dropped REASON, flume SHALL resolve it as dropped and add REASON as a comment (an empty or missing REASON is a usage error, exit code 2, with nothing changed); it SHALL take --consent TEXT, the human's words for closing a task with steps left (behaviour: the workflow spec, r-3f22), which together with --dropped is a usage error (exit code 2) with nothing changed; flume task close --help SHALL say that an agent needs --consent to close a task with steps left as done, that TEXT is the human's words, and that words another agent recorded on the task count when it says who recorded them; and when flume task reopen is run it SHALL reopen it, per the task-files spec; closing a resolved task or reopening an open task SHALL exit with code 1 and change nothing.

#### Scenario: Close twice  {#s-b27b}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** flume task close is run twice with its ID
- **THEN** the first exits with code 0 and the second with code 1, and the file is in resolved

#### Scenario: Close as dropped  {#s-e7f4}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** flume task close is run with its ID and --dropped Duplicate of abcd, and a second task is closed with --dropped and an empty reason
- **THEN** the first exits with code 0, its folder is in archive/tasks with resolution dropped and its comments hold Duplicate of abcd, and the second exits with code 2 and stays open

#### Scenario: Close takes the human's words  {#s-74d9}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** flume task close is run with its ID, --dropped and --consent, and then flume task close --help
- **THEN** the first exits with code 2 and the task stays open without a comment, and the help names --consent, steps left, the human's words and who recorded them

### Requirement: Step go help says what an agent needs  {#r-7811}
When flume task step go --help is run, flume SHALL name --consent TEXT and say that an agent must give the human's words with it, that the human may leave it out, and that words another agent recorded on the task count when it says who recorded them; and neither this help nor that of flume task step SHALL say that only the human moves a task (behaviour: the workflow spec, r-51ae).

*Intent*: i-1453

#### Scenario: The help of step go  {#s-29a7}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume task step go --help and flume task step --help are run
- **THEN** the first names --consent, the human's words and who recorded them, neither holds only the human, and both exit with code 0

### Requirement: Closing a blocker names or unblocks its dependents  {#r-7bf2}
When flume task close is run on a task that open tasks list in blocked_by, flume SHALL close it and print to standard error "N open tasks list ID as blocked-by: IDS" ("1 open task lists" for one), IDS separated by a comma and a space, leaving those tasks unchanged; with --unblock it SHALL instead remove the ID from the blocked_by of each of them as part of the same change (the field removed when nothing is left) and print "removed ID from blocked-by of: IDS" to standard error; tasks of every project count. flume SHALL NOT refuse to claim, assign or close a task because of its blocked_by. flume task update --help SHALL say that blocked-by and related are plain records that flume neither enforces nor clears, except by close --unblock.

#### Scenario: Close warns of dependents  {#s-b7e3}
*Verification*: **executable**
- **GIVEN** an open task A and two open tasks that list A in blocked_by
- **WHEN** flume task close is run with A's ID
- **THEN** it exits with code 0, standard error holds 2 open tasks list A as blocked-by followed by both IDs, standard output is empty, and both tasks still list A

#### Scenario: Close and unblock  {#s-6628}
*Verification*: **executable**
- **GIVEN** an open task A, an open task with blocked_by A, and an open task with blocked_by A and B
- **WHEN** flume task close is run with A's ID and --unblock
- **THEN** the first has no blocked_by, the second lists only B, standard error names both as removed, and one new commit holds the close and both changes

#### Scenario: Help says relations are not enforced  {#s-f5ff}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume task update --help is run
- **THEN** the output says that blocked-by and related are plain records and names --unblock

### Requirement: Closing an epic needs every child resolved  {#r-e453}
If flume task close is run, with or without --dropped, on an epic that has an open child (an open task whose parent is the epic), then flume SHALL exit with code 1, change nothing and print an error that names the ID of each open child and says to close each one first.

#### Scenario: Open children refuse the close  {#s-3a09}
*Verification*: **executable**
- **GIVEN** an open epic with two open children and one resolved child
- **WHEN** flume task close is run with the epic's ID, and then again with --dropped Not needed
- **THEN** each exits with code 1 and names the two open children and not the resolved one, saying to close each one first, and the epic's folder is unchanged and still open

#### Scenario: An epic with no open child closes  {#s-ca38}
*Verification*: **executable**
- **GIVEN** an open epic with no children, and an open epic whose only child is resolved
- **WHEN** flume task close is run with the ID of each
- **THEN** each exits with code 0 and both epics are resolved

### Requirement: Check runs the task file check  {#r-b850}
When flume check is run, it SHALL print the result of the check described in the task-files spec, one problem per line, and exit with code 0 when there are none and 1 otherwise; it SHALL work without a running daemon.

#### Scenario: Check offline  {#s-8645}
*Verification*: **executable**
- **GIVEN** no daemon running and a project with one task whose id differs from its folder name
- **WHEN** flume check is run
- **THEN** one problem line names that task folder and the exit code is 1

### Requirement: Check reports bad guides  {#r-353a}
When flume check is run, it SHALL also report each guide file (workspace/guides/NAME.md or projects/PROJECT/guides/NAME.md of the flume root) whose front matter is missing, unparsable, not flat, has a name differing from the file name, or has no description, as one problem naming the file; and each guide file named list (the name flume guide list takes) as one problem naming the file. A front matter block with nothing between its two --- lines SHALL be reported as front matter is empty (needs name, description), and a front matter with no name field as front matter field name missing; neither message SHALL contain the word undefined.

#### Scenario: Guide named list  {#s-26d5}
*Verification*: **executable**
- **GIVEN** a workspace/guides/list.md with front matter name list and description Ship it
- **WHEN** flume check is run
- **THEN** one problem line names workspace/guides/list.md and the exit code is 1

#### Scenario: Guide without front matter  {#s-0630}
*Verification*: **executable**
- **GIVEN** a workspace/guides/deploy.md with no front matter
- **WHEN** flume check is run
- **THEN** one problem line names workspace/guides/deploy.md and the exit code is 1

#### Scenario: Guide with an empty front matter block  {#s-bd05}
*Verification*: **executable**
- **GIVEN** a workspace/guides/deploy.md whose front matter is two --- lines with nothing between them
- **WHEN** flume check is run
- **THEN** one problem line names workspace/guides/deploy.md and says front matter is empty (needs name, description), the output does not contain the word undefined, and the exit code is 1

#### Scenario: Guide with no name field  {#s-513ff}
*Verification*: **executable**
- **GIVEN** a workspace/guides/deploy.md whose front matter holds only description Ship it
- **WHEN** flume check is run
- **THEN** one problem line names workspace/guides/deploy.md and says front matter field name missing, the output does not contain the word undefined, and the exit code is 1

### Requirement: Status takes --json  {#r-9bef}

When flume status is run with --json, flume SHALL print one JSON object on standard output with the keys running (true or false), address, root, version and commit (and, when the daemon serves a workspace, push, see the push spec), and exit with the same code as without --json.

#### Scenario: Status as JSON when running  {#s-458a}

*Verification*: **executable**
- **GIVEN** a daemon running in a workspace
- **WHEN** flume status --json is run
- **THEN** standard output is one JSON object with running true, the daemon's address, the task root, the daemon's version and commit, and how pushing stands, and the exit code is 0

#### Scenario: Status shows the daemon version  {#s-7f95}

*Verification*: **executable**
- **GIVEN** a daemon running
- **WHEN** flume status is run
- **THEN** standard output has a line starting with version that holds the daemon's version and commit, and the exit code is 0

#### Scenario: Status as JSON when stopped  {#s-7007}

*Verification*: **executable**
- **GIVEN** a workspace with no daemon running
- **WHEN** flume status --json is run
- **THEN** standard output is one JSON object with running false and null address and root, and the exit code is 1

### Requirement: Check takes --json  {#r-d801}

When flume check is run with --json, flume SHALL print one JSON array on standard output, with one object per problem holding path and message (an empty array when there are none), and exit with the same code as without --json.

#### Scenario: Check as JSON with no problems  {#s-938a}

*Verification*: **executable**
- **GIVEN** no daemon running and valid task files
- **WHEN** flume check --json is run
- **THEN** standard output is an empty JSON array and the exit code is 0

#### Scenario: Check as JSON with a problem  {#s-2e9d}

*Verification*: **executable**
- **GIVEN** no daemon running and a task whose id differs from its folder name
- **WHEN** flume check --json is run
- **THEN** standard output is a JSON array of one object whose path names that task folder and whose message is not empty, and the exit code is 1

### Requirement: Layers print merged documents  {#r-7ebf}
When flume prime is run with --layers (and --project P, --role R and --name N when given; else the current project, and the role of the named agent), flume SHALL print to standard output the merged orientation text, then the workspace's text when it has any, then the project's text when a project is known, then the role's text when a role is given (no workflow: flume workflow show NAME prints one, layers spec, r-bc5c), each as text holding the same text that flume prime holds for it with placeholders left as written, and exit with code 0, reading the files without a daemon. When flume prime is run with --first-prompt, flume SHALL print the first prompt (the text under its H1 of the merged first-prompt document) instead of the prime text, and with --layers the document marked as below. When flume guide NAME or flume task template PART is run with --layers (for the current project), flume SHALL print that merged document the same way. flume prime SHALL refuse --json without --layers.

#### Scenario: A project's override in the layers  {#s-0117}
*Verification*: **executable**
- **GIVEN** no daemon running, a workspace whose workspace-layer workflow file has a section Extra and a project folder acme whose workflow file replaces Extra
- **WHEN** flume workflow show standard --project acme and flume prime --layers --project acme are run
- **THEN** the first holds the whole workflow with the section Extra showing the project's text, the second holds the orientation and none of the workflow, and each exit code is 0

#### Scenario: Guide, template and first prompt print their documents  {#s-d4a8}
*Verification*: **executable**
- **GIVEN** no daemon running, and a workspace role file, a workspace-layer workspace.md, a workspace guide, a workspace template for body and a workspace first prompt
- **WHEN** flume prime --layers --role NAME, flume guide NAME --layers, flume task template body --layers and flume prime --first-prompt --layers are run
- **THEN** each prints its merged text to standard output and exits with code 0, and the prime one holds the orientation, workspace and role texts in that order

### Requirement: Layers mark the source of each section  {#r-7c9b}
When flume prime, flume guide or flume task template is run with --layers, or flume workflow show with a name, flume SHALL print before each section's heading a line of the form "<!-- from: FILES -->", where FILES names, separated by commas, the files the section's text came from, each named as the layer errors name it (for example flume/workspace/workflows/standard/workflow.md or flume/projects/acme/workflows/standard/workflow.md).

#### Scenario: Sources of an overridden document  {#s-9c6a}
*Verification*: **executable**
- **GIVEN** no daemon running, and the workspace and project of the previous scenario with a project section added
- **WHEN** flume workflow show standard --project acme is run
- **THEN** the line before the heading Extra names the project's workflow file, and the line before a section only the workspace file has names the workspace file, and the exit code is 0

### Requirement: Layers take --json  {#r-a44b}
When flume guide NAME, flume task template PART or flume prime --first-prompt is run with --layers and --json, flume SHALL print one JSON object on standard output holding the document's root section, with the fields level, name, text, sources (the list of files its text came from) and children (the same shape, one per sub-section, in order), and exit with code 0. When flume prime is run with --layers and --json, flume SHALL print one JSON object with the fields orientation, workspace, project and role, each such a root section (workspace, project and role only when there is one).

#### Scenario: Layers as JSON  {#s-abcd}
*Verification*: **executable**
- **GIVEN** no daemon running and a workspace whose workspace-layer workflow file has a section Extra
- **WHEN** flume workflow show standard --json and flume prime --layers --json are run
- **THEN** the first prints one JSON object with children including an object named Extra with a sources list naming the workspace-layer workflow file, the second one JSON object with the field orientation and no field workflow, and each exit code is 0

### Requirement: A layer error stops --layers  {#r-1413}
When flume prime, flume guide or flume task template is run with --layers, or flume workflow show with a name, and a layer of the document has an error, flume SHALL print each error to standard error with the file, the line and the heading, print nothing to standard output and exit with code 1.

#### Scenario: A broken project layer  {#s-830d}
*Verification*: **executable**
- **GIVEN** no daemon running and a project workflow file with a heading that matches nothing below it
- **WHEN** flume workflow show standard --project acme is run
- **THEN** standard error names the project's workflow file, the line and the heading, standard output is empty, and the exit code is 1

#### Scenario: A document no layer has  {#s-f7b7}
*Verification*: **executable**
- **GIVEN** no daemon running and a workspace with no guide named nope
- **WHEN** flume guide nope --layers is run
- **THEN** standard error names the guide, standard output is empty, and the exit code is 1

### Requirement: Layers refuse a bad template name  {#r-383a}
When flume task template is run with --layers and a name that is not a plain name, flume SHALL print a message to standard error, print nothing on standard output and exit with code 1.

#### Scenario: A name that is not plain  {#s-ce44}
*Verification*: **executable**
- **GIVEN** no daemon running
- **WHEN** flume task template ../escape --layers is run
- **THEN** standard error names it, standard output is empty and the exit code is 1

### Requirement: help layers  {#r-32c3}
When flume help layers is run, flume SHALL print a guide to standard output and exit with code 0, and the guide SHALL name the layers in their merge order (base, workspace packs, workspace, project packs, project) and say that the later layer wins; SHALL say that a heading in an overlay is placed by its name and list the tags add, append, remove and replace; SHALL say that flume check reports layer errors and bad guide front matter; and SHALL give the steps to write a guide: the file workspace/guides/NAME.md or projects/PROJECT/guides/NAME.md of the flume root, its front matter fields name (equal to the file name) and description, running flume check, viewing it with flume guide NAME --layers, and committing the file yourself. It SHALL also say how to write a workflow with steps: the folder workflows/NAME, workflow.yaml with needs and writes, instructions/STEP.md, templates/PART.md, changing one part in a higher layer, and what flume check reports. flume help usage SHALL name flume task step, step complete, step back and step go, and point to flume help layers. When flume guide --help is run, its output SHALL name flume help layers.

#### Scenario: The layers guide names the layers in order  {#s-83c3}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help layers is run
- **THEN** standard output names base, workspace packs, workspace, project packs and project in that order, says the later layer wins, lists the tags add, append, remove and replace, and the exit code is 0

#### Scenario: The layers guide gives the steps to write a guide  {#s-5850}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help layers is run
- **THEN** standard output holds workspace/guides/NAME.md, projects/PROJECT/guides/NAME.md, flume check, flume guide NAME --layers and the word commit, and the exit code is 0

#### Scenario: The help covers workflow steps  {#s-0a59}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help layers and flume help usage are run
- **THEN** the first holds workflow.yaml, needs, writes, instructions/, templates/ and flume check, the second holds flume task step, step complete, step back, step go and flume help layers, and each exit code is 0

#### Scenario: Guide help names the layers guide  {#s-1ce5}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume guide --help is run
- **THEN** standard output holds flume help layers and the exit code is 0

### Requirement: help packs  {#r-aad9}
When flume help packs is run, flume SHALL print a guide to standard output and exit with code 0, and the guide SHALL say that a pack is a folder of layer files with a pack.yaml, that it is merged as a layer between the base and the layers the user writes, and point to flume help layers; SHALL name the pack commands list, install (with a path, with no path to list a source's packs, with --ref, and with --builtin), update, remove, enable and disable, and the --project option; SHALL say that install asks before it replaces a pack and that --force answers yes; and SHALL give the steps to write a pack: the folder layout, the name and description fields of pack.yaml, flume check, viewing the layers with --layers, and publishing the pack in a git repository. When flume pack --help is run, its output SHALL name flume help packs.

#### Scenario: The packs guide says what a pack is  {#s-d0bf}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help packs is run
- **THEN** standard output holds pack.yaml, the words base and flume help layers, and the exit code is 0

#### Scenario: The packs guide names the pack commands  {#s-807f}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help packs is run
- **THEN** standard output holds pack list, pack install, --builtin, pack update, pack remove, pack enable, pack disable and --project, and the exit code is 0

#### Scenario: The packs guide gives the steps to write a pack  {#s-30a9}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume help packs is run
- **THEN** standard output holds the words name and description, flume check, --layers, and git, and the exit code is 0

#### Scenario: Pack help names the packs guide  {#s-7dd0}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume pack --help is run
- **THEN** standard output holds flume help packs and the exit code is 0

### Requirement: help changelog  {#r-fb6c}
When flume help changelog is run, flume SHALL print flume's own CHANGELOG.md to standard output as written and exit with code 0.

#### Scenario: The changelog is printed  {#s-fb61}
*Verification*: **executable**
- **GIVEN** any checkout
- **WHEN** flume help changelog is run
- **THEN** standard output begins with the line "# Changelog", holds a line starting "## Unreleased", and the exit code is 0

### Requirement: The old command names are gone  {#r-fb6d}
When flume stop, flume bug or flume preview is run, flume SHALL treat it as an unknown command: print a usage error to standard error and exit with code 2.

#### Scenario: Removed commands  {#s-fb62}
*Verification*: **executable**
- **GIVEN** any checkout
- **WHEN** flume stop, flume bug and flume preview are run
- **THEN** each exits with code 2

### Requirement: statusline  {#r-c0d3}
When the user runs "flume statusline --help", flume SHALL describe the command as a Claude Code status line command that reports the agent's context use (the behaviour is the agent spec's Context reporting requirement), and "flume help setup" SHALL explain how to add it to a project-level .claude/settings.json.

#### Scenario: Setup help names statusline  {#s-c0d4}
*Verification*: **executable**
- **GIVEN** nothing
- **WHEN** the user runs flume help setup
- **THEN** the output holds "flume statusline" and "statusLine" and the exit code is 0

### Requirement: A name asked for that does not exist  {#r-5f3a}
When flume guide NAME is run and no layer (base, packs, workspace or project) has a file of that name, flume SHALL print flume: no guide named 'NAME' (flume guide list shows the guides) to standard error, print nothing to standard output and exit with code 1. When flume prime --role ROLE is run and no layer has a role file of that name, flume SHALL print flume: no role ROLE (flume agent roles lists the roles) to standard error, print nothing to standard output and exit with code 1.

#### Scenario: A missing guide and a missing role  {#s-e0b2}
*Verification*: **executable**
- **GIVEN** a running daemon and no guide nope and no role nope in any layer
- **WHEN** flume guide nope and flume prime --name a --role nope are run
- **THEN** standard error holds flume: no guide named 'nope' (flume guide list shows the guides) and flume: no role nope (flume agent roles lists the roles), standard output is empty and both exit with code 1

### Requirement: A daemon from another flume is warned about  {#r-ae9b}

When a flume command talks to the daemon and the daemon's version or commit differs from the running flume's own, flume SHALL print one line on standard error, "flume: the daemon runs <daemon version> (<commit>) but this flume is <version> (<commit>); restart flume serve (flume serve stop, then flume serve)", at most once per command, and carry on: standard output and the exit code SHALL be the same as without the warning. The text printed by flume prime and flume agent SHALL also hold the line, in a daemon_version_mismatch element. When the versions match, flume SHALL print no such line.

#### Scenario: Mismatch warns on standard error  {#s-49e9}

*Verification*: **executable**
- **GIVEN** a daemon running, and a flume whose version differs from the daemon's
- **WHEN** flume status --json is run
- **THEN** standard error holds exactly one line starting with "flume: the daemon runs" and ending with "restart flume serve (flume serve stop, then flume serve)", standard output is one JSON object, and the exit code is 0

#### Scenario: Match prints no warning  {#s-46c5}

*Verification*: **executable**
- **GIVEN** a daemon started by the same flume that runs the command
- **WHEN** flume status is run
- **THEN** standard error is empty

#### Scenario: Prime holds the warning  {#s-4887}

*Verification*: **executable**
- **GIVEN** a daemon running, and a flume whose version differs from the daemon's
- **WHEN** flume prime --name alpha is run
- **THEN** standard output holds a daemon_version_mismatch element with the warning line

### Requirement: doctor runs the capability checks  {#r-9271}
When the user runs "flume doctor", flume SHALL try each capability it relies on, each on its own with its own time limit, and print one line for each with its status (ok, failed, timed out or unknown) and the reason; for a status other than ok it SHALL also print what flume loses without the capability. The checks are: node and git are found with their versions; the daemon answers on localhost; the workspace and the tasks repo can be read and written; tmux answers and panes and their tags can be read; the agent's name (AGENT_NAME) reaches its commands; the Claude Code session ID reaches its commands; the session's transcript can be found and read; flume statusline has run for this agent; the address of Claude Code's inbox reaches the agent's commands (never printed); CLAUDE_CODE_DISABLE_BACKGROUND_TASKS does not switch background commands off; and the web UI is built and no older than its source, where a failed reason names the commands to run, npm ci --omit=dev and npm run build. A check that fails, hangs past its limit or crashes SHALL be a result (failed, timed out or failed), and the other checks SHALL still run. The first line SHALL say whether the run was by the human in a shell or by an agent (the actor of the command, as for task history), with the flume, Claude Code and operating system versions; the six checks that need an agent SHALL be unknown when run in a shell. The statusline check SHALL be ok when the agent's saved entry records that flume statusline reported for this session (a context figure read from the transcript does not count), failed, with a reason saying a brand-new session may not have reported yet, when the entry can be read and records no such report, and unknown when there is no agent name or session ID or the entry cannot be read. Where a config key fits a failed check, the line SHALL name it as a suggestion (for tmux: leave agents: managed off). The command SHALL change no setting, start no daemon, type nothing into a pane and remove its own test files, and the checks' lines and the saved result SHALL hold no names, paths or task text (the web UI lines of the requirement "serve and doctor say how the web UI is reached" are printed only). With --json it SHALL print one JSON object with the same data plus saved, file and ui, and nothing else on standard output. The exit code is 0 when the checks ran. flume doctor has no project scope. Ticket: fl-hjfb.

#### Scenario: Every check prints a line  {#s-ede3}
*Verification*: **executable**
- **GIVEN** a workspace with a running daemon and the human's shell (no agent name set)
- **WHEN** the user runs flume doctor
- **THEN** standard output has a line for each of the eleven checks, the first line says shell run, the six agent checks say unknown, the daemon check says ok, and the exit code is 0

#### Scenario: Without a daemon the check fails and the rest run  {#s-11b5}
*Verification*: **executable**
- **GIVEN** a workspace with no daemon running
- **WHEN** the user runs flume doctor --json
- **THEN** the daemon check is failed with what flume loses, the files check is ok, and no path of the workspace appears anywhere in the output

#### Scenario: A hanging check is a result  {#s-937d}
*Verification*: **executable**
- **GIVEN** a workspace and a tmux that does not answer within the limit
- **WHEN** the user runs flume doctor --json with a short limit
- **THEN** the tmux check is timed out, the text output shows TIMED OUT, a space and the check's name, the other checks all have a status, and the exit code is 0

#### Scenario: An agent run says agent and reads its identity  {#s-cae5}
*Verification*: **executable**
- **GIVEN** a workspace with a running daemon, AGENT_NAME alpha and a Claude Code session ID in the environment, and a transcript file of that session with a usage figure
- **WHEN** the agent runs flume doctor --json, and again with the address of an inbox and CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1 in the environment
- **THEN** the kind is agent, the agent name, session ID and transcript checks are ok, and the statusline check is unknown because there is no saved entry; the inbox check is failed and then ok, the background commands check ok and then failed, and the address is nowhere in the output

#### Scenario: The statusline check reads the agent's entry  {#s-de56}
*Verification*: **executable**
- **GIVEN** a workspace with a running daemon, a saved entry for agent alpha, launched in the workspace, whose context was recorded for session sess-1 from a transcript read only, and AGENT_NAME alpha and session ID sess-1 in the environment
- **WHEN** the agent runs flume doctor --json, then flume statusline reports for session sess-1 through the daemon, then the agent runs flume doctor --json again
- **THEN** the statusline check is failed the first time and ok the second

#### Scenario: A failed tmux check suggests a config key  {#s-16d1}
*Verification*: **executable**
- **GIVEN** a workspace and a tmux that is not found
- **WHEN** the user runs flume doctor
- **THEN** the tmux line is failed, names agents: managed as a suggestion, and the config file is unchanged

### Requirement: doctor saves its result  {#r-ecc8}
When flume doctor has run its checks, flume SHALL save the result as one YAML file environment/<UTC timestamp>-<shell|agent>.yaml in the tasks repo, holding the time, the kind of run, the flume, Claude Code, node and operating system versions and every check's result, and keep earlier files. With a daemon reachable the daemon SHALL write and commit the file and flume SHALL say it is saved and committed; with none answering flume SHALL write the file itself, uncommitted, and say so; when a daemon answers but refuses the result (for example an older daemon without the endpoint) flume SHALL NOT write the file, and SHALL say it was not saved because the daemon refused it and an older daemon needs a restart by the human; when it cannot write either, flume SHALL print the result and say it was not saved. Ticket: fl-hjfb.

#### Scenario: Saved and committed through the daemon  {#s-7a3a}
*Verification*: **executable**
- **GIVEN** a workspace with a running daemon
- **WHEN** the user runs flume doctor twice
- **THEN** the tasks repo holds two files in environment named with a UTC timestamp and shell, each valid YAML with the checks, each committed alone, and the output names the file

#### Scenario: Written uncommitted without a daemon  {#s-ad22}
*Verification*: **executable**
- **GIVEN** a workspace with no daemon
- **WHEN** the user runs flume doctor
- **THEN** the file exists in environment, git shows it as untracked, and the output says uncommitted

#### Scenario: A daemon that refuses is not worked around  {#s-736b}
*Verification*: **executable**
- **GIVEN** a workspace and a daemon address that answers every request with 404
- **WHEN** the user runs flume doctor
- **THEN** the output says not saved and that the daemon refused it, the tasks repo has no environment file, and the exit code is 0

#### Scenario: A read-only tasks repo  {#s-af05}
*Verification*: **executable**
- **GIVEN** a workspace with no daemon whose tasks repo can be read but not written
- **WHEN** the user runs flume doctor
- **THEN** the files check is failed with a reason saying it can be read but not written, the result is printed, the output says not saved, and the exit code is 0

#### Scenario: Not saved when nothing can be written  {#s-fe18}
*Verification*: **executable**
- **GIVEN** a folder that is not in a workspace and no daemon
- **WHEN** the user runs flume doctor
- **THEN** the checks are printed, the output says the result was not saved, and the exit code is 0

### Requirement: doctor --last prints the saved results  {#r-872b}
When the user runs "flume doctor --last", flume SHALL print the latest saved result of each kind (shell, agent) from the tasks repo without running any check, saying "no saved <kind> result" for a kind with none; with --json it SHALL print one object with the keys shell and agent, each a result or null. Outside a workspace it SHALL print an error and exit 1. Ticket: fl-hjfb.

#### Scenario: The latest of each kind  {#s-1b0e}
*Verification*: **executable**
- **GIVEN** a workspace with a saved shell result, then a later one, and no agent result
- **WHEN** the user runs flume doctor --last, and flume doctor --last --json
- **THEN** the text holds the later result's time and "no saved agent result", the object has the later shell result and agent null, and no check ran (no new file)

### Requirement: The settings of .flume/config.yaml  {#r-a90a}

The file .flume/config.yaml of the workspace folder SHALL hold what belongs to this computer and this copy of the workspace, and is never in git: root (the tasks repo), push_tasks_repo, agents, agents_max, remote_control, context_notice_tokens, context_final_tokens, context_restart_minutes, notify_through_inbox (true or false, see the agent spec's requirement "Claude Code's inbox wakes an agent when switched on"; false when it is missing), notification_overdue_minutes (see the agent spec's requirement "The human sees what stays unread"), daemon_port (the port flume serve listens on) and ui_url (the address the human opens the web UI at, as http or https with a host and perhaps a port, and no path; its host is answered as the documents spec says). The file .flume/.env beside it SHALL hold the login of the web UI (documents spec); only the human writes it, and it is never in git. flume clone SHALL give a new workspace no daemon_port, no ui_url and no .flume/.env. A ui_url that is not such an address opens nothing.

*Intent*: i-48be, i-6093, i-af3e

#### Scenario: A clone carries no setting of the other computer  {#s-5334}

*Verification*: **executable**

- **GIVEN** a workspace whose config.yaml holds daemon_port and ui_url and that has a login in .flume/.env, with a tasks repo
- **WHEN** flume clone of the tasks repo is run in a new folder
- **THEN** the new config.yaml holds neither daemon_port nor ui_url, and there is no .flume/.env

#### Scenario: A ui_url that is not an address  {#s-3227}

*Verification*: **executable**

- **GIVEN** a workspace whose ui_url has a path, or no scheme
- **WHEN** the daemon is asked for /docs with that host name
- **THEN** the status is 403

### Requirement: The daemon's port can be set  {#r-6b69}

When daemon_port is set, flume serve with no --port SHALL listen on that port, and --port SHALL override it for that run. When the port to use is not a port number (1 to 65535 for daemon_port) or is in use, flume serve SHALL say so on standard error and exit with code 1.

*Intent*: i-48be

#### Scenario: Serve listens on daemon_port  {#s-84b8}

*Verification*: **executable**

- **GIVEN** a workspace whose daemon_port names a free port
- **WHEN** flume serve is run, and later flume serve --port 0
- **THEN** the first prints an address with that port, and the second one with another port

#### Scenario: A daemon_port that cannot be used  {#s-cc18}

*Verification*: **executable**

- **GIVEN** a workspace whose daemon_port is not a number, is 0 or is over 65535, or names a port in use
- **WHEN** flume serve is run
- **THEN** it exits 1 with a message naming daemon_port and no daemon.json is written

### Requirement: ui link prints the address of a file or folder  {#r-2de9}

When flume ui link PATH is run, flume SHALL read PATH from the current folder, or as absolute, and print one line holding the web UI's address of that file or folder: the address of the UI, then /docs, the repo's name and the path inside the repo, each name percent-encoded by itself, ending in / for a folder. With no PATH it SHALL print the address of the UI followed by /docs. The address of the UI is ui_url, with daemon_port added when ui_url names no port and daemon_port is not 80 or 443, else the address of the running daemon. Where repos lie inside one another, flume SHALL take the one that shows PATH. With --json it SHALL print one JSON object with the field url. It SHALL change nothing and has no project scope.

*Intent*: i-5cc2

#### Scenario: A document in a project  {#s-c559}

*Verification*: **executable**

- **GIVEN** a workspace whose ui_url is https://box.tail1.ts.net and daemon_port is 4517, with a project proj holding docs/one.md, and no daemon
- **WHEN** flume ui link docs/one.md is run in proj, then with the absolute path from the workspace folder, then with --json
- **THEN** the first two print https://box.tail1.ts.net:4517/docs/proj/docs/one.md and the third an object whose url is that address

#### Scenario: Home, folders, images and the flume root  {#s-0444}

*Verification*: **executable**

- **GIVEN** a workspace with a ui_url, a project holding a folder and a PNG, and a file in the flume root
- **WHEN** flume ui link is run with no path, and on the project's top folder, the folder, the PNG and the file of the flume root
- **THEN** each prints its address under /docs, the two folders ending in /

#### Scenario: Hidden files and folders  {#s-a0a6}

*Verification*: **executable**

- **GIVEN** a workspace with a ui_url and a project holding a file whose name starts with a dot and a folder whose name does, with a file in it
- **WHEN** flume ui link is run on the file, the folder and the file in it
- **THEN** each prints its address under /docs, the folder's ending in /

#### Scenario: Names are encoded one by one  {#s-9d5f}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI, no ui_url, and a file whose folder and name hold spaces, # and %
- **WHEN** flume ui link is run on it and the printed address's path is requested from the daemon
- **THEN** the address is on 127.0.0.1 at the daemon's port, each segment is percent-encoded and the daemon answers 200

#### Scenario: A repo inside another  {#s-fbe9}

*Verification*: **executable**

- **GIVEN** a workspace that is itself the tasks repo and holds the repository of a project
- **WHEN** flume ui link is run on a file of the project and on a file of the tasks repo
- **THEN** the first address names the project and the second the tasks repo

#### Scenario: The port is added or left out  {#s-fa89}

*Verification*: **executable**

- **GIVEN** a workspace whose ui_url names a port, or has none with daemon_port unset, 80, 443 or 4517
- **WHEN** flume ui link is run
- **THEN** only the address of ui_url with no port and daemon_port 4517 gets a port added

### Requirement: ui link says why it has no address  {#r-2deb}

When the file or folder does not exist, is outside the workspace, or is one the web UI does not show, flume ui link SHALL print the reason on standard error and nothing on standard output, and exit with code 1. When ui_url is not set and no daemon is running it SHALL say that no address is configured, and when ui_url cannot be read it SHALL say why, each on standard error with exit code 1, with or without --json.

#### Scenario: A path with no address  {#s-84b6}

*Verification*: **executable**

- **GIVEN** a workspace with a ui_url, a git-ignored file, a binary file, a file of .git, a folder with only ignored files, a file of the workspace in no repo, and a file outside the workspace
- **WHEN** flume ui link is run on each of them and on a missing file
- **THEN** each exits 1, prints nothing on standard output and names its reason on standard error

#### Scenario: No address configured  {#s-fde0}

*Verification*: **executable**

- **GIVEN** a workspace with no ui_url and no daemon
- **WHEN** flume ui link is run, with and without --json
- **THEN** each exits 1, standard error says no address is configured and standard output is empty

#### Scenario: A ui_url that cannot be read  {#s-87fa}

*Verification*: **executable**

- **GIVEN** a workspace whose ui_url has no scheme
- **WHEN** flume ui link is run
- **THEN** it exits 1 and standard error names ui_url

### Requirement: ui hash-password makes the lines of the login  {#r-9d51}

When flume ui hash-password USERNAME is run, flume SHALL take a password, typed twice at a terminal without being shown, or else read from standard input with one line end at its end dropped, and SHALL print on standard output exactly two lines for the file .flume/.env: FLUME_UI_USERNAME= with the username, and FLUME_UI_PASSWORD_HASH= with a salted hash of the password that holds only letters, digits, colons, hyphens and underscores. Everything else it says goes to standard error. It SHALL write no file, need no daemon and no workspace, and never print the password. An empty password, one of more than one line, two typed passwords that differ, and a username that is empty, is not plain ASCII or would not be read back unchanged from such a file SHALL be refused, with nothing on standard output and exit code 1. Ctrl-C at the prompt SHALL end it in the same way, and the terminal SHALL be left as it was.

*Intent*: i-af3e, i-733d

#### Scenario: The lines for the file  {#s-00d1}

*Verification*: **executable**

- **GIVEN** a folder that is no workspace, and no daemon
- **WHEN** flume ui hash-password jo is run with a password and a line end on standard input
- **THEN** standard output is the two lines and nothing else, the password is in neither output, no file was written, and the hash is one of that password without the line end

#### Scenario: Each hash has its own salt  {#s-bd2c}

*Verification*: **executable**

- **GIVEN** one username and one password
- **WHEN** flume ui hash-password is run twice with them
- **THEN** the two hashes differ

#### Scenario: What cannot be a login  {#s-6770}

*Verification*: **executable**

- **GIVEN** an empty password, one of two lines, and usernames that are empty, not ASCII, or hold quotes, a comment sign or spaces that the file would not give back
- **WHEN** flume ui hash-password is run with each
- **THEN** each exits 1 with the reason on standard error and nothing on standard output

#### Scenario: Typing the password  {#s-6f8b}

*Verification*: **executable**

- **GIVEN** a terminal
- **WHEN** a password is typed twice, with a corrected mistake; then two that differ; then Ctrl-C is pressed
- **THEN** nothing typed is shown, the first gives the two lines, the others give none and exit 1, and each time the terminal is as it was

### Requirement: serve and doctor say how the web UI is reached  {#r-2ba4}

When ui_url is set, flume serve SHALL, on standard error after it has started, and flume doctor SHALL, after its checks, name the address to open on the phone (ui_url with its port, followed by /docs). When ui_url is set and daemon_port is not, both SHALL say to set daemon_port; when ui_url cannot be read, both SHALL say why, and flume serve SHALL still start. When ui_url is set, both SHALL also say that no login is set, or what is wrong with it (the file, and the setting or the line), and nothing of a login that is right. flume doctor SHALL print these and, with --json, give them in the field ui (address, problems and login, which is null when ui_url is not set and else has state, one of none, set and wrong, and message, null when set), and SHALL NOT put them in the saved result. Neither runs Tailscale.

A running flume serve SHALL say what is wrong with the login on standard error once, when a request from the host of ui_url first meets it, and again only when that changes; what it said at its start it does not repeat. No message SHALL hold a value from .flume/.env.

*Intent*: i-5cc2, i-48be, i-af3e

#### Scenario: Serve names the address  {#s-a21f}

*Verification*: **executable**

- **GIVEN** a workspace with ui_url and daemon_port
- **WHEN** flume serve is run
- **THEN** standard error holds the address with the port and /docs, and nothing about setting daemon_port

#### Scenario: Serve with something missing  {#s-ce13}

*Verification*: **executable**

- **GIVEN** a workspace with ui_url and no daemon_port, and one whose ui_url has no scheme
- **WHEN** flume serve is run in each
- **THEN** both start, the first says to set daemon_port and the second names ui_url

#### Scenario: Doctor prints the address and keeps it out of the file  {#s-16c3}

*Verification*: **executable**

- **GIVEN** a workspace with ui_url and daemon_port
- **WHEN** flume doctor and flume doctor --json are run
- **THEN** both give the address with /docs, and the saved files hold neither the host name nor the port

#### Scenario: Both say how the login stands  {#s-2350}

*Verification*: **executable**

- **GIVEN** a workspace with ui_url and no login; with a login that is right; with only the username; with a misspelled name; and one with a login that is wrong and no ui_url
- **WHEN** flume serve, flume doctor and flume doctor --json are run
- **THEN** they say that no login is set, nothing, that the hash is missing, which line is wrong, and nothing; no output and no saved file holds a value of .flume/.env

#### Scenario: A running daemon says a problem once  {#s-11c5}

*Verification*: **executable**

- **GIVEN** a running flume serve that said at its start that the hash is missing
- **WHEN** the host of ui_url asks for /docs twice, then the file has the hash and no username and it asks twice, then the login is right, then the username is missing again and it asks again
- **THEN** standard error names the missing hash once and the missing username twice

### Requirement: doctor checks the build of the web UI  {#r-8993}

flume doctor SHALL report the built web UI as ok when it is there and no older than its source, and else as failed, naming npm ci --omit=dev and npm run build.

#### Scenario: Missing, out of date and current  {#s-bfea}

*Verification*: **executable**

- **GIVEN** a flume whose web UI has no build, then a build older than its source, then a current one
- **WHEN** flume doctor --json is run each time
- **THEN** the check is failed naming the commands, failed naming the commands, then ok

### Requirement: Agents are told how to hand the human a file  {#r-1fa2}

flume's built-in orientation SHALL tell an agent that, when it names a file or folder for the human to read, it gives the address flume ui link prints for it.

#### Scenario: The line is in the prime text  {#s-41b4}

*Verification*: **executable**

- **GIVEN** a workspace
- **WHEN** flume prime --name alpha is run
- **THEN** the orientation names flume ui link

### Requirement: help web  {#r-425f}

When flume help web is run, flume SHALL print a guide that says how to build the web UI, what flume ui link does, the settings daemon_port and ui_url, the tailscale serve command the human types once, that flume never runs Tailscale, that what is reached that way is read-only, how to set the login and how to log out, and that a raw forward is served with no login.

*Intent*: i-5cc2, i-af3e

#### Scenario: The guide names them  {#s-5473}

*Verification*: **executable**

- **GIVEN** any folder
- **WHEN** flume help web is run
- **THEN** standard output holds npm run build, flume ui link, daemon_port, ui_url, tailscale serve, never runs Tailscale, read-only, flume ui hash-password, .flume/.env, Log out and tailscale serve --tcp, it says to remove the old lines of a login only after the new ones are there, and the exit code is 0
