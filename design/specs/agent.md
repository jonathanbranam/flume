# Agent launcher

flume launches Claude Code as a named agent, keeps a machine-wide registry of agents, and prints the prime text it sends. flume agent and flume prime ask the daemon for that text (with a fallback when none answers), flume guide needs it, and the daemon sets last_seen. flume never starts it. Tickets: fl-macf, fl-xv3z.

Terms: the flume root and the workspace are found from any folder as the cli spec says: see the requirement "The flume root is found the same way from any folder" (r-6728) and "Every command finds the same workspace" (r-dd10) in the cli spec, which cover the sibling project repo, the workspace folder and their subfolders.

Assumptions (recorded on fl-macf and fl-xv3z): the name is given only by --name; the one bare argument is the prompt; exit code 2 is wrong usage, 1 a refusal or failure.

## Requirements

### Requirement: Launch  {#r-a1c0}

When the user runs "flume agent --name <name>", flume SHALL record the agent in the registry, run claude as a child process with the environment variable AGENT_NAME set to the name, and exit with claude's exit code.

#### Scenario: Launch by name  {#s-a1c1}

*Verification*: **executable**

- **GIVEN** a home folder with no agents and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha
- **THEN** claude runs once with AGENT_NAME set to alpha
- **AND** the file agents/alpha.yaml under the .flume folder of the home folder holds the name alpha
- **AND** the exit code equals the exit code of claude

#### Scenario: Name with an equals sign  {#s-a1c2}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the argument --name=alpha
- **THEN** AGENT_NAME is alpha

### Requirement: Argument parsing  {#r-a2c0}

Before "--", flume SHALL accept only the options --name <n>, --name=<n>, --project <p>, --workspace, --role <r>, --model <m>, --model=<m>, --flexible, --no-flexible, --force, -h and --help and one bare argument, the prompt, in any order, and SHALL treat a bare argument as the prompt and never as the agent name; flume SHALL pass every argument after "--" to claude unchanged and in order, and SHALL also save a --model given there as the requirement "Model is saved and reused" says. Given both --flexible and --no-flexible, the last one SHALL count.

#### Scenario: Options before the prompt  {#s-a2c1}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --project web --name alpha
- **THEN** AGENT_NAME is alpha and AGENT_PROJECT is web

#### Scenario: Claude arguments after the double dash  {#s-a2c2}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --model=opus --force -p
- **THEN** claude receives --model=opus, --force and -p in that order
- **AND** no pane check is bypassed by that --force

#### Scenario: Claude option before the double dash  {#s-a2c4}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha --add-dir ../lib "fix the bug"
- **THEN** the exit code is 2 and claude does not run
- **AND** standard error is exactly two lines: "flume: unknown option --add-dir" and "Claude options go after --, as in: flume agent \<prompt\> -- --add-dir ..."

#### Scenario: Name option before the double dash  {#s-a2c5}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -n other
- **THEN** the exit code is 2 and claude does not run
- **AND** the first line of standard error is "flume: unknown option -n"

#### Scenario: A bare argument is not a name  {#s-a2c3}

*Verification*: **executable**

- **GIVEN** a home folder, claude on the path and no tmux pane option
- **WHEN** the user runs flume agent with the argument alpha
- **THEN** claude does not run, the exit code is 2 and no agents/alpha.yaml file exists

### Requirement: Claude option values  {#r-d1c0}

flume SHALL parse the arguments for claude by claude's own option rules: an option that takes one value (for example --model, --permission-mode, --settings) takes the next argument, an option that takes several values (--add-dir, --allowedTools, --disallowedTools, --tools, --mcp-config, --betas, --file) takes every following argument that does not start with a dash, an option with an optional value (for example --resume, -r, --debug, -d, --worktree, -w) takes the next argument only when it does not start with a dash, and "option=value" carries its value; flume SHALL NOT take a value as the prompt.

#### Scenario: Value before and after the prompt  {#s-d1c1}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha --model opus "do xyz"
- **THEN** claude receives --model followed by opus
- **AND** the last argument of claude is "do xyz"

#### Scenario: Several values  {#s-d1c2}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha --add-dir a b -- "do xyz"
- **THEN** claude receives --add-dir, a and b in that order
- **AND** the last argument of claude is "do xyz"

#### Scenario: Optional value  {#s-d1c3}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha --resume --model opus
- **THEN** claude receives --resume followed by --model and opus

### Requirement: Model is saved and reused  {#r-53ad}

When the user gives --model <m> or --model=<m> to flume agent, before "--" or after it, flume SHALL save m as the model on the agent's entry, replacing any saved one, and SHALL pass claude --model m exactly once; when no model is given and the entry holds one, flume SHALL pass claude that saved model, so every launch, including those of agent start and agent restart, uses it. flume SHALL NOT check the value, and SHALL save and pass "default" like any other value. With no model given and none saved, flume SHALL NOT pass --model. A model given both before and after "--" SHALL be refused with exit code 2 and the message that --model was given twice, as for any claude option that takes one value, and claude SHALL NOT run. flume agent show and flume agent list --json SHALL hold model, the saved value or null. Ticket: fl-878v.

#### Scenario: Model forms and where it is given  {#s-b5d9}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent for agents a, b, c and d with --model opus, --model=opus, -- --model opus and -- --model=opus, for e with no model, for f with --model default, and for g with --model opus -- --model sonnet
- **THEN** claude receives --model opus exactly once for a, b, c and d, no --model for e, --model default for f, each entry holds model opus (f holds default, e none), and g exits 2 with --model given twice on standard error and claude does not run

#### Scenario: Start and restart keep the model  {#s-b891}

*Verification*: **executable**

- **GIVEN** an agent alpha with the saved model opus
- **WHEN** the launch command that agent start and agent restart type is built for alpha
- **THEN** it is flume agent --name alpha with its project and role, and running it gives claude --model opus

### Requirement: Registry entry  {#r-a3c0}

flume SHALL store one YAML file per agent name at .flume/agents/<name>.yaml in the home folder, a flat mapping of string values holding name, project (empty when none), role (empty when none), model (only when one was given; the requirement "Model is saved and reused"), pane, folder (the folder flume agent was last launched in, as a full path), workspace (the full path of the workspace the agent was staged in, only until its first launch, which removes it), flexible ("true" for a flexible agent, else absent: the requirement "An agent keeps its place or is flexible"), created and last_launch (and last_seen once the daemon has set it, and restart_failed, end_failed and end_held while the requirements "A restart that failed is shown" and "An agent that was not ended is shown" say so), and when neither "--project" nor "--workspace" is given SHALL use the project of the current folder, else the project saved on the entry (cli spec, the current project), and likewise when "--role" is not given SHALL use the role saved on the entry. flume SHALL accept only a name of lowercase letters, digits and dashes that starts with a letter or digit, and SHALL refuse any other name with exit code 2, naming the name and the allowed pattern on standard error, before it reads or writes the registry or runs claude.

#### Scenario: Project is saved and reused  {#s-a3c1}

*Verification*: **executable**

- **GIVEN** an agent alpha launched once with --project web
- **WHEN** the user runs flume agent alpha again without --project
- **THEN** AGENT_PROJECT is web and the entry still holds the project web

#### Scenario: Role is saved and reused  {#s-a615}

*Verification*: **executable**

- **GIVEN** an agent alpha launched once with --role worker
- **WHEN** the user runs flume agent alpha again without --role
- **THEN** the entry still holds the role worker, and flume agent show alpha prints role: worker

#### Scenario: Model is saved and reused  {#s-ed69}

*Verification*: **executable**

- **GIVEN** an agent alpha launched once with --model opus
- **WHEN** the user runs flume agent --name alpha again without --model, then with --model sonnet, then flume agent show alpha
- **THEN** the first claude run and the second each receive --model opus exactly once, the third receives --model sonnet exactly once, the entry holds the model sonnet, and show prints model: sonnet and, with --json, the model "sonnet"

#### Scenario: The launch folder is saved  {#s-3e24}

*Verification*: **executable**

- **GIVEN** a home folder, claude on the path and a folder repo
- **WHEN** the user runs flume agent --name alpha in repo
- **THEN** the entry for alpha holds the folder repo

#### Scenario: Name outside the pattern is refused  {#s-a3c2}

*Verification*: **executable**

- **GIVEN** a home folder with no agents and claude on the path
- **WHEN** the user runs flume agent with the arguments --name ../evil
- **THEN** the exit code is 2 and standard error names ../evil and the allowed pattern
- **AND** claude does not run
- **AND** the home folder holds no .flume folder

### Requirement: An agent keeps its place or is flexible  {#r-43ad}

An agent either keeps its place or is flexible. It is flexible when flume agent or flume agent stage was last given --flexible for it, and keeps its place when that was --no-flexible, or when neither was ever given. Without either option, flume agent, flume agent stage, flume agent start and flume agent restart SHALL leave it as it was.

*Intent*: i-3424

#### Scenario: It stays what it was started as  {#s-ca67}

*Verification*: **executable**

- **GIVEN** an agent alpha launched once with --flexible, whose session has ended
- **WHEN** the user runs flume agent --name alpha, and then flume agent list
- **THEN** alpha is flexible in the column PLACE, and flexible is true in the JSON of list and show

#### Scenario: Not said  {#s-0648}

*Verification*: **executable**

- **GIVEN** a home folder with no agents
- **WHEN** the user runs flume agent --name beta, and then flume agent list
- **THEN** beta is kept in the column PLACE, flexible is false in the JSON of list and show, and its entry holds no flexible

#### Scenario: No longer flexible  {#s-e252}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha staged with --flexible
- **WHEN** the user stages alpha again with neither option and then with --no-flexible, and in another case launches it with --no-flexible, and with --no-flexible --flexible
- **THEN** alpha is still flexible after the stage with neither option, keeps its place after each --no-flexible, and is flexible after the launch with both

### Requirement: Name from the pane  {#r-a4c0}

When no --name is given, flume SHALL read the name from the tmux pane option @flume_agent of the current pane, and when there is none SHALL print to standard error that the agent has no name and to start again with --name <name>, then below it the whole command as typed, on its own line starting at the left edge and quoted for the shell so that it can be pasted back, and SHALL exit with code 2.

#### Scenario: Name read from the pane  {#s-a4c1}

*Verification*: **executable**

- **GIVEN** a tmux pane %1 whose @flume_agent option is alpha
- **WHEN** the user runs flume agent in that pane with no arguments
- **THEN** AGENT_NAME is alpha

#### Scenario: No name anywhere  {#s-a4c2}

*Verification*: **executable**

- **GIVEN** no tmux pane option
- **WHEN** the user runs flume agent with the arguments "pick up it's xyz" --model opus
- **THEN** the exit code is 2 and claude does not run
- **AND** standard error mentions --name
- **AND** standard error has a line, starting at the left edge, equal to: flume agent 'pick up it'\''s xyz' --model opus

### Requirement: Running means the launcher is alive  {#r-a5c0}

An agent is running when the launcher process it recorded in its entry (launcher_pid and launcher_start, its process ID and its start time) is alive and started at that time; flume SHALL NOT judge it from a process name, from what a pane runs or from what a pane shows, and a process ID reused by a later process (another start time) SHALL NOT count. When the process check cannot run (the tool that reads process start times fails or is not allowed, as in a sandbox), the agent's liveness is unknown, not no: flume SHALL print unknown wherever it prints live, and SHALL NOT treat an unknown agent as not running (fl-6wzr). A launch SHALL record its own process ID and start time in the entry before it runs claude, and SHALL remove them when claude exits. When a launch finds the agent running, other than in the launch itself, flume SHALL change nothing, name the recorded pane (or say it was launched outside tmux) on standard error and exit with code 1, unless --force is given; otherwise, whatever pane the entry records, flume SHALL launch, record the current pane and, inside tmux, set the pane option @flume_agent of the current pane to the name, and when the entry recorded a different pane SHALL print one line naming that pane to standard error.

Inside tmux (TMUX_PANE names a pane), flume SHALL record that pane and set its option only when the launch is really in it: the launch's standard input is the terminal tmux gives for the pane, and no entry of another agent records the pane while that agent is running or its liveness is unknown. Otherwise, with or without --force, flume SHALL still launch, as it does outside tmux: it SHALL record an empty pane, leave the pane's option as it is, and print one line on standard error, which is "flume: left the label of pane <pane> alone: " followed by the reason: "this launch does not run at that pane's terminal", "agent <name> is running in it" or "tmux did not say which terminal it has".

*Intent*: i-4fc6

#### Scenario: Refused while running in another pane  {#s-a5c1}

*Verification*: **executable**

- **GIVEN** an entry for alpha recording pane %7 and a live launcher process, whatever pane %7 shows or runs
- **WHEN** the user runs flume agent --name alpha in pane %1
- **THEN** claude does not run, standard error names %7, the exit code is 1 and the entry still records pane %7

#### Scenario: Forced  {#s-a5c2}

*Verification*: **executable**

- **GIVEN** an entry for alpha recording pane %7 and a live launcher process
- **WHEN** the user runs flume agent --name alpha --force at the terminal of pane %1
- **THEN** claude runs, the entry records pane %1 and the pane option @flume_agent is set to alpha

#### Scenario: Takes over a pane when the agent is not running  {#s-16ed}

*Verification*: **executable**

- **GIVEN** an entry for alpha recording pane %7 and no live launcher: no launcher recorded, its process gone, or its process ID now held by a process with another start time; and pane %7 gone, or tagged alpha, or tagged beta
- **WHEN** the user runs flume agent --name alpha at the terminal of pane %1
- **THEN** claude runs, the entry records pane %1 and one line on standard error names %7
- **AND** while claude runs the entry holds the launch's process ID and start time, and after claude exits it holds neither

#### Scenario: A launch in a pane labels it  {#s-d6b0}

*Verification*: **executable**

- **GIVEN** a shell in a tmux pane with no label
- **WHEN** the user runs flume agent --name alpha there
- **THEN** the pane's option @flume_agent is alpha, alpha's entry records that pane, and standard error says nothing about a label

#### Scenario: A launch from a script leaves the label alone  {#s-8b9f}

*Verification*: **executable**

- **GIVEN** a tmux pane labelled beta
- **WHEN** a program that has the pane's environment, but whose standard input is not the pane's terminal, runs flume agent --name alpha
- **THEN** claude runs, the pane is still labelled beta and alpha's entry records no pane
- **AND** standard error holds the line saying that the label was left alone because the launch does not run at that pane's terminal

#### Scenario: A launch from a script in a pane with no label  {#s-318b}

*Verification*: **executable**

- **GIVEN** a tmux pane with no label
- **WHEN** a program that has the pane's environment, but whose standard input is not the pane's terminal, runs flume agent --name alpha
- **THEN** claude runs, the pane still has no label, alpha's entry records no pane, and standard error holds the same line

#### Scenario: A launch from inside a running agent's session  {#s-6c41}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent beta running in its pane
- **WHEN** a command that beta runs, whose standard input is not the pane's terminal, runs flume agent --name alpha
- **THEN** the pane is still labelled beta and beta's entry still records it
- **AND** flume agent restart --name beta --no-handover ends beta and launches it again in that pane

#### Scenario: A pane with another running agent is not relabelled by force  {#s-f40d}

*Verification*: **executable**

- **GIVEN** agent beta running in a tmux pane
- **WHEN** flume agent --name alpha --force is run at that pane's terminal
- **THEN** claude runs, the pane is still labelled beta, alpha's entry records no pane, and standard error holds the line saying that the label was left alone because agent beta is running in it

#### Scenario: Flume starting an agent labels its pane  {#s-de8c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent beta running in its pane, and a staged agent alpha
- **WHEN** beta runs flume agent start --name alpha
- **THEN** alpha runs in another pane, which is labelled alpha and recorded in alpha's entry, and beta's pane is still labelled beta

#### Scenario: Flume cannot tell  {#s-55e5}

*Verification*: **executable**

- **GIVEN** a launch of alpha at the terminal of a pane, when tmux does not say which terminal the pane has, or when the pane is recorded for agent beta and the process check cannot run
- **WHEN** the user runs flume agent --name alpha there
- **THEN** claude runs, the pane's label is left as it is, alpha's entry records no pane, and standard error holds the line with the reason: tmux did not say which terminal it has, or agent beta is running in it

### Requirement: Prime in the system prompt  {#r-a6c0}

flume SHALL pass claude the prime text (as flume prime prints it for the same name, project and role) with --append-system-prompt, SHALL pass claude --name <agent>, and SHALL NOT put the prime text in the prompt.

#### Scenario: Prime contents  {#s-a6c1}

*Verification*: **executable**

- **GIVEN** an agent alpha with project web
- **WHEN** the user runs flume agent --name alpha "pick up xyz"
- **THEN** claude receives --append-system-prompt followed by text containing "You are agent alpha" and "You are working on project web, stored in $AGENT_PROJECT." and "CLAUDE.md"
- **AND** the prime text also contains "Use the flume CLI to work with tasks"
- **AND** the prime text also says never to start flume serve and to ask the human to start it
- **AND** claude receives --name followed by alpha
- **AND** the last argument of claude is exactly "pick up xyz"

### Requirement: First prompt  {#r-a7c0}

flume SHALL always give claude a first prompt as the last argument, after a closing "--": the prompt the user gave, exactly, or when none was given the text under the H1 of the merged first-prompt.md (the layers spec; the built-in one asks the agent to check its tickets and status, suggest next steps and follow up).

#### Scenario: Default prompt  {#s-a7c1}

*Verification*: **executable**

- **GIVEN** an agent alpha
- **WHEN** the user runs flume agent --name alpha --add-dir x
- **THEN** the last argument of claude is not empty and does not contain "You are agent alpha"
- **AND** the argument before it is --

### Requirement: Prime prints the instructions from the daemon  {#r-1d13}
When flume prime or flume agent builds the prime text, flume SHALL ask the daemon (the prime endpoint of the api spec) with the agent's project and role, and print what it returns, each document in its own element (see the requirement on the XML layout): the merged orientation, workspace, project (when a project is known) and role documents (the role when one is given and a file of it exists), merged as the layers spec says, with a missing file skipped without an error. The prime text SHALL NOT hold a workflow, and nothing wrong in a workflow or in the choice of one SHALL stop flume prime or a launch: an agent gets a workflow with its task (workflow spec, r-fbea). flume SHALL NOT tell the agent to read the files of the flume root, SHALL NOT read the flume root's files itself, and SHALL NOT start the daemon. When a layered file used has an error, flume SHALL print the errors (file, line and heading) to standard error and exit with code 1, printing no prime text (flume agent SHALL NOT start claude). When the daemon refuses the request for another reason, flume SHALL print the built-in orientation and project documents followed by an instructions_missing element holding one line saying that the workspace's, project's and role's text is missing, and exit with code 0. When no daemon answers, flume SHALL print the elements of the base documents alone and then, depending on the folder, and exit with code 0: if a .flume folder is found in the current folder or the nearest one above it (other than the home folder's own .flume), a server_not_running element naming that workspace folder, saying flume looks set up there but its server is not running, so that the workspace's, project's and role's text is missing, and asking the human to run flume serve in it; otherwise a flume_not_set_up element that explains what flume is (managing agents' work with tasks and workflows, run through flume commands, with flume serve as the server the human starts) and the setup steps (flume init in the workspace folder; flume project add <git-url> for each project, or flume clone <tasks-repo-url> and flume project clone; flume serve run by the human in its own pane), and says the agent must not run them without the human.

*Intent*: i-4223, i-4e1a

#### Scenario: Nothing of the workflow at startup  {#s-1d08}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/workspace.md holding SPACE, projects/web/project.md adding a section holding WEB, workspace/roles/worker.md holding ROLE, projects/web/roles/worker.md appending WEBROLE, and workspace/workflows/standard/workflow.md adding a section holding FLOW to the workflow web follows by default
- **WHEN** the user runs flume prime --name a --project web --role worker
- **THEN** the output holds "You are agent a" and "You are working on project web, stored in $AGENT_PROJECT." before the first element, then SPACE in the workspace element, then WEB in the project element, then ROLE and WEBROLE in the role_instructions element, in that order, and holds neither FLOW, nor any other text of the workflow, nor a workflow element, nor a tag word such as @add

#### Scenario: Prime with no role  {#s-141b}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has a workspace/workspace.md holding BASE and workspace/roles/worker.md holding ROLE
- **WHEN** the user runs flume prime --name a
- **THEN** the exit code is 0 and the output holds BASE and does not hold ROLE or the role's heading

#### Scenario: Prime with no daemon in a workspace  {#s-3cd4}
*Verification*: **executable**
- **GIVEN** no daemon running and a workspace folder holding a .flume folder
- **WHEN** the user runs flume prime --name a from a folder inside that workspace
- **THEN** the exit code is 0, the output holds "You are agent a" before the first element and, inside the flume_prime element, a server_not_running element naming the workspace folder and asking for flume serve, no text from the flume root, and no daemon has been started

#### Scenario: Prime with no daemon and no workspace  {#s-ad01}
*Verification*: **executable**
- **GIVEN** no daemon running and no .flume folder in the current folder or above it
- **WHEN** the user runs flume prime --name a
- **THEN** the exit code is 0, the output holds "You are agent a" before the first element and a flume_not_set_up element that mentions flume init, flume project add, flume clone, flume serve and that the agent must not run them without the human, and no daemon has been started

#### Scenario: The daemon refuses the request  {#s-354c}
*Verification*: **executable**
- **GIVEN** a running daemon and a flume root with a workspace/workspace.md holding BASE
- **WHEN** the user runs flume prime --name a --role "not/plain", a role that is not a plain name
- **THEN** the exit code is 0 and the output holds the flume_orientation element and then an instructions_missing element saying that the workspace's, project's and role's text is missing, and does not hold BASE

#### Scenario: Launch passes the role to prime  {#s-afe2}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/roles/worker.md holding ROLE
- **WHEN** the user runs flume agent --name a --role worker
- **THEN** claude receives --append-system-prompt followed by text holding ROLE

### Requirement: Built-in prime text  {#r-a8c0}

flume's own part of the prime text SHALL come only from the base documents (orientation.md, workspace.md and project.md), merged with the overlays of the flume root by the daemon; flume SHALL replace {name} and {project} in these merged documents. The identity lines (the identity requirement) are not part of any of these documents and are not read from any layer.

#### Scenario: Built-in documents in the prime text  {#s-a8c2}

*Verification*: **executable**

- **GIVEN** no layered files in the flume root
- **WHEN** the user runs flume prime --name alpha
- **THEN** the output contains "# Using flume" (the first heading of the built-in orientation.md) and not "# Flume workflow" (that of the built-in workflows)

### Requirement: prime  {#r-a9c0}

When the user runs "flume prime [--name <name>] [--project <p>] [--role <r>]", flume SHALL print the prime text a launch would send, the identity lines then the documents, in the XML layout of the requirement below, with no --json, and exit with code 0; with no --project it SHALL use the current project (cli spec), and with no --role the one saved on the entry. Without --name, also with --layers, the name is the one that the requirement "A command without a name acts on the calling agent" gives; with no name found, flume SHALL exit with code 2, but with --layers it SHALL print the layers without an agent's role.

*Intent*: i-4fc6

#### Scenario: Prime with a project  {#s-a9c1}

*Verification*: **executable**

- **GIVEN** a home folder with no agents
- **WHEN** the user runs flume prime --name alpha --project web
- **THEN** the output contains "You are agent alpha" and "You are working on project web, stored in $AGENT_PROJECT." and "CLAUDE.md"

#### Scenario: Prime without a name in a pane with another agent's tag  {#s-3716}

*Verification*: **executable**

- **GIVEN** agents alpha and beta, each with a role of its own, and a pane tagged beta
- **WHEN** flume prime, and flume prime --layers, are run in that pane without --name, with AGENT_NAME alpha, then with AGENT_NAME not set, then with it empty
- **THEN** with AGENT_NAME alpha the prime text names alpha and alpha's role, and --layers prints the text of alpha's role and not of beta's
- **AND** in the other two cases they give beta and beta's role

### Requirement: Prime XML layout  {#r-87a1}
The prime text (flume prime, and what flume agent passes to claude) SHALL be one flume_prime element with attributes agent, project (only when known) and role (only when known), holding the identity lines first (the identity requirement, outside every other element), then one child element per part, in this order: flume_orientation (the merged orientation.md), workspace (the merged workspace.md), project (the merged project.md, only with a project), role_instructions (the merged roles/ROLE.md, only with a role), then instructions_missing, server_not_running or flume_not_set_up when one applies, then guides, then notifications (the requirement "An agent is told at launch what notifications are"); a document with no text and no sub-heading under its H1 SHALL have no element (so the built-in workspace.md alone gives no workspace element); each opening and closing tag SHALL be on its own line with the part's text unchanged between them, and one blank line between parts. Where a part's text, a guide's description or an attribute value would end or forge one of these elements (a tag with one of these element names, opening or closing, in text; for the names project and workspace, which are common placeholders, a closing tag only; a double quote in an attribute value), flume SHALL neutralize it (the less-than sign of the tag written as &lt;; quotes in attributes as &quot;) and SHALL pass all other text through as written. flume prime SHALL take no --json.

#### Scenario: Prime layout  {#s-87a2}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has only the layered file workspace/roles/worker.md
- **WHEN** the user runs flume prime --name a --project web --role worker
- **THEN** the output starts with the line \<flume_prime agent="a" project="web" role="worker">, a blank line, the line You are agent a, stored in $AGENT_NAME., a blank line, the line You are working on project web, stored in $AGENT_PROJECT., a blank line and the line \<flume_orientation>, holds the elements flume_orientation, project, role_instructions and notifications in that order and no workspace or workflow element, and ends with the line \</notifications>, a blank line and the line \</flume_prime>

#### Scenario: Unknown project and role are not attributes  {#s-87a3}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has no files
- **WHEN** the user runs flume prime --name a
- **THEN** the first line of the output is \<flume_prime agent="a"> and the output holds no project document, no guides element and no line beginning You are working on project

#### Scenario: Text cannot close its element  {#s-87a4}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has a workspace/workspace.md and a workspace/workflows/standard/workflow.md, each holding the line \</workspace>, the line \</workflow>, the line \</project>, the line projects/\<project>/ and the line \<b>kept\</b>
- **WHEN** the user runs flume prime --name a, and an agent claims a task
- **THEN** the prime text holds exactly one line \</workspace> and the claim exactly one line \</workflow>, and each holds the line &lt;/project>, the closing tag of its own element from the text as &lt;/workspace> or &lt;/workflow>, and projects/\<project>/ and \<b>kept\</b> as written

### Requirement: Instructions apart from the workflow  {#r-9440}
flume SHALL keep what every agent is told (orientation.md, built in, and workspace.md, built in with nothing under its heading) in documents of their own, layered like any other, so that a layer that replaces the whole workflow changes neither, and a project can change or replace either for itself.

#### Scenario: A replaced workflow keeps orientation and workspace  {#s-c792}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/workspace.md holding SHARED and projects/web/workflows/standard/workflow.md replacing the whole workflow with OWNFLOW
- **WHEN** the user runs flume prime --name a --project web, and an agent claims a task of web
- **THEN** the flume_orientation element says to use the flume CLI and never to start flume serve, the workspace element holds SHARED, the prime text does not hold OWNFLOW, and the claim prints a workflow element with OWNFLOW and none of the built-in workflow

#### Scenario: A project overrides the shared documents  {#s-7add}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/workspace.md holding SHARED, projects/web/workspace.md replacing it with WEBSPACE and projects/web/orientation.md appending WEBUSE
- **WHEN** the user runs flume prime for project web and then for no project
- **THEN** the first holds WEBSPACE and WEBUSE and not SHARED, and the second holds SHARED and neither WEBSPACE nor WEBUSE

### Requirement: Orientation names the handover command  {#r-4b1f}

flume SHALL tell every agent, in the orientation part of its prime text, to write a handover note with flume agent handover write before it stops or restarts, or when asked for one, and not as a task comment or a file, because the next launch reads only the handover note.

#### Scenario: Prime text names the handover write command  {#s-c3c1}
*Verification*: **executable**
- **GIVEN** a running daemon with no layered files
- **WHEN** the user runs flume prime --name a
- **THEN** the flume_orientation element holds the command flume agent handover write and the words the next launch reads only the handover note

### Requirement: Orientation says where a task is discussed and how a step ends  {#r-3b64}

flume SHALL tell every agent, in the orientation part of its prime text, to discuss a task on the task (a comment or one of its documents) and not in messages, and to end its step of a task as complete or sent back, with a comment, naming flume task step complete and flume task step back; and that flume task claim ID prints a task's workflow and current step, and that an agent which holds a task it did not claim itself, or was restarted while holding one, runs flume task step ID before it works on it, which prints both.

*Intent*: i-dbb9, i-2d0b, i-b805, i-4223

#### Scenario: Prime text says to discuss on the task and how to end a step  {#s-493f}
*Verification*: **executable**
- **GIVEN** a running daemon with no layered files
- **WHEN** the user runs flume prime --name a
- **THEN** the flume_orientation element holds the words not in messages and the commands flume task comment, flume task step complete and flume task step back, and says that flume task claim prints the workflow and the step, and to run flume task step for a task not claimed yourself or held after a restart

### Requirement: Orientation says that one answer of the human is enough  {#r-5fbb}
flume SHALL tell every agent, in the orientation part of its prime text and whatever workflow is chosen, to ask the human about a task once, on the task, and not in its session as well; to record an answer the human gives it on that task, with the question and their own words, whoever asked, to return the task when it is lent to them, and to record only what the human told it itself; to act on an answer of the human that is recorded on a task, whichever agent recorded it, without asking again, unless it does not answer the question or what they approved has changed since; and to give the human's words with --consent where flume asks for their approval, either what they told it or what is recorded on the task, with who recorded it, while a permission prompt of Claude Code is answered only by the human, where it appears.

*Intent*: i-1453, i-dbb9

#### Scenario: Prime text holds the rule on the human's answers  {#s-e9a6c}
*Verification*: **executable**
- **GIVEN** a running daemon with no layered files
- **WHEN** the user runs flume prime --name a
- **THEN** the flume_orientation element says to ask once on the task, naming flume task ask ID human --for, to record the answer, naming flume task return ID --answer ANSWER --consent and the three answers, that a recorded answer counts for every agent, and to give the words with --consent but leave a permission prompt of Claude Code to the human

#### Scenario: The waiting agent goes on (a written check)  {#s-a9ab}
*Verification*: **non-executable**
- **GIVEN** agent A, which has asked the human for an approval on a task, and agent B, which the human answers
- **WHEN** a reader follows what flume tells both agents: the orientation, the help and the messages of the commands
- **THEN** B records the question and the human's words on the task and returns it, A acts on them without asking the human again, and no text says that only the human can run a command that takes --consent

### Requirement: Orientation says when to make a task  {#r-c9e6}
flume SHALL tell every agent, in the orientation part of its prime text and whatever workflow is chosen, to make a task for a change to a project's code or when the human asks for one, that questions, research, and edits to notes or docs need none, and that what the human, the project or the workspace says about this comes first.

*Intent*: i-ff22, i-c1be, i-4e1a

#### Scenario: The general rule reaches every agent  {#s-ee07}
*Verification*: **executable**
- **GIVEN** a running daemon with no layered files
- **WHEN** the user runs flume prime --name a
- **THEN** the flume_orientation element holds the rule, ending with the sentence that what the human, the project or the workspace says about this comes first

#### Scenario: The same rule whatever the workflow  {#s-eb60}
*Verification*: **executable**
- **GIVEN** two workspaces that differ only in their default workflow, light and none
- **WHEN** the user runs flume prime in each
- **THEN** both print the same flume_orientation element, holding the rule

#### Scenario: A project has its own rule  {#s-2f46}
*Verification*: **executable**
- **GIVEN** a workspace with projects web and api, web's project.md saying that docs need a task too
- **WHEN** the user runs flume prime for each
- **THEN** web's project element holds that sentence and its flume_orientation element the general rule, and api's text holds only the general rule

### Requirement: Identity lines  {#r-1d7e}
flume SHALL print, in every prime text, first inside the flume_prime element and before every other element, the line "You are agent NAME, stored in $AGENT_NAME." (NAME being the agent's name), and, when a project is known, the line "You are working on project PROJECT, stored in $AGENT_PROJECT." (PROJECT being the project's name), each followed by a blank line. flume SHALL build these lines itself and SHALL NOT take them from any layered document, so that no layer can replace, remove or change them.

#### Scenario: Identity lines cannot be replaced by a layer  {#s-1d7f}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has a workspace/orientation.md and a workspace/workspace.md, each replacing the whole document, the second with the line BASE ONLY
- **WHEN** the user runs flume prime --name a --project web
- **THEN** the output holds the line "You are agent a, stored in $AGENT_NAME." and then the line "You are working on project web, stored in $AGENT_PROJECT." both before the line \<flume_orientation>, and holds BASE ONLY inside the workspace element

#### Scenario: No project line without a project  {#s-1d80}
*Verification*: **executable**
- **GIVEN** a running daemon with no layered files
- **WHEN** the user runs flume prime --name a
- **THEN** the output holds the line "You are agent a, stored in $AGENT_NAME." and does not hold "You are working on project"

### Requirement: Guides  {#r-c7a5}
A guide is a Markdown file with flat YAML front matter holding name (the file name without .md) and description (what the guide covers and when to use it), followed by a layered document (the layers spec), kept at workspace/guides/NAME.md or projects/PROJECT/guides/NAME.md of the flume root; a project's guide merges into the workspace guide of the same name, and its front matter is used. When the user runs "flume guide <name> [--name <agent>] [--project <p>]", flume SHALL ask the daemon (the guides endpoint of the api spec) and print the merged guide's text without front matter inside a guide element with attribute name only (tags on their own lines), using the project given, else the one saved on the agent entry, and exit with code 0; when no such guide exists, its front matter is missing or unparsable, or its text has a merge error, flume SHALL print an error naming the guide's file (for a merge error also the line and heading) to standard error and exit with code 1; when no daemon answers flume SHALL say so on standard error, exit with code 1 and SHALL NOT start the daemon. flume SHALL NOT read the guide files itself.

#### Scenario: Print a workspace guide  {#s-7c2b}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md with front matter name deploy and a description, then a heading deploy holding STEPS
- **WHEN** the user runs flume guide deploy
- **THEN** the output is the line \<guide name="deploy">, the heading, a blank line, the line STEPS and the line \</guide>, without the front matter, and the exit code is 0

#### Scenario: A project guide merges  {#s-a846}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md holding BASE, and projects/web/guides/deploy.md adding a section holding WEB
- **WHEN** the user runs flume guide deploy --project web
- **THEN** the output holds BASE and then the added section with WEB inside the guide element, and the exit code is 0

#### Scenario: No such guide  {#s-8ee7}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has no guide named nope
- **WHEN** the user runs flume guide nope
- **THEN** the exit code is 1 and standard error names nope

#### Scenario: No daemon  {#s-c6b5}
*Verification*: **executable**
- **GIVEN** no daemon running
- **WHEN** the user runs flume guide deploy
- **THEN** the exit code is 1, standard error says the server is not running and no daemon was started

### Requirement: Guide with no name lists the guides  {#r-9a01}
When the user runs "flume guide" or "flume guide list" with no guide name (and optionally --project and --name as above), flume SHALL ask the daemon for the guides available to the project and print a list (cli spec, r-cafd) with the columns NAME and DESCRIPTION, one line per guide, ordered by name; with --json flume SHALL print one JSON list of objects holding name and description, and nothing else; a guide with missing or unparsable front matter SHALL NOT be listed; with no guides the header row is printed alone, or nothing with --no-header (an empty list for --json); when no daemon answers flume SHALL say so on standard error and exit with code 1. Giving --json together with a guide name SHALL be a usage error (exit code 2). The word list SHALL NOT be a guide name: flume guide list SHALL print exactly what flume guide prints with the same options, and a guide file named list SHALL be reported by flume check.

#### Scenario: List is the same as no name  {#s-abb0}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md (description Ship it)
- **WHEN** the user runs flume guide list, then flume guide list --json
- **THEN** the first prints the same standard output as flume guide with no options, the second the same as flume guide --json, and both exit with code 0

#### Scenario: Guide help shows both forms  {#s-6577}
*Verification*: **executable**
- **GIVEN** nothing
- **WHEN** the user runs flume guide --help
- **THEN** the output holds flume guide list and flume guide NAME, names flume help layers, and the exit code is 0

#### Scenario: List the guides as text and JSON  {#s-9a02}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md (description Ship it), workspace/guides/lint.md (description Tidy) and workspace/guides/bad.md with no front matter
- **WHEN** the user runs flume guide, then flume guide --json, then flume guide deploy --json
- **THEN** the first prints the header line NAME, DESCRIPTION and the lines deploy, Ship it and lint, Tidy, aligned, and nothing about bad; the second prints a JSON list of two objects holding name and description only; the third exits with code 2

#### Scenario: Guide list with no header and empty  {#s-8745}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has no guides
- **WHEN** flume guide and flume guide --no-header are run, then a guide deploy is added and flume guide --no-header is run
- **THEN** the first prints the header line NAME, DESCRIPTION alone, the second prints nothing, the last prints one line holding deploy and its description, and every exit code is 0

### Requirement: Prime lists the guides  {#r-5dfe}
When flume prime or flume agent builds the prime text and the daemon returns guides, flume SHALL print after the role's text a guides element whose first line is the XML comment "Print one with: flume guide <name>", then one guide element per guide on one line, with attribute name only and its description as the text; guides with missing or unparsable front matter SHALL NOT be listed; with no guides flume SHALL print no guides element.

#### Scenario: A stage key is ignored  {#s-9251}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md with description Ship it and a stage key build in its front matter
- **WHEN** the user runs flume guide, then flume guide --json, then flume guide deploy
- **THEN** the first prints the header line NAME, DESCRIPTION and the line deploy, Ship it, with no stage column, the JSON list holds the object with name and description only and no stage key, and the third prints a guide element with attribute name only, and every exit code is 0

#### Scenario: Prime lists guides  {#s-193a}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has workspace/guides/deploy.md with description Ship it, and projects/web/guides/lint.md with no front matter
- **WHEN** the user runs flume prime --name a --project web
- **THEN** the output contains the line \<guide name="deploy">Ship it\</guide> inside a guides element mentioning flume guide, and does not contain lint

### Requirement: list  {#r-b1c0}

When the user runs "flume agent list", flume SHALL print a list (cli spec, r-cafd) of agent entries, one line per entry, in one of two forms. Run in a workspace, it SHALL list only that workspace's agents (the requirement "A workspace's daemon acts only on its own agents"): those of the current project (cli spec), or of every project when there is none or with --all-projects. With --all-workspaces, or run outside any workspace, it SHALL list every agent on the computer, whatever its workspace, an agent of no known workspace too; --project P then keeps the agents whose project has that name, in any workspace, whether or not a flume.yaml names it, and neither the current folder nor the project saved for the calling agent plays a part. The columns are NAME, PANE, PROJECT, LIVE, LAST-LAUNCH, LAST-SEEN, CONTEXT, PLACE and NOTE, and in the second form also WORKSPACE, before PROJECT: the full path of the workspace folder, or - when it is not known. LIVE, the same in and outside tmux, is done when the agent is marked done (the requirement "An agent is done"), and otherwise yes when the agent is running (the requirement "Running means the launcher is alive"), unknown when flume could not check, and no when it is not running. LAST-SEEN is the entry's last_seen, or - when it has none. CONTEXT is the context in use that the agent last reported (see the Context reporting requirement) in thousands of tokens, such as 123k, or - when it has reported none. PLACE is flexible for a flexible agent and kept for one that keeps its place (the requirement "An agent keeps its place or is flexible"). NOTE is "restart failed: " and the reason when the agent's last restart did not bring it back (the requirement "A restart that failed is shown"), "not ended: " and the reason when the last flume agent done or flume agent stop did not end it and it has not ended since, "not ended yet: " and the reason while flume holds back from ending it (both: the requirement "An agent that was not ended is shown"), or -. With --json, flume SHALL print one JSON array with one object per entry instead, holding the entry's fields, context_tokens (a number, or null when none was reported), flexible (true or false), restart_failed, end_failed and end_held (the reason, or null), workspace (in both forms: the full path of the agent's workspace folder, or null when it is not known) and live ("yes", "no" or "unknown", never "done": a done agent has the field done instead). In every case flume SHALL exit with code 0, but for --project with --all-projects, which SHALL exit with code 2, also with --all-workspaces.

*Intent*: i-bac7, i-3424

#### Scenario: Live column  {#s-b1c1}

*Verification*: **executable**

- **GIVEN** outside any workspace, entries for a (launcher process alive), b (no launcher recorded), c (launcher process gone) and d (launcher process ID alive but with another start time than recorded), where a runs in a pane whose command is node
- **WHEN** the user runs flume agent list
- **THEN** the lines for a, b, c and d show yes, no, no and no in the LIVE column

#### Scenario: List as JSON  {#s-b1c2}

*Verification*: **executable**

- **GIVEN** outside any workspace, entries for a (launcher alive) and b (no launcher)
- **WHEN** the user runs flume agent list --json
- **THEN** standard output is a JSON array of two objects, a with live yes and b with live no, each with name, project and last_launch

#### Scenario: List needs no tmux  {#s-2532}

*Verification*: **executable**

- **GIVEN** outside any workspace, an entry for a with a live launcher, and tmux not answering
- **WHEN** the user runs flume agent list and flume agent list --json outside tmux, or inside tmux when the pane query fails
- **THEN** the list prints yes in the LIVE column, the JSON holds live yes, and the exit code is 0

#### Scenario: Agent list with no header and empty  {#s-ee9a}
*Verification*: **executable**
- **GIVEN** no agent entries, outside any workspace
- **WHEN** flume agent list and flume agent list --no-header are run, then an entry alpha is added and flume agent list --no-header is run
- **THEN** the first prints the header line alone, the second prints nothing, the last prints one line starting with alpha, and every exit code is 0

#### Scenario: The list keeps to the workspace  {#s-4dd9}

*Verification*: **executable**

- **GIVEN** workspaces one and two, each with a project named app in its flume.yaml, agents of one in app and in no project, and an agent of two in app
- **WHEN** the user runs flume agent list in the folder of app in one, and then with --all-projects
- **THEN** the first lists only one's agent of app, the second both agents of one and none of two's, and neither has the column WORKSPACE

#### Scenario: The list of the whole computer  {#s-e206}

*Verification*: **executable**

- **GIVEN** the workspaces and agents of the scenario "The list keeps to the workspace"
- **WHEN** the user runs flume agent list --all-workspaces in the folder of app in one, also as an agent whose saved project is app, and flume agent list in a folder outside any workspace
- **THEN** each prints the same: the agents of both workspaces, with the full path of each one's workspace folder in the column WORKSPACE, before PROJECT, and with --json in workspace

#### Scenario: A project in the list of the whole computer  {#s-f995}

*Verification*: **executable**

- **GIVEN** the workspaces and agents of the scenario "The list keeps to the workspace", and an agent of two with the project web, which one's flume.yaml does not name
- **WHEN** the user runs flume agent list --all-workspaces in one with --project app, with --project web, with --project nope, and with --project app --all-projects
- **THEN** the first lists the agents of app in both workspaces, the second the agent of web, the third none, each with exit code 0, and the last exits with code 2

#### Scenario: An agent of no known workspace  {#s-9dd1}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, agents_max 1 in its config, an idle agent ghost whose workspace is not known, and an agent alpha staged in one
- **WHEN** the user runs in one flume agent start for alpha, flume agent prune --all-projects with --json, flume agent list --all-projects, and flume agent list --all-workspaces
- **THEN** the start exits 0, the prune does not name ghost and its entry is still there, and the workspace's list does not show ghost
- **AND** the list of the whole computer shows ghost with - in the column WORKSPACE, and with --json with workspace null

### Requirement: stage  {#r-dba1}

When the user runs "flume agent stage --name <name>" with a prompt (as the argument, or read with --file <path>, where - is standard input), flume SHALL create the agent's entry as a launch would, without starting claude, holding the project (--project, or --workspace for none, else the current project as the cli spec says, else the project already in the entry), the role (--role, else the role already in the entry), the model (--model, else the model already in the entry, none if none; flume does not check it), whether the agent is flexible (--flexible or --no-flexible, else as the entry has it: the requirement "An agent keeps its place or is flexible") and the prompt as its staged prompt, and exit with code 0. Run again it SHALL replace the staged prompt, and the project, role and model when given; with --clear it SHALL remove the staged prompt and change no other field; a run without --model SHALL keep the saved model. It SHALL refuse with exit code 1, changing nothing, when the agent is known to belong to another workspace (the requirement "A workspace's daemon acts only on its own agents"), or when the agent is live or its liveness is unknown (the requirement "Running means the launcher is alive"), exit with code 2 for a name that is not an allowed agent name, for no prompt and no --clear, and for a prompt together with --clear, and exit with code 1 with a message when no daemon answers. The staged prompt SHALL be kept apart from the agent's handover note. When the user runs "flume agent --name <name>" with no prompt and the entry holds a staged prompt, flume SHALL give claude the staged prompt as the first prompt, use the entry's project (as for any launch), and remove the staged prompt from the entry, so it is used once; this comes before the handover note, which stays unread, and before the default prompt. With a prompt from the user flume SHALL use that prompt and leave the staged prompt in place. "flume agent show" and "flume agent list --json" SHALL hold staged_prompt, the text or null, and show prints it as YAML. Ticket: fl-dbja.

*Intent*: i-3424

#### Scenario: Stage and launch  {#s-dba2}

*Verification*: **executable**

- **GIVEN** a running daemon, a project web, and a handover note for alpha that is unread
- **WHEN** the user runs flume agent stage --name alpha --project web --role worker with the prompt "build X", then flume agent show alpha --json, then flume agent --name alpha twice
- **THEN** the stage exits 0 and the show holds project web, role worker and staged_prompt "build X"
- **AND** the first launch runs claude with project web and the last argument "build X", the note still unread, and show then holds staged_prompt null
- **AND** the second launch gives the note body as the last argument

#### Scenario: Restage, clear and a prompt from the user  {#s-dba3}

*Verification*: **executable**

- **GIVEN** a running daemon and alpha staged with the prompt "one"
- **WHEN** the user stages alpha again with "two" and no project, runs flume agent --name alpha "mine", then stages "three" and runs flume agent stage --name alpha --clear
- **THEN** the project is unchanged, the launch with "mine" gives "mine" and leaves staged_prompt "two", and after the clear staged_prompt is null and the launch gives the default prompt

#### Scenario: Stage saves the model  {#s-5124}

*Verification*: **executable**

- **GIVEN** a running daemon
- **WHEN** the user runs flume agent stage --name alpha --model opus "one", then flume agent stage --name alpha "two", then flume agent --name alpha
- **THEN** show holds model opus after each stage, and the launch gives claude --model opus exactly once

#### Scenario: Refusals  {#s-dba4}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha with a live launcher
- **WHEN** the user runs flume agent stage --name alpha "x", flume agent stage --name Bad "x", flume agent stage --name beta with no prompt, and flume agent stage --name beta --clear "x"
- **THEN** the exit codes are 1, 2, 2 and 2, and alpha's entry is unchanged

### Requirement: show  {#r-b2c0}

When the user runs "flume agent show <name>", flume SHALL print the entry, with its model (the saved value, or null) and its context_tokens (a number, or null when none was reported) and context_updated (the time of the report, or null), flexible (true or false), restart_failed (why its last restart did not bring it back, or null), end_failed (why the last flume agent done or flume agent stop did not end it, or null, also once it has ended) and end_held (why flume holds back from ending it, or null, also once it has ended), as YAML and exit with code 0, with live (yes, no or unknown, as the list's --json gives it) and workspace (the full path of the agent's workspace folder, or null when it is not known) added, for an agent of any workspace; with --json it SHALL print that as one JSON object instead; and for an unknown name SHALL print an error to standard error and exit with code 1.

#### Scenario: Show  {#s-b2c1}

*Verification*: **executable**

- **GIVEN** an agent alpha with project web
- **WHEN** the user runs flume agent show alpha, and then flume agent show nope
- **THEN** the first prints YAML holding project: web and exits 0, the second exits 1

#### Scenario: Show as JSON  {#s-b2c2}

*Verification*: **executable**

- **GIVEN** an agent alpha with project web
- **WHEN** the user runs flume agent show alpha --json
- **THEN** standard output is one JSON object holding "project": "web" and the exit code is 0

#### Scenario: Show says which workspace  {#s-cb71}

*Verification*: **executable**

- **GIVEN** workspaces one and two, an agent alpha of two and an agent ghost whose workspace is not known
- **WHEN** the user runs flume agent show for each in one, as YAML and with --json
- **THEN** each exits 0, and workspace is the full path of two's folder for alpha and null for ghost

### Requirement: roles  {#r-73b1}
When flume agent roles is run, flume SHALL list each role of the current project (the one the current project requirement of the cli spec names; none being the workspace) once, by name, with the columns NAME and LAYERS: the layers that have a file roles/NAME.md for it, lowest first and separated by a comma and a space, from base, workspace pack P, workspace, project pack P and project. These are the layers flume prime --role reads, so a disabled pack's roles are not listed. It SHALL take --project, --all-projects, --no-header and --json; with --json it SHALL print one array of objects with name and layers (an array of the same strings). With --all-projects it SHALL show, with a first column PROJECT (in --json the field project, empty for the workspace), the workspace's roles, then for each project of flume.yaml the roles that the project's own folder or packs have a file for; --all-projects with --project SHALL exit with code 2. With no role to list it SHALL print the header row alone (--json: an empty array), say on standard error that flume pack install --builtin coordinator adds some, and exit with code 0. It needs no daemon. It SHALL be a subcommand of flume agent: flume has no top-level command for roles.

*Intent*: i-733d, i-c3a7, i-fe74

#### Scenario: Roles of a project  {#s-9192}
*Verification*: **executable**
- **GIVEN** a workspace with the roles worker in the workspace and in project proj, wsrole in an enabled workspace pack wp, ghost only in a disabled workspace pack, lead in an enabled pack pp of project proj and otherrole in project other
- **WHEN** flume agent roles is run in the repository of proj, with --project proj from the workspace folder, and in the workspace folder, each also with --no-header and --json
- **THEN** in proj and with --project the roles lead (project pack pp), worker (workspace, project) and wsrole (workspace pack wp) are listed under the header NAME LAYERS, in the workspace folder only worker (workspace) and wsrole, --no-header drops the header and --json holds the same names and layers

#### Scenario: Roles of every project  {#s-45c3}
*Verification*: **executable**
- **GIVEN** a workspace with the roles worker in the workspace and in project proj, wsrole in an enabled workspace pack wp, ghost only in a disabled workspace pack, lead in an enabled pack pp of project proj and otherrole in project other
- **WHEN** flume agent roles --all-projects is run in the repository of proj, and again with --project proj
- **THEN** the first lists the workspace's roles with an empty PROJECT, then those of proj and of other with their project, and the second exits 2

#### Scenario: Every listed role can be used  {#s-3a6b}
*Verification*: **executable**
- **GIVEN** a workspace with the roles worker in the workspace and in project proj, wsrole in an enabled workspace pack wp, ghost only in a disabled workspace pack, lead in an enabled pack pp of project proj and otherrole in project other, and a running daemon
- **WHEN** flume prime --name a --role R is run for every role R that flume agent roles lists for proj, and for ghost
- **THEN** each listed role exits 0, ghost is not listed and ghost exits 1

#### Scenario: No roles  {#s-9f14}
*Verification*: **executable**
- **GIVEN** a workspace with no role in any layer
- **WHEN** flume agent roles is run, and again with --json
- **THEN** the first prints the header row, standard error names flume pack install --builtin coordinator, the second prints [] and both exit 0

#### Scenario: No new top-level command  {#s-0c6c}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume --help and flume agent --help are run
- **THEN** flume --help lists no command role or roles and flume agent --help lists roles

#### Scenario: A missing role with --layers  {#s-4698}
*Verification*: **executable**
- **GIVEN** a workspace with no role nope
- **WHEN** flume prime --layers --role nope is run
- **THEN** standard error holds flume: no role nope (flume agent roles lists the roles), standard output is empty and the exit code is 1

### Requirement: Last seen  {#r-e1c0}

When the daemon receives a request carrying the header X-Flume-Agent with the name of an existing agent entry, the daemon SHALL set that entry's last_seen to the current time as an ISO 8601 UTC string, keeping the entry's other fields. The daemon SHALL NOT create an entry, and SHALL change nothing for a request without the header or naming an unknown agent. Every flume command that calls the daemon SHALL send that header with the actor of the command (AGENT_NAME when set; else agent-<first 8 characters of CLAUDE_CODE_SESSION_ID>, or agent-unknown, when CLAUDECODE is set; else human). flume agent show and flume agent list SHALL show last_seen.

#### Scenario: Request from an agent sets last_seen  {#s-e1c1}

*Verification*: **executable**

- **GIVEN** a running daemon and an entry for alpha with project web and no last_seen
- **WHEN** GET /api/status is requested with the header X-Flume-Agent: alpha
- **THEN** the entry for alpha holds a last_seen that is a UTC time within the last minute, and still holds project web and its created and last_launch values

#### Scenario: No name or unknown name changes nothing  {#s-e1c2}

*Verification*: **executable**

- **GIVEN** a running daemon and an entry for alpha with no last_seen
- **WHEN** GET /api/status is requested with no X-Flume-Agent header, and again with X-Flume-Agent: ghost
- **THEN** the entry for alpha is unchanged and no entry for ghost exists

#### Scenario: A command sends AGENT_NAME  {#s-e1c3}

*Verification*: **executable**

- **GIVEN** a running daemon, an entry for alpha, and the environment variable AGENT_NAME set to alpha
- **WHEN** the user runs flume task list
- **THEN** the entry for alpha holds a last_seen

#### Scenario: An unnamed Claude Code agent sends its session name  {#s-c7d2}

*Verification*: **executable**

- **GIVEN** a running daemon, an entry for agent-abcdef01, CLAUDECODE set, CLAUDE_CODE_SESSION_ID set to abcdef0123456789 and AGENT_NAME not set
- **WHEN** the user runs flume task list
- **THEN** the entry for agent-abcdef01 holds a last_seen

#### Scenario: Show and list display last_seen  {#s-e1c4}

*Verification*: **executable**

- **GIVEN** outside any workspace, an entry for alpha with last_seen 2026-11-17T10:00:00.000Z and an entry for b with none
- **WHEN** the user runs flume agent show alpha --json, and flume agent list
- **THEN** the JSON holds that last_seen, the list line for alpha shows it under LAST-SEEN, and the line for b shows - there

### Requirement: Conflicts  {#r-c1c0}

When the arguments contain a conflict, flume SHALL print the conflict to standard error, exit with code 2 and not start claude. The conflicts are: more than one bare argument; claude's -n or --name option after "--"; --append-system-prompt or --append-system-prompt-file; an option that takes one value (and may not repeat) given twice; and an option that needs a value given none because it is last or the next argument starts with a dash.

#### Scenario: Two prompts  {#s-c1c1}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha one -- two
- **THEN** the exit code is 2, standard error is not empty and claude does not run

#### Scenario: Claude name after the double dash  {#s-c1c2}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --name other
- **THEN** the exit code is 2 and claude does not run

#### Scenario: Appended system prompt  {#s-c1c3}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --append-system-prompt "extra"
- **THEN** the exit code is 2 and claude does not run

#### Scenario: Repeated single-value option  {#s-c1c4}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --model opus --model haiku
- **THEN** the exit code is 2 and claude does not run

#### Scenario: Several-value option may repeat  {#s-c1c5}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --add-dir a --add-dir b
- **THEN** the exit code is 0 and claude receives --add-dir a and --add-dir b

#### Scenario: Missing value  {#s-c1c6}

*Verification*: **executable**

- **GIVEN** a home folder and claude on the path
- **WHEN** the user runs flume agent with the arguments --name alpha -- --model
- **THEN** the exit code is 2 and claude does not run

### Requirement: Usage text  {#r-c2c0}

When the user runs "flume agent --help", flume SHALL print usage text in standard Unix notation (square brackets for optional, angle brackets for a placeholder, three dots for repeatable) and exit with code 0.

#### Scenario: Help  {#s-c2c1}

*Verification*: **executable**

- **GIVEN** a home folder
- **WHEN** the user runs flume agent --help
- **THEN** the exit code is 0 and the output contains "[--force]" and "[--]"

### Requirement: Handover note file  {#r-9856}

flume SHALL keep at most one handover note per agent, in the file agents/<agent>/handover.md of the flume root: Markdown with YAML front matter holding agent (the agent's name), written (ISO 8601 UTC), machine (the host name of the machine that wrote it, for information only) and read (empty until the note is read, then the ISO 8601 UTC time of the latest read), followed by the body: the note's text, under the line "# Handover for <agent>" and a blank line unless the text already starts with an H1 heading. The daemon writes the file and commits each change as one commit.

#### Scenario: A written note  {#s-1bd6}

*Verification*: **executable**

- **GIVEN** a running daemon and no note for alpha
- **WHEN** the user runs flume agent handover write --name alpha with the text NEXT STEPS on standard input
- **THEN** the file agents/alpha/handover.md of the flume root holds agent alpha, a written time, a machine, an empty read and the body # Handover for alpha, a blank line and NEXT STEPS
- **AND** the tasks repository has one new commit and a clean working tree

### Requirement: Handover write  {#r-a4df}

When the user runs "flume agent handover write [--name <name>] [--force] [--file <path>|-]", flume SHALL store the text of the file, or of standard input when no file or - is given, as the agent's note, setting written and machine and clearing read, print on standard output the line "wrote the handover note for <name>" and then the first line of the stored note (its heading, such as # Handover for alpha), and exit with code 0. Its help for --file SHALL advise standard input over a file, because a shared temporary path may hold another agent's text. The name is --name, else AGENT_NAME; with neither, a name that is not an allowed agent name, or an empty text, flume SHALL exit with code 2. When the existing note is unread and --force is not given, flume SHALL change nothing, print to standard error the line "the previous handover note for <name> (written <time>) was never read." and the line "Read it (flume agent handover show), then mark it read before replacing it (flume agent handover mark read).", mention no option there, and exit with code 1. Only the help of write SHALL document --force. When no daemon answers, flume SHALL say so on standard error and exit with code 1.

#### Scenario: Unread note is not replaced  {#s-16a6}

*Verification*: **executable**

- **GIVEN** an unread note for alpha
- **WHEN** the user runs flume agent handover write with AGENT_NAME alpha and new text
- **THEN** the exit code is 1, standard error is exactly the two lines of the refusal, the file and the history are unchanged

#### Scenario: A read note is replaced  {#s-20f2}

*Verification*: **executable**

- **GIVEN** a note for alpha that has been read
- **WHEN** the user runs flume agent handover write --name alpha --file next.md
- **THEN** the body is the text of next.md, read is empty and the exit code is 0

#### Scenario: Force replaces an unread note  {#s-83d8}

*Verification*: **executable**

- **GIVEN** an unread note for alpha
- **WHEN** the user runs flume agent handover write --name alpha --force with new text
- **THEN** the body is the new text and the exit code is 0

#### Scenario: Only write help documents force  {#s-5539}

*Verification*: **executable**

- **GIVEN** any folder
- **WHEN** the user runs flume agent handover write --help and flume agent handover --help
- **THEN** the first mentions --force and the second does not, and the second names state, in flight, next steps and open questions

#### Scenario: Write with no daemon or no name  {#s-7f7d}

*Verification*: **executable**

- **GIVEN** no daemon running
- **WHEN** the user runs flume agent handover write --name alpha with text, and then without --name and without AGENT_NAME
- **THEN** the first exits with code 1 and says the daemon is not running, and the second exits with code 2

#### Scenario: Write prints the note's first line  {#s-3abf}
*Verification*: **executable**

- **GIVEN** a running daemon and no note for alpha
- **WHEN** the user runs flume agent handover write --name alpha with the text NEXT STEPS on standard input, then marks the note read, then runs flume agent handover write --name alpha --file next.md where next.md holds the text "# Handover for beta"
- **THEN** the first run's standard output is the line wrote the handover note for alpha and then the line # Handover for alpha, and the second's ends with the line # Handover for beta
- **AND** the help of --file of write says to prefer standard input

### Requirement: Handover show  {#r-7fd2}

When the user runs "flume agent handover show [--name <name>] [--json]", flume SHALL print the note as stored, its read line showing whether and when it was read, and exit with code 0, changing nothing and making no commit. Only a launch that gives the note to a new session, or "flume agent handover mark read", sets read. With --json it SHALL print instead one JSON object holding agent, written, machine, read and body. With no note it SHALL print to standard error a line holding "no handover note for <name>" and exit with code 1; when no daemon answers it SHALL say so and exit with code 1.

#### Scenario: Show does not mark the note read  {#s-5987}

*Verification*: **executable**

- **GIVEN** an unread note for alpha
- **WHEN** the user runs flume agent handover show --name alpha twice, then marks it read and shows it again
- **THEN** the two shows print the note and exit 0 with nothing on standard error and add no commit, the read line stays empty, and after the mark the show prints a read line holding the time of the mark

#### Scenario: Show as JSON  {#s-b9ec}

*Verification*: **executable**

- **GIVEN** a note for alpha
- **WHEN** the user runs flume agent handover show --name alpha --json
- **THEN** standard output is one JSON object with agent, written, machine, read and body

#### Scenario: Show with no note  {#s-5809}

*Verification*: **executable**

- **GIVEN** a running daemon and no note for alpha
- **WHEN** the user runs flume agent handover show --name alpha
- **THEN** the exit code is 1 and standard error says no handover note for alpha

### Requirement: Handover mark  {#r-4fe7}

When the user runs "flume agent handover mark read|unread [--name <name>]", flume SHALL set read to the current time (read, also on a note already read) or clear it (unread), commit and exit with code 0; marking an unread note unread SHALL change nothing and say so; with no note it SHALL exit with code 1.

#### Scenario: Mark read and unread  {#s-cd49}

*Verification*: **executable**

- **GIVEN** an unread note for alpha
- **WHEN** the user marks it read, then unread, then unread again
- **THEN** read holds a time, then is empty, and the third run says nothing changed and adds no commit; every exit code is 0

#### Scenario: Mark with no note  {#s-9cd4}

*Verification*: **executable**

- **GIVEN** a running daemon and no note for alpha
- **WHEN** the user runs flume agent handover mark read --name alpha
- **THEN** the exit code is 1

### Requirement: Launch picks up an unread handover note  {#r-0e75}

When flume agent launches with no prompt from the user and the agent's note is unread, flume SHALL give claude the note's body as the first prompt and set read, which is committed. With no note, or a note already read, it SHALL use the default first prompt. With a prompt from the user it SHALL use that prompt and leave the note unread. When no daemon answers and no prompt was given, in a folder that has a .flume folder at or above it (other than the home folder's own), flume SHALL use the default first prompt and print one line on standard error saying a handover note may be waiting. A note that cannot be read SHALL NOT stop the launch.

#### Scenario: Unread note is the first prompt  {#s-e156}

*Verification*: **executable**

- **GIVEN** a running daemon and an unread note for alpha
- **WHEN** the user runs flume agent --name alpha twice
- **THEN** the first launch gives claude the note body as its last argument and the note becomes read
- **AND** the second launch gives claude the default prompt and leaves the note unchanged

#### Scenario: A prompt from the user wins  {#s-55a5}

*Verification*: **executable**

- **GIVEN** a running daemon and an unread note for alpha
- **WHEN** the user runs flume agent --name alpha "do xyz"
- **THEN** the last argument of claude is "do xyz" and the note stays unread

#### Scenario: No daemon at launch  {#s-1f5b}

*Verification*: **executable**

- **GIVEN** a folder with a .flume folder and no daemon
- **WHEN** the user runs flume agent --name alpha
- **THEN** claude runs with the default prompt and one line on standard error says a handover note may be waiting

## Session management

Ticket fl-kwv4. Agent session management is opt-in: it is on only when the workspace's .flume/config.yaml holds the line "agents: managed". Every agent is an interactive claude session in a tmux pane tagged with the agent's name. Anyone may run start, stop and restart on any agent of the workspace they are in (the requirement "A workspace's daemon acts only on its own agents"): the agent on itself, the human, or another agent. Which agent a command without --name acts on: the requirement "A command without a name acts on the calling agent". The daemon types into a pane only to start an agent there; to end one it tells the agent's session to end and types nothing. It needs the agent to have an entry, so the agent was staged (flume agent stage) or launched once by hand. Ending is guarded as the requirement "Ending is guarded" says, and a restart of an agent that is not running just starts it.

### Requirement: A command without a name acts on the calling agent  {#r-11e0}

When the user or an agent runs flume agent start, stop, restart or done, flume SHALL act on the agent named by --name, else by AGENT_NAME, else by the tag of the tmux pane the command runs in; an empty AGENT_NAME counts as not set. So an agent acts on itself, whatever the tag of its pane says, and in a shell that is no agent's the tag gives the name. With none of the three, flume SHALL type nothing, say on standard error that no name was given, that AGENT_NAME is not set and that the pane has none, and exit with code 2.

*Intent*: i-4fc6

#### Scenario: An agent in a pane with another agent's tag  {#s-2c66}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agents alpha and beta both running, each in its own pane
- **WHEN** flume agent stop, restart --no-handover, done and start are run, each without --name, with AGENT_NAME alpha in the pane tagged beta
- **THEN** stop, restart and done exit 0 and alpha's session is told to end; once alpha's launcher has exited, restart types alpha's launch command there, and done marks alpha's entry done
- **AND** start exits 1 and says that alpha is already running
- **AND** beta's session is not told to end, nothing is typed into its pane, its tag is not touched and beta's entry does not change

#### Scenario: The pane's tag names the agent in a shell that is no agent's  {#s-adb2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agents alpha and beta both running, each in its own pane
- **WHEN** the user runs flume agent restart --no-handover without --name in the pane tagged beta, once with AGENT_NAME not set and once with it empty
- **THEN** each exits 0, and beta's session is told to end and alpha's is not

#### Scenario: A name given wins over AGENT_NAME and the tag  {#s-401f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agents alpha, beta and gamma all running, each in its own pane
- **WHEN** flume agent stop --name gamma is run with AGENT_NAME alpha in the pane tagged beta
- **THEN** it exits 0, and gamma's session is told to end and no other

#### Scenario: No name to be found  {#s-53dc}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and a pane with no tag
- **WHEN** the user runs flume agent start, stop, restart and done in that pane, each without --name and with AGENT_NAME not set
- **THEN** each exits with code 2, nothing is typed into any pane and no session is told to end, and standard error names --name, AGENT_NAME and the pane

### Requirement: Session management is off by default  {#r-5e01}

When the user runs flume agent start, stop or restart in a workspace whose .flume/config.yaml does not say "agents: managed", and the agent is not known to belong to another workspace (which is refused first: the requirement "A workspace's daemon acts only on its own agents"), flume SHALL type nothing into any pane, print on standard error that agent session management is not enabled in this workspace and what the human can do by hand, and exit with code 1.

#### Scenario: Restart with management off  {#s-5e02}

*Verification*: **executable**

- **GIVEN** a workspace with no agents line in its config
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** the exit code is 1 and nothing is typed into any pane
- **AND** standard error is exactly: "Sorry, agent session management is not enabled in this workspace.", "Please ask the human to exit the agent and restart it:", "  /exit   (in the agent's pane)" and "  flume agent --name alpha", one per line

#### Scenario: Start and stop with management off  {#s-5e03}

*Verification*: **executable**

- **GIVEN** a workspace with no agents line in its config
- **WHEN** the user runs flume agent start --name alpha, and flume agent stop --name alpha
- **THEN** both exit with code 1, nothing is typed, and the first line of standard error is "Sorry, agent session management is not enabled in this workspace."

### Requirement: Management switched off drops what waits  {#r-f143}

When flume is about to type into a pane or to end an agent's session and the workspace's .flume/config.yaml no longer says "agents: managed", flume SHALL do neither, SHALL drop the queued stop or restart, and SHALL write one line on the daemon's standard error saying what was dropped and why.

#### Scenario: An end that waits is dropped  {#s-0056}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha of its workspace running in the middle of a turn, and flume agent stop waiting for the turn to end
- **WHEN** "agents: managed" is removed from the config and then the turn ends
- **THEN** alpha's session is not told to end, and goes on
- **AND** the daemon's standard error holds one line saying agent management is off and what was dropped

### Requirement: A workspace's daemon acts only on its own agents  {#r-fedf}

The daemon SHALL watch the context of, notify, restart, end, start, stage and remove only agents of its own workspace; when a command in one workspace (flume agent start, stop, restart, done, stage or remove) names an agent known to belong to another, flume SHALL do nothing (no typing, no change to the agent's entry or handover note, no task assigned), name both workspaces on standard error and exit with code 1, whether or not management is on and whether or not --force is given; and for an agent whose workspace is not known the daemon SHALL do nothing by itself, while a command on it works as for an agent of the workspace it is run in. An agent's workspace is the one that holds the folder it was last launched in, or, for an agent staged and never launched, the one it was staged in; a workspace reached through a symbolic link is the same workspace; and it is not known when neither names a folder that is in a workspace. Launching an agent by hand in another workspace moves it there. The workspace is checked again when the automatic restart is due, right before a session is told to end and right before anything is typed: for an agent that has moved to another workspace by then, flume SHALL do neither and SHALL write one line on the daemon's standard error for what it dropped. A launch in another workspace ends what flume told the agent about its earlier session (the requirement "Notifications are kept until they are read"). An agent whose workspace is no longer known by then is treated the same way for all that the daemon does by itself (each step of an automatic restart), while what a command asked for is still done. An agent whose workspace is not known gets no notification, so it cannot be asked for a handover note, not by a command either.

*Intent*: i-6163

#### Scenario: One notice  {#s-c930}

*Verification*: **executable**

- **GIVEN** the running daemons of two workspaces, one and two, with management on in both, and agent alpha running, last launched in one
- **WHEN** alpha's context passes the notice threshold and goes on growing
- **THEN** alpha has one notification in one, and none in two
- **AND** nothing is typed into any pane, and nothing is written on either daemon's standard error

#### Scenario: One restart  {#s-daf8}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on in both, and agent alpha of one running, with an unread handover note in one
- **WHEN** alpha's context passes the final threshold and the minutes before the restart pass
- **THEN** alpha has the final notice once, as a notification; its session is told to end once and, once alpha has exited, the launch command is typed into its pane once, and nothing else is
- **AND** nothing is written on either daemon's standard error

#### Scenario: Its own workspace's settings  {#s-31e8}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management off in one and on in two, and agent alpha of one running
- **WHEN** alpha's context passes the notice threshold and then the final threshold, and the minutes before a restart pass
- **THEN** nothing is typed into any pane, and alpha has its notifications in one only

#### Scenario: Unknown workspace  {#s-7933}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on in both, and a running agent alpha whose entry does not show its workspace
- **WHEN** alpha's context passes the notice threshold and then the final threshold, and the minutes before a restart pass
- **THEN** nothing is typed into any pane, alpha has no notification, and no context is recorded in alpha's entry

#### Scenario: A workspace reached through a symbolic link  {#s-cdda}

*Verification*: **executable**

- **GIVEN** the daemon of workspace one started through a symbolic link to its folder, management on, and agent alpha running, last launched in the folder itself
- **WHEN** alpha's context passes the notice threshold
- **THEN** alpha has one notification

#### Scenario: Launched in the other workspace while its restart waits  {#s-a8c5}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on in both, and agent alpha of one, told that it will be restarted
- **WHEN** alpha is launched in two before the minutes have passed, and then they pass
- **THEN** nothing is typed into any pane

#### Scenario: A command from the wrong workspace  {#s-f35c}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, agent alpha last launched in one, and an open task in two that nobody holds
- **WHEN** flume agent start, stop, restart and done, each with --name alpha, and flume agent start --name alpha --task naming the task are run in two, with management on in two and then with it off
- **THEN** each exits with code 1 and standard error is one line saying that alpha belongs to workspace one, not to two, that nothing was done, and to run the command there
- **AND** nothing is typed, alpha's entry is unchanged and nobody holds the task

#### Scenario: A command under way when the agent has moved  {#s-a10d}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, agent alpha of one in the middle of a turn, and flume agent stop waiting for the turn to end
- **WHEN** alpha is launched in workspace two, and then the turn in its pane ends
- **THEN** alpha's session is not told to end, nothing is typed into any pane, and the standard error of one's daemon holds one line naming workspace two and what was dropped

#### Scenario: An unread notice when the agent has moved  {#s-4f4d}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, agent alpha of one, and an unread context notice for alpha, with management off and with it on
- **WHEN** alpha is launched in workspace two and then runs a flume command that one's daemon answers
- **THEN** the command works as always and does not speak of the notice
- **AND** the notice is not given later either, when alpha is launched in one again

#### Scenario: A notice when the agent's workspace is no longer known  {#s-23bb}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, agent alpha of one and an unread context notice for alpha
- **WHEN** alpha is launched in a folder outside any workspace, and then its context grows past the final threshold
- **THEN** nothing is typed into any pane, and one's daemon keeps no further notification for alpha
- **AND** the notice is not given to alpha later

#### Scenario: An automatic restart when the agent's workspace is no longer known  {#s-480f}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, and agent alpha of one, whose automatic restart is under way and about to take its next step: to tell the session to end, or to type the launch command
- **WHEN** alpha's entry comes to name a folder outside any workspace, and then the step is due
- **THEN** neither that step nor a later one is taken, and the standard error of one's daemon holds one line naming alpha, workspace one and what was dropped

#### Scenario: A command under way when the agent's workspace is no longer known  {#s-18dd}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, agent alpha of one in the middle of a turn, and flume agent restart --no-handover run for it in one
- **WHEN** alpha's entry comes to name a folder outside any workspace, and then the turn ends and alpha exits
- **THEN** alpha's session is told to end, and then the launch command is typed into its pane, and nothing is written on the daemon's standard error

#### Scenario: A staged agent belongs to the workspace it was staged in  {#s-b011}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on in both, and agent alpha staged in one and never launched
- **WHEN** flume agent start --name alpha is run in two, and then in one
- **THEN** the first exits with code 1, names workspace one and types nothing
- **AND** the second exits with code 0 and types the launch command

#### Scenario: Stage and remove from the wrong workspace  {#s-9460}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, and agent alpha of one, not running, with a handover note in one
- **WHEN** flume agent stage --name alpha, flume agent remove alpha and flume agent remove alpha --force are run in two
- **THEN** each exits with code 1 and names workspace one, and alpha's entry and its handover note are unchanged

#### Scenario: Stage and remove an agent of unknown workspace  {#s-544a}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, and agents that are not running and whose entries do not show their workspace
- **WHEN** flume agent stage is run for one of them in each workspace, and flume agent remove for another in each
- **THEN** every command exits with code 0
- **AND** each staged agent then belongs to the workspace it was staged in

### Requirement: Start, stop and restart  {#r-5e10}

When management is on, flume agent start --name N SHALL launch the agent by typing "flume agent --name N" (with its saved --project, or --workspace when it has none, and its saved --role) into a pane, and exit 1 when the agent is already running (saying where); flume agent stop --name N SHALL reply at once and exit 1 when the agent is not running, and then, once the agent's current turn has ended, tell the agent's session to end, with nothing typed, and wait, a minute at most, until the agent has ended (the requirement "An agent that was not ended is shown" says what follows when it does not); flume agent restart --name N SHALL likewise reply at once, tell the session to end after the turn ends and, once the agent has ended, launch it again. When the session ends meanwhile without flume having told it to, a restart that somebody asked for SHALL launch the agent all the same, unless it still waits for a handover note, and the automatic restart SHALL launch nothing and report no failure, and a handover note stays unread. The pane SHALL be the one saved on the agent's entry, whatever its label says, when that pane exists and is not in use; else, with --new-window, a pane in a new window; else the one that the requirement "An agent whose own pane cannot be used gets another" gives. A pane is in use when another agent is there (an entry of another name, of any workspace, has this pane saved and its launcher is alive or cannot be checked, or flume is just then restarting that agent in it), when something runs in it (its own process has child processes), or when its last line is not an empty prompt. Before flume types, it SHALL label the pane with the agent's name, save it on the agent's entry, and take the agent's label off the pane it had before, if that one still has it. When the process check gives no answer, so that flume cannot tell whether the agent is running, flume SHALL type nothing, open nothing and exit 1, saying so. A restart asked for while the agent's session is just ending, as after flume agent stop, when Claude Code has ended and its launcher has not yet, SHALL go on to the launch once the session has ended. A start made while flume has just typed the launch command for the agent, and it is not running yet, SHALL be refused with exit 1, for a minute at most, as long as something runs in the pane or its last line is not an empty prompt (the shell of a new pane may still be starting); once the pane is back at an empty prompt, the agent can be started again. Stop and restart of a running agent whose pane is gone or unknown (launched outside tmux) SHALL exit 1 and say so. When the turn has not ended within ten minutes, flume SHALL NOT tell the session to end. Each prints one line naming the pane and, for stop and restart, saying the action happens after the agent's current turn ends so that an agent acting on itself ends its turn now; with --json one JSON object with the fields name and pane (stop and restart also scheduled, true unless the agent was not running and restart only started it, or stop only ended its restart; restart also started and asked, true when it asked the agent for a handover note).

*Intent*: i-c851

#### Scenario: Start, stop and restart  {#s-5e11}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running (live launcher) with a saved pane whose command is node, and agent beta not running, with a saved pane at its shell
- **WHEN** the user runs flume agent stop --name alpha, flume agent start --name beta, and flume agent restart --name alpha
- **THEN** each exits 0, and the output of stop and restart says the action happens after the current turn ends
- **AND** alpha's session is told to end, once in all, and nothing is typed into its pane until the launcher of alpha has exited and its pane is at its shell; then "flume agent --name alpha" is typed in that same pane, and no window is opened
- **AND** the launch command for beta is typed into its saved pane, tagged beta, and no window is opened

#### Scenario: A busy agent is exited after its turn  {#s-5e14}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in the middle of a turn
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** the command exits 0 at once and the session is not told to end during the turn
- **AND** once the turn has ended, it is told to end, and after the pane shows a shell the launch command

#### Scenario: A turn that never ends  {#s-5e15}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in the middle of a turn that does not end
- **WHEN** the user runs flume agent stop --name alpha and the ten-minute limit passes (shortened in the test)
- **THEN** the session is not told to end, and the daemon's standard error says that alpha stayed busy

#### Scenario: Start when running, stop when not  {#s-5e12}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running (live launcher) and agent beta not running
- **WHEN** the user runs flume agent start --name alpha, and flume agent stop --name beta
- **THEN** both exit with code 1, no session is told to end and nothing is typed

#### Scenario: A busy or missing pane sends the agent to another pane  {#s-e821}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a window of the agents with room, agent beta not running whose saved pane runs another program (its process has a child process), and agent gamma not running whose saved pane is gone
- **WHEN** the user runs flume agent start --name beta, and flume agent start --name gamma
- **THEN** both exit with code 0, each launch command is typed into a new pane of that window, which has the agent's label, nothing is typed into beta's old pane, and no window is opened
- **AND** once gamma's pane is gone again, flume agent start --name gamma --new-window opens one window and types the launch command into it

#### Scenario: A new window opens in the launch folder  {#s-fea7}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agents alpha, beta and gamma not running, each with a saved pane that is gone: the saved folder of alpha is repo inside the workspace, beta has no saved folder and the saved folder of gamma no longer exists
- **WHEN** the user runs flume agent start with --new-window for alpha, flume agent restart with --new-window for beta and flume agent start with --new-window for gamma
- **THEN** the window of alpha opens in repo
- **AND** the windows of beta and gamma open in the workspace folder

#### Scenario: An editor in the agent's pane is left alone  {#s-7920}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an agent alpha whose launcher has exited, its pane now running an editor, and room in that pane's window
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** it exits 0, alpha's launch command is typed into a new pane of the same window, nothing is typed into the editor's pane, which no longer has alpha's label, and no window is opened

#### Scenario: Running agent without a pane  {#s-0c06}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running (live launcher) with no registered pane
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** the exit code is 1, standard error says it was launched outside tmux, and nothing is typed

#### Scenario: Unknown agent  {#s-5e13}

*Verification*: **executable**

- **GIVEN** a running daemon and management on
- **WHEN** the user runs flume agent start --name nobody
- **THEN** the exit code is 1 and standard error says there is no agent nobody

#### Scenario: A wrong label does not stop a restart  {#s-41bb}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, alpha running in its pane, and that pane labelled beta, while no agent beta runs there
- **WHEN** the user runs flume agent restart --name alpha --no-handover
- **THEN** alpha runs again in the same pane, which is labelled alpha
- **AND** no pane and no window was added

#### Scenario: A wrong label does not stop a start  {#s-6372}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, alpha not running, its pane at the shell and labelled beta, while no agent beta runs there
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha runs in that pane, which is labelled alpha, and no pane and no window was added

#### Scenario: A pane in use by another agent is left to it  {#s-7c5c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, beta running in a pane that alpha had, which is also saved as alpha's, and a free pane in the same window
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha runs in the free pane, which is labelled alpha and saved as alpha's
- **AND** beta's pane keeps its label, nothing is typed there, and no pane and no window was added

#### Scenario: A done agent comes back while another has its pane  {#s-8b25}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent coder running in a pane, and then ended with flume agent done, and agent reviewer then launched in that pane
- **WHEN** the user runs flume agent start --name coder
- **THEN** coder is not done and runs in another pane of that window
- **AND** the reviewer's pane keeps the reviewer's label, and nothing is typed there

#### Scenario: The pane an agent leaves loses its label  {#s-79b8}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, alpha not running, its saved pane labelled alpha and running another program, and room in its window
- **WHEN** the user runs flume agent start --name alpha
- **THEN** when the command has answered, the old pane has no label, and alpha's entry holds the new pane

#### Scenario: A prompt that comes late  {#s-d29b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and alpha running in its pane, whose shell shows its prompt only some time after alpha has ended
- **WHEN** the user runs flume agent restart --name alpha --no-handover
- **THEN** the launch command is typed into the same pane once the prompt is there, and no pane is opened

#### Scenario: The process check gives no answer  {#s-718b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha with a saved pane and no launcher recorded, and the process check not working
- **WHEN** the user runs flume agent start --name alpha
- **THEN** it exits 1 and says that flume cannot tell whether alpha is running
- **AND** nothing is typed, and no pane and no window is opened

#### Scenario: A stop when the process check gives no answer  {#s-fdbb}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running in its pane, and the process check not working
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** it exits 1 and says that flume cannot tell whether alpha is running
- **AND** nothing is typed

#### Scenario: A restart right after a stop  {#s-ab75}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha told to end by flume agent stop, Claude Code ended and its launcher not yet
- **WHEN** the user runs flume agent restart --name alpha --no-handover, and then the launcher ends and the pane is back at its prompt
- **THEN** alpha is launched once, its session was told to end once in all, and flume agent list shows - in the column NOTE

#### Scenario: Ended by the human during the automatic restart  {#s-5d99}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, its automatic restart due and waiting, in one case for its turn to end, in another for its handover note
- **WHEN** the human ends alpha's session
- **THEN** alpha is not launched, flume agent list shows - in the column NOTE, and a handover note that alpha wrote is still unread

#### Scenario: Ended by the human during a restart that somebody asked for  {#s-666b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, in the middle of a turn
- **WHEN** the user runs flume agent restart --name alpha --no-handover, and then the human ends alpha's session
- **THEN** alpha is launched again, once

#### Scenario: A second start right after the first  {#s-02d5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha not running, its saved pane at its shell
- **WHEN** the user runs flume agent start --name alpha, and again while the launch command runs in the pane but alpha is not yet recorded as running
- **THEN** the second exits 1 saying that alpha is just being started, nothing more is typed, and no pane is opened

#### Scenario: A second start while the shell of a new pane is starting  {#s-37c7}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha not running and with no saved pane, no free pane, and a shell that takes a second to start
- **WHEN** the user runs flume agent start --name alpha, and again at once, and in another case the first with --new-window
- **THEN** the second exits 1 saying that alpha is just being started, no second pane or window is opened, and the launch command runs once

#### Scenario: A start after a launch that failed at once  {#s-f0c6}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha started a moment ago, its launch command ended and its pane back at an empty prompt
- **WHEN** the user runs flume agent start --name alpha
- **THEN** it exits 0 and the launch command is typed in the same pane

### Requirement: A restart or start that is known not to work is refused  {#r-e4e5}

When flume agent restart is asked for a running agent, and when flume restarts one by itself, flume SHALL first check what can be known beforehand: that the agent's pane is known and still there, that the project saved on its entry is in flume.yaml, and that its instructions can be built for its role (the role exists and no layered file they are made of is broken). When one of these fails, flume SHALL leave the agent running and exit 1, saying on standard error in one line that the agent was not restarted and is still running, why, and what to do. It SHALL check the project and the instructions again right before it tells the session to end, and leave the agent running when that fails. flume agent start, and a restart of an agent that is not running, SHALL make the checks of the project and the instructions before they choose a pane, and exit 1 with the reason, leaving everything as it was. flume agent stop and flume agent done SHALL NOT make these checks.

*Intent*: i-543e

#### Scenario: A restart that cannot work is refused  {#s-1dd0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with the role tester, which was removed since
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** it exits 1, and standard error is "flume: agent 'alpha' was not restarted and is still running: no role tester (flume agent roles lists the roles). Restore the role, or launch it once by hand with another --role."
- **AND** alpha is still running, and its session is not told to end

#### Scenario: Shutting an agent down is not refused  {#s-e41d}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with a role that was removed since
- **WHEN** the user runs flume agent stop --name alpha, and in another case flume agent done --name alpha
- **THEN** each exits 0 and alpha's session is told to end; with done, alpha is marked done once it has ended

#### Scenario: A project that is no longer in flume.yaml  {#s-f770}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with a saved project that flume.yaml no longer names
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** it exits 1, says that alpha is still running and that its project is not in flume.yaml, and its session is not told to end

#### Scenario: A start that cannot work is refused  {#s-8fc0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a task nobody holds, and agent alpha not running with a role that was removed
- **WHEN** the user runs flume agent start --name alpha --task <the task>
- **THEN** it exits 1 naming the role
- **AND** nothing is typed, no pane and no window is opened, and nobody holds the task

#### Scenario: A role that goes missing while flume waits for the note  {#s-dd15}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with the role tester and asked for a handover note by flume agent restart
- **WHEN** the role is removed and alpha then writes its note
- **THEN** alpha's session is not told to end, alpha is still running, and flume agent list shows why it was not restarted

#### Scenario: A role that goes missing during the turn that a restart waits for  {#s-0688}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with the role tester, in the middle of a turn, and flume agent restart --no-handover run for it
- **WHEN** the role is removed and the turn then ends
- **THEN** alpha's session is not told to end, alpha is still running, and flume agent list shows why it was not restarted

### Requirement: From the end of a session to its new start  {#r-3bc5}

Once the session is told to end for a restart, flume SHALL launch the agent only when its launcher is surely gone; when that does not happen within a minute, or the process check gives no answer, the restart has failed. It SHALL then wait, for at most 20 seconds, until the pane is back at an empty prompt, before it judges whether the pane is in use. From then until the launch command is typed, a start of the agent SHALL be refused with exit 1, saying that it is being restarted, and its pane SHALL NOT be given to another agent. After the launch command is typed, flume SHALL wait up to a minute for the agent to run; when it does not, the restart has failed.

*Intent*: i-c851, i-2d82

#### Scenario: Start during a restart  {#s-d407}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha asked to end for a restart but not gone yet, or gone while its pane has no prompt yet
- **WHEN** the user runs flume agent start --name alpha
- **THEN** it exits 1 and says that alpha is being restarted; the launch command is typed once in all, by the restart

#### Scenario: A restarting agent keeps its pane  {#s-9caa}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, alpha being restarted, its launcher gone and its pane at a prompt, but alpha not launched yet, and agent beta not running, with that same pane saved as its own
- **WHEN** the user runs flume agent start --name beta
- **THEN** beta goes to another pane, and alpha is launched in its own

#### Scenario: A launch command that never starts the agent  {#s-3578}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha restarted, whose launch command is typed but starts nothing
- **WHEN** the minute has passed (shortened in the test)
- **THEN** flume agent list shows "restart failed: the launch command was typed in pane %1, but the agent did not start" on the line of alpha, %1 being its pane

#### Scenario: Flume cannot tell whether the agent has ended  {#s-fb2a}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha asked to end for a restart, when the process check stops working
- **WHEN** the minute has passed (shortened in the test)
- **THEN** the launch command is not typed, and flume agent list shows that the restart failed because flume cannot tell whether the agent has exited

### Requirement: An agent whose own pane cannot be used gets another  {#r-f8a1}

When management is on and flume starts or restarts an agent, without --new-window, that has no saved pane (it was staged and never launched, or launched where flume recorded no pane) or whose saved pane is gone or in use (the requirement "Start, stop and restart"), flume SHALL choose the pane itself, in this order: (1) a free pane in one of the windows named below: one that is not in use and whose label is empty or wrong, that is, names an agent that has no entry, that has not saved this pane, or that is flexible, surely not running, and not just being started, restarted or ended by flume; the pane that asked is never taken; (2) a split of the first of these windows that has fewer than 6 panes, laid out tiled; when tmux cannot split it, the next one; (3) a new window. So the pane of a stopped agent that keeps its place stays its own until flume agent done, and no window is opened while any of these windows has a free pane or room. A flexible agent takes its own pane first only when that is free in this sense too, its own label counting as empty. The agent's epic is the epic named by --epic, or the parent epic of the task named by --task; flume SHALL refuse --task and --epic together as a usage error. The windows are, in order, with an epic the epic's, in any tmux session, the asking pane's session first; and then, and with no epic (neither option given, a task with no parent epic, or a restart) from the start, the window of the agent's own pane if it is still there, the window of the pane that asked (the caller's TMUX_PANE, which start sends), the windows flume opened for agents with no epic, and then every other window that flume opened for agents or in which an agent of this workspace runs; of these, a window in which an agent of another workspace runs is left out, unless it is one of the epic's, or that of its own pane or of the pane that asked.

Every window flume opens for an agent, with --new-window too, SHALL be marked as one (the window option @flume_agents set to 1, which flume agent done sets too on the window of the pane it frees), named with the epic's ID and marked with it (the window option @flume_epic) when the agent has an epic, and named agents when it has none. It opens in the tmux session of the pane that asked, else in that of the first window looked at, else where tmux chooses. New panes and windows SHALL open in the folder saved on the agent's entry, and in the workspace folder when the entry has none or that folder no longer exists; in a free pane whose shell is in another folder, or in one flume cannot tell, the typed line SHALL first change to that folder.

flume SHALL label the chosen pane with the agent's name (@flume_agent) and type the launch command into it. A pane chosen for one start SHALL NOT be chosen by another start made at the same time. flume SHALL refuse a task that does not exist, and an --epic that is not an epic, with exit code 1 and an error saying so, before opening a window, splitting a pane or typing, so that a refused start leaves nothing behind.

*Intent*: i-c851, i-3424

#### Scenario: An idle shell pane in the epic's window is reused  {#s-f8a2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic with a task, a tmux window of the epic holding a busy pane (an agent) and an idle shell pane, and a staged agent alpha
- **WHEN** the user runs flume agent start --name alpha --task <the task>
- **THEN** the exit code is 0, the launch command for alpha is typed into the idle shell pane, which is tagged alpha, and no window is opened and no pane is added

#### Scenario: A window of the epic with room is split  {#s-f8a3}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic, a tmux window of the epic holding one busy pane, and a staged agent alpha
- **WHEN** the user runs flume agent start --name alpha --epic <the epic>
- **THEN** the window holds two panes, the new one tagged alpha with the launch command typed into it, and no window is opened

#### Scenario: An epic's window in another session is used before a new window  {#s-f8a9}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic whose window is in tmux session main with one busy pane and one idle shell pane, a pane of session two that asks, and a staged agent alpha
- **WHEN** flume agent start --name alpha --epic <the epic> is run from the pane of session two
- **THEN** it exits 0, alpha is tagged on the idle pane in session main, the launch command is typed there, and no pane or window is added

#### Scenario: With every window full an epic gets a new window  {#s-f8a4}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic whose only window holds 6 busy panes, no other window that holds agents, a staged agent alpha, and the start asked from a pane in a second tmux session, whose window holds 6 panes too
- **WHEN** the user runs flume agent start --name alpha --epic <the epic>
- **THEN** a new window named with the epic's ID opens in the second session, marked for agents and with the epic, its pane is tagged alpha, the launch command is typed into it, and the full window still holds 6 panes

#### Scenario: No epic uses the asking agent's window, then a new agents window  {#s-f8a5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a coordinator's pane in a window with room, and staged agents alpha and beta
- **WHEN** the start of alpha is asked from the coordinator's pane, and then 4 more panes are filled and the start of beta is asked from it again
- **THEN** alpha's pane is a new pane in the coordinator's window, and beta, started once that window holds 6 panes, gets a new window named agents with no epic

#### Scenario: Two starts at once choose different panes  {#s-f8a6}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic whose window holds one busy pane and one idle shell pane, and staged agents alpha and beta
- **WHEN** flume agent start is run for alpha and for beta at the same time, both with that epic
- **THEN** both exit 0, alpha and beta are tagged on two different panes, and each launch command is typed once

#### Scenario: A refused start leaves nothing behind  {#s-f8a7}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a staged agent alpha, an epic and a task that is not an epic
- **WHEN** the user runs flume agent start --name alpha with --task nope, with --epic naming the task that is not an epic, and with --task and --epic together
- **THEN** the first two exit 1 and the third exits 2, each with an error on standard error, and no window or pane was added and nothing was typed

#### Scenario: An agent with a pane keeps it  {#s-f8a8}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic, and agent beta not running with a saved pane at its shell
- **WHEN** the user runs flume agent start --name beta --epic <the epic>
- **THEN** the launch command is typed into its saved pane and no window or pane is added

#### Scenario: No free pane  {#s-858d}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha not running whose pane is gone, no free pane among the agents' panes, and a window that holds agents with room
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha's launch command is typed into a new pane of that window, and no window was added

#### Scenario: An agent with no saved pane  {#s-b46f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha that ran before, outside tmux, so that its entry holds a folder and no pane, and a free pane in a window flume opened for agents
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha goes to the free pane, which is then saved on its entry, and no pane and no window was added

#### Scenario: Every window is full  {#s-32cb}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha not running whose pane is gone, and every window that holds agents full
- **WHEN** the user runs flume agent start --name alpha
- **THEN** one window was added, named agents and marked for agents, and alpha's launch command is typed there

#### Scenario: Room only in a window flume did not open  {#s-a7dd}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, no epic, the windows flume opened full, and a window without flume's mark that has room and in which an agent of this workspace runs
- **WHEN** the user runs flume agent start --name alpha, whose pane is gone
- **THEN** alpha goes to a new pane of that window, and no window was added

#### Scenario: Room only in an epic's window  {#s-1a2d}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, no epic, the windows flume opened for agents with no epic full, and room in the window of an epic
- **WHEN** the user runs flume agent start --name alpha, whose pane is gone
- **THEN** alpha goes to a new pane of that window, and no window was added

#### Scenario: A window of another workspace's agents is not used  {#s-adb5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and as the only window that flume opened for agents one with room in which an agent of another workspace runs
- **WHEN** the user runs flume agent start --name alpha, whose pane is gone
- **THEN** a window is opened for alpha, and the other window has as many panes as before

#### Scenario: A window asked for by hand is the epic's  {#s-548a}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic that has no window, and staged agents alpha and beta
- **WHEN** the user runs flume agent start --name alpha --new-window --epic <the epic>, and then flume agent start --name beta --epic <the epic>
- **THEN** the first opens a window with the epic's name and both marks
- **AND** beta goes to a new pane of that window, and no other window is opened

#### Scenario: Tmux cannot split a window  {#s-2e04}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha not running whose pane is gone, and two windows flume opened, the first too small to split and the second with room
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha goes to a new pane of the second window, and no window was added

#### Scenario: A free pane in another folder  {#s-8bef}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents alpha and beta not running, their panes gone, with a saved folder that has a space in its name, and two free panes, one whose shell is in another folder and one whose shell is in that folder
- **WHEN** the user runs flume agent start for alpha and then for beta
- **THEN** both launch commands run in the saved folder, and only the line typed in the first pane changes the folder

#### Scenario: A flexible agent takes an empty pane  {#s-b94c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a window that holds agents, in which beta runs in the pane that the flexible agent alpha had, and another agent's pane whose session flume agent done has ended
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha is launched in the ended agent's pane, and no pane and no window was added

#### Scenario: A new flexible agent too  {#s-96b1}

*Verification*: **executable**

- **GIVEN** the window and the agents of the scenario "A flexible agent takes an empty pane", and a flexible agent gamma that was staged and never ran
- **WHEN** the user runs flume agent start --name gamma
- **THEN** gamma is launched in the ended agent's pane, and no pane and no window was added

#### Scenario: No empty pane  {#s-d4e3}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, every pane in use, and one window that holds agents with five panes
- **WHEN** the user runs flume agent start for a flexible agent
- **THEN** it is launched in a sixth pane of that window, and no window was added

#### Scenario: Every window is full, for a flexible agent  {#s-132b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and every window that holds agents with six panes in use
- **WHEN** the user runs flume agent start for a flexible agent
- **THEN** one window was added, and the agent is launched there

#### Scenario: A full epic  {#s-9a1d}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an epic whose window holds six panes in use, and another window that holds agents, with an empty pane
- **WHEN** the user runs flume agent start for a flexible agent with --epic naming that epic, and then, with no empty pane left, for a second one
- **THEN** the first is launched in the empty pane, the second in a new pane of that other window, and no window was added

#### Scenario: An agent that keeps its place does not move  {#s-702e}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an agent gamma that keeps its place and runs, and another window that holds agents, with an empty pane
- **WHEN** the user runs flume agent restart --name gamma
- **THEN** gamma runs in its own pane again

#### Scenario: Whose pane another agent may have  {#s-2098}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and a window that holds agents, with the panes of two agents that do not run and are not done, kept, which keeps its place, and after it loose, which is flexible
- **WHEN** the user runs flume agent start for another agent
- **THEN** it is launched in the pane of loose, and the pane of kept is still labelled kept

#### Scenario: The pane of a flexible agent that is being ended  {#s-6a26}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and a flexible agent alpha being ended by flume agent done, whose session has ended and whose pane is back at its prompt, before flume has marked it done
- **WHEN** the user starts another agent
- **THEN** it is not launched in alpha's pane, and alpha's pane keeps its label until alpha is done

#### Scenario: A flexible agent does not take a pane that is kept for another  {#s-5bc2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a flexible agent alpha that does not run, whose saved pane is now that of agent kept, which keeps its place and does not run, and no other empty pane
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha is launched in a new pane, and the old one is still labelled kept

#### Scenario: A window whose agents have all ended  {#s-528f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and as the only window that held agents one without flume's mark, whose one agent runs
- **WHEN** the user runs flume agent done for that agent, its session ends, and then flume agent start for another
- **THEN** the other agent is launched in the pane of the first, and no pane and no window was added

### Requirement: A limit on the agents that run  {#r-f8b1}

When the user runs flume agent start or flume agent restart for an agent that is not running, and as many other agents hold a place as the workspace's limit, or more, flume SHALL start nothing, open no window and exit with code 1, saying on standard error that the limit is this workspace's, the limit, the agents that hold the places, each flexible one marked "(flexible)", and how to free a place: end a flexible agent that has finished or only waits, with flume agent done, and with --handover when its work may come back to it. It SHALL also say that an agent not marked flexible keeps its place and is not to be ended to make room. An agent of this workspace holds a place while it runs, whether it works, is idle or waits for the human; while flume cannot tell whether it runs; and while flume is starting or restarting it. An agent that does not run holds none, whether or not it is done. Agents of other workspaces, and agents whose workspace is not known (the requirement "A workspace's daemon acts only on its own agents"), SHALL NOT count, except while this workspace's flume is starting or restarting them; there is no limit for the whole computer. The limit is the key agents_max in the workspace's .flume/config.yaml, a whole number of at least 1, and 12 when the key is missing or not such a number. The limit is looked at once, when the command is accepted. A restart of an agent that runs, or of which flume cannot tell whether it runs, SHALL have no limit, as it has its place already; so has the automatic restart, and an agent that flume is just starting or restarting keeps its place until it runs.

Flume is starting an agent from the moment it chooses the pane until the agent runs or the launch command could not be typed, for a minute at most.

*Intent*: i-bac7, i-6748

#### Scenario: Past the limit nothing starts  {#s-f8b2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 2 in the config, agents a and b of the workspace running, b flexible, and an agent c staged in it
- **WHEN** the user runs flume agent start --name c, then flume agent restart --name a, then, once a's session has ended for good, flume agent start --name c again
- **THEN** the first exits 1 with an error that says the limit is 2, names a and b (flexible), names flume agent done with --handover, and says not to end an agent that is not marked flexible, and nothing is typed and no window or pane is added
- **AND** the restart is not refused for the limit, and the last start exits 0

#### Scenario: A restart at the limit  {#s-80bc}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 1 in the config, agent a of the workspace running, and agent b of it registered and not running
- **WHEN** the user runs flume agent restart --name b, and then flume agent restart --name a --no-handover
- **THEN** the first exits 1 with the error that flume agent start gives at the limit, and nothing is typed and no window or pane is added
- **AND** the second exits 0, also when agents_max is 1 and two agents run

#### Scenario: The default limit is 12  {#s-f8b3}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, no agents_max in the config, 12 agents of the workspace running, and a 13th staged in it
- **WHEN** the user runs flume agent start for the 13th
- **THEN** it exits 1 and the error says the limit is 12

#### Scenario: An agent that is not running holds no place  {#s-e37c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 2 in the config, one agent of the workspace running, another that is registered, not running and not done, and a third staged
- **WHEN** the user runs flume agent start for the third
- **THEN** it exits 0, and the second agent is still registered, and not marked done

#### Scenario: Agents that run hold theirs  {#s-6b9f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 2 in the config, and two agents of the workspace running, one of them idle and the other in the middle of a turn
- **WHEN** the user runs flume agent start for a third
- **THEN** it exits 1, and the error says what the limit is and how to free a place

#### Scenario: Two starts at once with one place left  {#s-7df0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 1 in the config, and agents a and b staged
- **WHEN** the user runs flume agent start for a and for b at the same time
- **THEN** one exits 0 and the other exits 1 for the limit, and one launch command is typed

#### Scenario: An agent that cannot be checked counts  {#s-b424}

*Verification*: **executable**

- **GIVEN** a running daemon whose process check cannot run, management on, agents_max 1 in the config, an agent a of the workspace that records a launcher, and an agent b staged
- **WHEN** the user runs flume agent start --name b
- **THEN** it exits 1 for the limit, naming a, and nothing is typed

#### Scenario: Another workspace's agents do not count  {#s-9b24}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on, agents_max 2 in the config of one, one agent of one and three agents of two, all running, and an agent b staged in one
- **WHEN** the user runs flume agent start in one for b, and then stages an agent c in one and runs flume agent start for it
- **THEN** the first exits 0
- **AND** the second exits 1 with an error that says this workspace's limit is 2 and names its two agents and none of two's, and nothing is typed and no window is opened for it

#### Scenario: An agent staged in another workspace does not count  {#s-1825}

*Verification*: **executable**

- **GIVEN** the running daemons of workspaces one and two, management on, agents_max 1 in the config of one, an agent staged in two and never launched, and an agent alpha staged in one
- **WHEN** the user runs flume agent start in one for alpha
- **THEN** it exits 0

#### Scenario: Starting an agent of no known workspace  {#s-9305}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, management on, agents_max 1 in its config, and agents u and v whose workspace is not known
- **WHEN** the user runs flume agent start in one for u, and then at once for v
- **THEN** the first exits 0
- **AND** the second exits 1 with an error that says the limit is 1 and names u, which is being started, and nothing is typed and no window is opened for it

### Requirement: An agent is done  {#r-f8c1}

When the user runs flume agent done (for the agent that the requirement "A command without a name acts on the calling agent" gives) and management is on, flume SHALL reply at once and exit 0, and then, once the agent's current turn has ended, end its session as flume agent stop does. When its launcher is surely gone, flume SHALL wait, for at most 20 seconds, until the pane is back at an empty prompt, and only then clear the @flume_agent tag of its pane (only while the tag is still that agent's), mark the pane's window as one that holds agents, leave the pane open at its shell, and mark the entry done. An agent that is not running is marked done at once, and its pane's tag cleared, and so it is when its session ends by itself while flume waits, or after flume agent stop. When an agent's Claude Code has ended and its launcher has not, there is no session left to tell: flume SHALL then give the launcher a few seconds to end before it counts the agent as not ended. When the process check gives no answer, so that flume cannot tell whether the agent is running, flume SHALL do nothing and exit 1, saying so.

With --handover flume SHALL first ask a running agent that has no fresh handover note (the requirement "Restart and the handover note") for one, with the notification "Write your handover note now with `flume agent handover write`, then end your turn. Your session will be ended, and you go on from your note when you are started again." (that requirement says how long it waits and when a request is dropped), and ends the session only once the note is there and the agent's turn has ended. Without the option flume asks for nothing.

A done agent SHALL show done in the LIVE column of flume agent list (--json: done true, and live as usual) and SHALL stay in the registry until flume agent prune removes it. Launching it (flume agent), staging it or starting it again SHALL make it not done. The automatic restart at the final context threshold, and any restart still waiting for a note or an exit, SHALL NOT launch a done agent; an explicit flume agent start or restart SHALL. With management off the command SHALL behave as the requirement "Session management is off by default" says for stop: nothing typed, the Sorry message on standard error, exit 1. An agent with no entry is refused with exit 1.

*Intent*: i-10b9

#### Scenario: Done ends the session and frees the pane  {#s-f8c2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha of the workspace running (live launcher) in a pane tagged alpha at a shell prompt
- **WHEN** the user runs flume agent done --name alpha, and alpha's launcher then exits
- **THEN** it exits 0, alpha's session is told to end, the pane is then no longer tagged, still exists, and the entry of alpha is done
- **AND** flume agent list shows alpha as done, and --json has done true

#### Scenario: Done again makes a launch not done  {#s-f8c3}

*Verification*: **executable**

- **GIVEN** a done agent alpha, not running, whose pane still exists at its shell
- **WHEN** the user runs flume agent start --name alpha, and another agent is staged and done is run for a never-launched one
- **THEN** alpha is not done after the start, and the done agent that was never launched is marked done at once without typing anything

#### Scenario: An automatic restart leaves a done agent alone  {#s-f8c5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a done agent alpha that is not running, and agent beta running whose restart is waiting to launch it
- **WHEN** the automatic restart at the final context threshold fires for alpha, and beta becomes done and its launcher exits while its restart waits
- **THEN** nothing is typed into either pane and both entries stay done

#### Scenario: Done with management off  {#s-f8c4}

*Verification*: **executable**

- **GIVEN** a workspace with no agents line in its config
- **WHEN** the user runs flume agent done --name alpha
- **THEN** the exit code is 1, nothing is typed, and the first line of standard error is "Sorry, agent session management is not enabled in this workspace."

#### Scenario: The note comes first  {#s-1005e}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with no handover note
- **WHEN** the user runs flume agent done --name alpha --handover
- **THEN** it exits 0 and says that alpha was asked for a note, with --json asked is true, and alpha has a notification with the request; its session is not told to end
- **AND** once alpha has written its note and its turn has ended, its session is told to end, and once its session has ended alpha is done and the note is still there, unread

#### Scenario: No note in time means the agent goes on  {#s-df01}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and asked for a note by flume agent done --handover
- **WHEN** the time to write it passes (shortened in the test)
- **THEN** alpha's session is not told to end, alpha is not done, and flume agent list shows "not ended: ", that it wrote no note in time, and that it has not read the request

#### Scenario: No note when the work is over  {#s-f291}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with no handover note
- **WHEN** the user runs flume agent done --name alpha, and its session ends
- **THEN** its session was told to end once, asked is false, and alpha is done

#### Scenario: A fresh note is there  {#s-6a54}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with an unread note written after its last launch
- **WHEN** the user runs flume agent done --name alpha --handover
- **THEN** asked is false, and alpha's session is told to end

#### Scenario: A note from before the last launch  {#s-41cf}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with an unread note written before its last launch
- **WHEN** the user runs flume agent done --name alpha --handover, and in another case flume agent restart --name alpha
- **THEN** alpha is asked for a note, and its session is not told to end before a new one is there

#### Scenario: The session ends by itself while flume waits for the note  {#s-d00b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and asked for a note by flume agent done --handover
- **WHEN** alpha's session ends without a note
- **THEN** alpha is done, its session was not told to end, and flume agent list shows - in the column NOTE

#### Scenario: The launcher ends a moment after Claude Code  {#s-bb94}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, in one case told to end by flume agent stop, in another in the middle of a turn
- **WHEN** the user runs flume agent done --name alpha, Claude Code ends (in the second case by itself), and alpha's launcher ends a moment after it
- **THEN** alpha is done, done has not told its session to end a second time, and flume agent list shows - in the column NOTE

#### Scenario: Another agent started right after done  {#s-8f07}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running in the only window that holds agents
- **WHEN** the user runs flume agent done --name alpha, and another agent is started as soon as alpha is marked done
- **THEN** it is launched in alpha's pane

### Requirement: Flume does one thing at a time with an agent  {#r-794b}

Flume SHALL do at most one of these with an agent at a time: start it, restart it, stop it for flume agent stop, end it for flume agent done. While it ends an agent for flume agent done, flume agent start and flume agent restart SHALL be refused with exit 1, saying that the agent is being ended and to start it again once it has ended, also while it still runs, and the automatic restart SHALL do nothing. While the launch of an agent is under way (its command was typed, and the pane runs something or is not back at an empty prompt) and the agent does not run yet, flume agent done SHALL be refused with exit 1, saying that the agent is just being started and to try again once it runs. flume agent done SHALL take the place of a restart or an earlier done that is not over, and a later flume agent restart that of a restart that has not told the session to end yet; once it has, another restart is refused with exit 1, saying that the agent is being restarted. flume agent stop SHALL take the place of a restart that is not over, so that the agent does not come back: while the old session still runs or is ending, it is accepted as for any running agent; when that session has ended and the launch command is not typed yet, it exits 0 and says that the restart was stopped and that the agent is not running and will not come back; once the launch command is typed and the agent does not run yet, it is refused with exit 1, saying that the agent is just being started, that nothing was stopped and to try again once it runs. A stop given while flume agent done is not over ends the agent without waiting for its note, and the agent is still marked done. A later flume agent restart or flume agent done takes the place of a stop that is not over. What has lost its place SHALL do nothing more, launch nothing and report no failure, and a session is told to end once in all, also when one command takes over from another; only a command given after "the agent did not exit" SHALL tell it again. What one session was told does not count for the next: an agent that has ended and was launched again by hand, also before flume has seen it, is ended by the next command as any other. An agent that somebody launched again meanwhile, up to the moment in which its entry is written, SHALL NOT be marked done, and what its launch has written to the entry stays.

*Intent*: i-10b9

#### Scenario: Done while a done waits for the note  {#s-50df}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and asked for a note by flume agent done --handover
- **WHEN** the user runs flume agent done --name alpha
- **THEN** its session is told to end, once, without a note, and alpha is done once its session has ended

#### Scenario: Done while a restart waits  {#s-d3d9}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and being restarted, in one case asked for its note, in another with --no-handover in the middle of a turn
- **WHEN** the user runs flume agent done --name alpha, its turn ends, and its session ends
- **THEN** its session is told to end once in all, alpha is done and is not launched again, and flume agent list shows - in the column NOTE

#### Scenario: Done when a restart has told the session to end  {#s-0db7}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha told to end by flume agent restart, its session still ending
- **WHEN** the user runs flume agent done --name alpha, and its session ends
- **THEN** its session is not told again, alpha is done and is not launched again, and flume agent list shows - in the column NOTE

#### Scenario: Start and restart of an agent that is being ended  {#s-6601}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha being ended by flume agent done, in one case still running, in another gone while its pane has no prompt yet
- **WHEN** the user runs flume agent start --name alpha, and flume agent restart --name alpha
- **THEN** all exit 1 with an error that says that alpha is being ended and to start it again once it has ended; no launch command is typed

#### Scenario: The automatic restart of an agent that is being ended  {#s-91af}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha being ended by flume agent done --handover, waiting for its note
- **WHEN** the automatic restart at the final context threshold comes due
- **THEN** alpha's session is not told to end, and the entry holds no restart_failed

#### Scenario: Launched by hand while flume ends it  {#s-5236}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha told to end by flume agent done
- **WHEN** alpha's session ends and alpha is launched again by hand before its pane is back at a prompt, in one case before flume has seen that the session ended, in another after it, and the time that flume waits for the end passes
- **THEN** alpha is not done, and flume agent list shows - in the column NOTE

#### Scenario: Launched in the moment in which flume marks it done  {#s-b3af}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha, not running, whose pane has its label
- **WHEN** the user runs flume agent done --name alpha, and alpha's launcher records itself while flume frees the pane
- **THEN** it exits 1 and says that alpha was just launched again, and alpha is running, not done, and its pane has its label

#### Scenario: Done right after a start  {#s-0e51}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha, whose launch command flume agent start has just typed, and which does not run yet
- **WHEN** the user runs flume agent done --name alpha --handover --wait
- **THEN** it exits 1 and says that alpha is just being started and to try again once it runs, and alpha is not done
- **AND** once the launch has failed and the pane is back at its prompt, flume agent done --name alpha marks it done

#### Scenario: Stop while a restart waits or its session is ending  {#s-5200}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and being restarted, in one case in the middle of its turn, in another told to end, its session still ending
- **WHEN** the user runs flume agent stop --name alpha, its turn ends, and its session ends
- **THEN** the command exits 0, the session is told to end once in all, alpha is not launched again and not marked done, and flume agent list shows - in the column NOTE

#### Scenario: Stop when the old session of a restart has ended  {#s-ec6a}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha being restarted, its old session ended and its pane not back at a prompt yet
- **WHEN** the user runs flume agent stop --name alpha, and the pane is back at its prompt
- **THEN** it exits 0 and says that the restart was stopped and that alpha will not come back, with --json scheduled is false, alpha is not launched, and flume agent list shows - in the column NOTE

#### Scenario: Stop when a restart has just launched the agent  {#s-40c1}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha being restarted, its launch command typed, and not running yet
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** it exits 1 and says that alpha is just being started, that nothing was stopped and to try again once it runs
- **AND** once alpha runs, flume agent stop --name alpha exits 0, and its session is told to end

#### Scenario: A stop during a restart that fails  {#s-3e86}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha being restarted, in the middle of its turn
- **WHEN** the user runs flume agent stop --name alpha, and alpha's turn ends with text of the human's in its input line
- **THEN** alpha goes on running and is not restarted, its session is not told to end, and flume agent list shows "not ended: its input line has text in it"

#### Scenario: Stop while a done waits for the note  {#s-8809}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and asked for a note by flume agent done --handover
- **WHEN** the user runs flume agent stop --name alpha, and its session ends
- **THEN** its session is told to end without the note, and alpha is marked done

#### Scenario: Launched again by hand just after it ended  {#s-413b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha told to end, in one case by flume agent stop, in another by flume agent done
- **WHEN** alpha's session ends, alpha is launched again by hand in the same pane before flume has looked, and the user runs flume agent done --name alpha, and in another case flume agent stop
- **THEN** the new session is told to end, once, and the old one is told nothing more
- **AND** flume agent list shows - in the column NOTE

#### Scenario: A stop after the agent did not exit  {#s-26a5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha, which was told to end by flume agent stop and did not exit within the minute (shortened in the test)
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end again

### Requirement: An agent that was not ended is shown  {#r-0a4e}

When flume agent done, with or without --handover, or flume agent stop does not end the agent after the command has answered, flume SHALL leave its session running, save the reason, as one line, in the field end_failed of the agent's entry, and say it on the daemon's standard error. That holds when flume could not ask for the note or did not tell the session to end, also as management was switched off meanwhile, when no note came in time, and when the session did not end. flume SHALL write nothing to the entry of an agent that has become another workspace's. The field SHALL be removed when the agent is launched again, however that is done, when flume agent done, flume agent stop or flume agent restart is accepted for it. flume agent list shows it in the column NOTE. Once the agent has ended, list and show SHALL no longer show it, also when the field is still in the entry; they go on showing it when flume cannot tell whether the agent runs. An entry holds at most one of restart_failed and end_failed, that of the last failure.

While flume holds back from ending or restarting an agent as it cannot see the whole input line (the requirement "Ending is guarded"), it SHALL save that, as one line, in the field end_held of the agent's entry, and flume agent list shows "not ended yet: " and the reason in the column NOTE. The field SHALL be removed when flume no longer holds back, when the agent is launched again, and when flume agent done, flume agent stop or flume agent restart is accepted for it; once the agent has ended, list and show SHALL no longer show it. Flume forgets what it holds when its daemon stops: at its start the daemon SHALL put the reason "flume serve was restarted before it could see the input line; give the command again" in end_failed, in place of end_held, for each agent of its own workspace that has the field.

*Intent*: i-10b9, i-2d82

#### Scenario: Text in the input line  {#s-80b9}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with text of the human's in its input line
- **WHEN** the user runs flume agent done --name alpha
- **THEN** it exits 0, alpha's session is not told to end, and the line of alpha in flume agent list ends with "not ended: its input line has text in it", and end_failed holds the reason in the JSON of list and show

#### Scenario: The reason goes away  {#s-f0e0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with end_failed on its entry
- **WHEN** the user runs flume agent done --name alpha, and in other cases flume agent restart and flume agent stop, and in another alpha is launched again
- **THEN** the entry no longer holds end_failed, in the first three cases once the command has answered

#### Scenario: A failed stop shows in the list  {#s-94a6}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, in one case with text of the human's in its input line, in another not exiting when it is told to end
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** it exits 0, alpha is not marked done, and the line of alpha in flume agent list ends with "not ended: " and the reason, "its input line has text in it" and "the agent did not exit", and end_failed holds the reason in the JSON of list and show

#### Scenario: The reason is not shown once the agent has ended  {#s-f48b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, which flume agent stop could not end
- **WHEN** alpha's session ends
- **THEN** the line of alpha in flume agent list ends with -, and end_failed is null in the JSON of list and show

#### Scenario: A new stop that fails shows its own reason  {#s-247c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, which flume agent stop could not end as its input line had text in it
- **WHEN** the input line is empty again, alpha waits for an answer, and the user runs flume agent stop --name alpha
- **THEN** it exits 0, and flume agent list shows "not ended: " and only the new reason, that alpha is waiting for an answer

#### Scenario: A later command takes the place of one that is held  {#s-f54f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha that keeps its place, in a pane so small that flume cannot see its whole input line, held back from ending by flume agent stop
- **WHEN** the user runs flume agent stop, and in other cases flume agent done and flume agent restart --no-handover, and then the whole input line can be seen
- **THEN** alpha's session is told to end once, and what follows is what the later command does

#### Scenario: The daemon is started again while an agent is held  {#s-c787}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha that keeps its place, in a pane so small that flume cannot see its whole input line, held back from ending by flume agent stop, and an agent of another workspace with end_held on its entry
- **WHEN** the daemon is stopped and started again
- **THEN** flume agent list shows "not ended: flume serve was restarted before it could see the input line; give the command again" for alpha
- **AND** the entry of the other workspace's agent is unchanged

#### Scenario: A second daemon cannot start while an agent is held  {#s-37ae}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha held back from ending by flume agent stop, as flume cannot see its whole input line
- **WHEN** a second daemon of the same workspace is started on the same port, and ends as the port is in use
- **THEN** alpha still shows as not ended yet, not as not ended
- **AND** the first daemon tells alpha's session to end once the whole input line can be seen

### Requirement: Done can wait until the agent has ended  {#r-4487}

With --wait, flume agent done SHALL return only when the agent is marked done, with exit code 0, or when it was not ended, with exit code 1 and the reason on standard error. When flume holds back from ending the agent (the requirement "Ending is guarded"), it SHALL return at once with exit code 1 and say that the agent was not ended yet and why; flume still ends the agent once it can. It SHALL also exit 1, saying why, when the agent is removed, launched again or becomes another workspace's meanwhile, and when neither has happened after the longest time flume can take to end an agent, as the daemon may have been stopped. For the calling agent itself (the one AGENT_NAME names), whose turn would never end, --wait is a usage error: exit code 2, with nothing sent to the daemon. When the agent was asked for a note and its session ended before it wrote one, the line that says it has ended SHALL say that too. With --json the one JSON object is printed at the end.

*Intent*: i-6748

#### Scenario: Wait until the agent has ended  {#s-c83c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running
- **WHEN** the user runs flume agent done --name alpha --wait, and alpha's session ends a moment after it was told to
- **THEN** the command returns only then, with exit code 0, and the entry is marked done

#### Scenario: It ended without the note it was asked for  {#s-a596}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with no handover note
- **WHEN** the user runs flume agent done --name alpha --handover --wait, and alpha's session ends by itself before it writes one
- **THEN** the command exits 0, and its output says that alpha is marked done and that its session ended before it wrote a handover note

#### Scenario: Wait for an agent that is not ended  {#s-4743}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with text of the human's in its input line
- **WHEN** the user runs flume agent done --name alpha --wait
- **THEN** it exits 1, and standard error holds "its input line has text in it"

#### Scenario: Wait for an agent that is held  {#s-8cd7}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha that keeps its place, in a pane so small that flume cannot see its whole input line, between turns
- **WHEN** the user runs flume agent done --name alpha --wait
- **THEN** it exits 1, and standard error says that alpha was not ended yet, and that flume cannot see its whole input line and tries again until it can

#### Scenario: An agent cannot wait for its own end  {#s-071b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running
- **WHEN** alpha runs flume agent done --wait, and flume agent done --name alpha --wait
- **THEN** each exits 2, and alpha's session is not told to end

#### Scenario: The daemon stops meanwhile  {#s-0b3f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha in the middle of a turn, and shortened waits
- **WHEN** the user runs flume agent done --name alpha --wait, and what the daemon was doing is lost
- **THEN** the command exits 1 after the longest time the end can take, and says that alpha has not ended in time

#### Scenario: The review starts though every place was taken  {#s-7ee4}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agents_max 2 in the config, and two agents running, one of them a flexible coder whose task needs a review
- **WHEN** the user runs flume agent done --name coder --handover --wait, the coder writes its note, and then at once flume agent start for its reviewer
- **THEN** both exit 0, the reviewer is launched, the coder's note is still there, unread, and agents_max is unchanged

### Requirement: Start with a task assigns it  {#r-d737}

When the user runs flume agent start --name N --task ID and the agent starts, flume SHALL then make N the owner and assignee of the task and clear asked_for, as flume task assign ID N would, as one commit with an assign line in the task's history; before starting anything flume SHALL apply the rules of flume task assign for the caller (an agent caller is refused, with exit code 1 and nothing started, written or committed, when the task is held by someone else or is lent; the human is never refused), and an agent N that already owns the task SHALL change nothing (a task it has lent stays lent). Ticket: fl-jde4.

#### Scenario: Start with a task assigns it  {#s-ff7d}

*Verification*: **executable**

- **GIVEN** a running daemon with agents managed, a staged agent alpha and an open task with no assignee
- **WHEN** the user runs flume agent start --name alpha --task with the task's ID
- **THEN** the exit code is 0, the task's owner and assignee are alpha and the git history gained one commit

#### Scenario: A refused assignment starts nothing  {#s-1c49}

*Verification*: **executable**

- **GIVEN** a running daemon with agents managed, a staged agent alpha, and a task held by scout
- **WHEN** the agent rook runs flume agent start --name alpha --task with the task's ID
- **THEN** the exit code is 1, nothing was typed into any pane or window, and the task is still held by scout

#### Scenario: An owner that lent the task keeps the loan  {#s-0f60}

*Verification*: **executable**

- **GIVEN** a running daemon with agents managed, a staged agent alpha that owns a task lent to human for decision
- **WHEN** the agent alpha is started with --task and that task
- **THEN** the exit code is 0 and the task is still lent to human for decision with owner alpha

#### Scenario: A started agent's task is at its first step  {#s-2482}
*Verification*: **executable**
- **GIVEN** a running daemon with agents managed, a staged agent alpha, a workflow with steps chosen and an open task with no assignee
- **WHEN** the user runs flume agent start --name alpha --task with the task's ID
- **THEN** the task is at the workflow's first step, its history holds a step_start line, and the tasks repository has one new commit


### Requirement: Restart and the handover note  {#r-5e20}

A handover note is fresh when it is unread and was written after the agent's last launch. When the agent is running and has no fresh handover note, flume agent restart SHALL reply at once, saying it asked the agent for a handover note and restarts it once the note is written, and give the agent the notification "Write your handover note now with `flume agent handover write`, then end your turn. You will be restarted." (the requirement "Notifications are kept until they are read"), also when the agent asked for its own restart. The agent's turn is not waited for with the request. While flume holds back from ending the agent as it cannot see the whole input line (the requirement "Ending is guarded"), it SHALL NOT make the request yet, unless the agent waits for an answer; once it can see the line it makes it, when there is still no fresh note. flume SHALL restart the agent (as the previous requirement says) once a fresh note exists, and SHALL NOT restart it when none appears within twenty minutes of the request (twice FLUME_SESSION_IDLE_TIMEOUT_MS: ten for the turn that is under way and ten for the note), when its session ends before that, or when flume cannot notify it; it SHALL report that on the daemon's standard error and as the requirement "A restart that failed is shown" says, and when no note came in time also whether the agent has read the request, and when. When a fresh note already exists, restart SHALL make no request and restart as before. flume agent restart --no-handover SHALL make no request and restart without a note, with no warning. A request that the agent has not read SHALL be dropped as soon as it no longer holds: when flume agent done without --handover, flume agent stop or flume agent restart --no-handover takes over, when flume gives up waiting, and when a handover note is written. The automatic restart at the final context threshold SHALL follow the same rules. A restart SHALL NOT write a handover note, and writing one SHALL NOT restart the agent unless a restart is waiting for it.

#### Scenario: Restart without a note asks for one  {#s-5e21}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running and no unread note for alpha
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** the exit code is 0, the output says it asked for a handover note, and with --json asked is true
- **AND** alpha has one notification with the request, and its session is not told to end until the note exists
- **AND** once alpha writes its note and its turn ends, its session is told to end, and after the pane shows a shell the launch command

#### Scenario: Restart with an unread note asks for nothing  {#s-5e22}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running and an unread note for alpha
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** the exit code is 0 and asked is false with --json
- **AND** there is no request, alpha's session is told to end, and then only the launch command is typed

#### Scenario: Restart with no handover  {#s-5e23}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running and no unread note for alpha
- **WHEN** the user runs flume agent restart --no-handover --name alpha
- **THEN** the exit code is 0, standard error is empty, alpha's session is told to end, and then only the launch command is typed

#### Scenario: No note in time means no restart  {#s-5e24}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, agent alpha running and no unread note for alpha, and a wait limit of 200 milliseconds
- **WHEN** the user runs flume agent restart --name alpha and alpha writes no note
- **THEN** alpha's session is not told to end, and the daemon's standard error says that alpha wrote no note in time, and that it has not read the request or when it did

#### Scenario: A request that no longer holds  {#s-5c3e}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, asked for a handover note by flume agent restart and not having read that
- **WHEN** the user runs flume agent done, flume agent stop or flume agent restart --no-handover for it; or alpha writes its note; or the time for it passes; or the user runs flume agent done --handover
- **THEN** alpha has no unread notification, but for the last case, where it has one, that its session will be ended

#### Scenario: An agent that restarts itself  {#s-50c0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and in a turn
- **WHEN** alpha runs flume agent restart, then flume agent notifications read, writes its note and ends its turn
- **THEN** the second prints the request, and only then is its session told to end

#### Scenario: An agent that cannot be notified is not restarted  {#s-d4b5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and a running agent alpha whose workspace is not known, with no handover note
- **WHEN** the user runs flume agent restart --name alpha
- **THEN** alpha's session is not told to end, and the daemon's standard error says that flume cannot notify alpha and that --no-handover skips the note

#### Scenario: No request while flume cannot see the input line  {#s-36ad}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha that keeps its place, in a pane so small that flume cannot see its whole input line, with no handover note
- **WHEN** the user runs flume agent restart --name alpha, and in another case flume agent done --name alpha --handover, and then the whole input line can be seen
- **THEN** alpha has no request until then, and one after it
- **AND** when alpha has written a note meanwhile, it has none at all and its session is told to end

### Requirement: A restart that failed is shown  {#r-237c}

When a restart does not bring the agent back after the command has answered, whoever or whatever asked for it, and when flume's own restart at the context limit is refused, flume SHALL save the reason, as one line, in the field restart_failed of the agent's entry, and say it on the daemon's standard error. That holds when flume could not ask for the note or did not tell the session to end, when no note came in time, when the session did not end, and when the launch failed or did not start the agent. flume SHALL write nothing to the entry of an agent that has become another workspace's, and an agent that became done meanwhile, at whatever point of the restart, or that flume agent stop was accepted for meanwhile, is not a failure of the restart: nothing is written for it here. The reason SHALL NOT say that the agent is running when its session has ended. The field SHALL be removed when the agent runs again, however it was launched, when a new restart of it is accepted, and by flume agent stop and flume agent done. flume agent list shows it in the column NOTE.

*Intent*: i-2d82

#### Scenario: A failed restart shows in the list  {#s-b8bb}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha whose session has ended for a restart, when tmux does not take the launch command
- **WHEN** the user runs flume agent list, flume agent list --json and flume agent show alpha --json
- **THEN** the line of alpha ends with "restart failed: " and the reason, and restart_failed holds the reason in both JSON outputs

#### Scenario: It goes away when the agent runs  {#s-432d}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha whose restart has failed
- **WHEN** alpha is launched by hand, and in another case with flume agent start
- **THEN** flume agent list shows - in the column NOTE of alpha, and restart_failed is null in its JSON

#### Scenario: The automatic restart keeps to the same rule  {#s-5104}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with a role that was removed since
- **WHEN** alpha reaches the context limit at which flume restarts it, and the time until the restart passes
- **THEN** alpha's session is not told to end, alpha is still running, and flume agent list shows that the restart failed and why

#### Scenario: No note in time shows in the list  {#s-d301}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and asked for a handover note by flume agent restart
- **WHEN** the time to write it passes (shortened in the test)
- **THEN** flume agent list shows that the restart failed as alpha wrote no note in time

#### Scenario: A session that ended by itself is not said to run  {#s-e6a4}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha asked for a handover note by flume agent restart
- **WHEN** alpha's session ends without a note, not by a command of flume
- **THEN** flume agent list shows at once that the restart failed, and that alpha's session has ended

#### Scenario: Done or stop while flume waits for the note  {#s-974b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha asked for a handover note by flume agent restart
- **WHEN** the user runs flume agent done --name alpha, and in another case flume agent stop, its session ends, and the time to write the note passes (shortened in the test)
- **THEN** flume agent list shows - in the column NOTE of alpha, and restart_failed is null in its JSON

#### Scenario: Done after the launch command was typed  {#s-a095}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha whose session has ended for a restart, and whose launch command was typed but did not start it
- **WHEN** the user runs flume agent done --name alpha, and the time flume waits for the agent passes
- **THEN** flume agent list shows - in the column NOTE of alpha, and restart_failed is null in its JSON

#### Scenario: A new restart, a stop and done take the note away  {#s-03bf}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, with a failed restart on its entry
- **WHEN** the user runs flume agent restart --name alpha, and in other cases flume agent stop and flume agent done
- **THEN** the entry no longer holds restart_failed once the command has answered

#### Scenario: Nothing is written for an agent that has moved  {#s-080a}

*Verification*: **executable**

- **GIVEN** two workspaces with running daemons and management on, and agent alpha of the first, asked for a handover note by flume agent restart
- **WHEN** alpha is launched in the second workspace, and the time to write the note passes (shortened in the test)
- **THEN** alpha's entry holds no restart_failed

### Requirement: Ending is guarded  {#r-5e30}

To end an agent's session, also for a restart, flume SHALL tell the session itself to end and SHALL type nothing into its pane. How the pane looks, how large it is and the mode the human left the input line in (with Claude Code's vim mode: INSERT, NORMAL or VISUAL) SHALL play no part, but for the words below. flume SHALL tell only the process that runs the agent's session, and nothing when it cannot be sure which that is.

flume SHALL end an agent only between its turns. Whether the agent is in a turn SHALL be judged by the state that Claude Code itself records for the agent's session, not by what its screen shows: in a turn flume waits until it is over, for at most the ten minutes of the requirement "Start, stop and restart"; when the turn is over, also when a command still runs in the background, flume goes on to the input line; when the agent waits for an answer (a permission prompt or a dialog), and when flume cannot tell (no state, one it does not know, or one left over from before the agent was launched), flume SHALL NOT end it and SHALL NOT wait.

flume SHALL NOT end an agent while the human has typed text in its input line, on any line of it and in the part of it that a small pane shows, whether the agent keeps its place or is flexible. A hint or a suggestion that Claude Code shows there is not such text, also when the cursor stands on the suggestion, but the same words typed by the human are, and when flume cannot tell the two apart, it SHALL count them as typed. Lines that the input box says are hidden above or below, and any text behind the sign of shell mode, count as typed too.

When flume cannot see the whole input line (there is none, or a small pane cuts it off) and sees no text in what it shows, a flexible agent SHALL be ended. One that keeps its place SHALL NOT: flume holds back, without a time limit, and looks again until the whole line can be seen, and then goes on by itself by the rules above; it shows that it does so (the requirement "An agent that was not ended is shown"). It stops holding back when the agent has ended, which then counts as ended for the command that asked, and when a later command takes its place.

Each time flume does not end an agent, but for holding back, it SHALL say why in one line on the daemon's standard error; stop and restart have replied already. flume SHALL NOT type into a shell whose last line is not an empty prompt: such a pane is in use, and start and restart take another (the requirement "Start, stop and restart").

*Intent*: i-1764, i-1460

#### Scenario: A hint is not typed text  {#s-d28f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line showing only a hint of Claude Code's
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end

#### Scenario: A suggestion under the cursor is not typed text  {#s-01e0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line showing only a suggestion of Claude Code's, with the cursor on its first letter
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end

#### Scenario: Typed text holds flume back  {#s-5e31}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in one case one that keeps its place, in another a flexible one, between turns, its input line holding "half a sentence" that the human typed
- **WHEN** the user runs flume agent stop --name alpha, and in other cases flume agent done and flume agent restart --no-handover
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: One typed letter under the cursor  {#s-4f22}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line holding one letter that the human typed, with the cursor on it
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: Typed text that reads like a hint  {#s-fdf9}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line holding the words of one of Claude Code's hints, typed by the human
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: Typed text on the second line only  {#s-7831}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, the first line of its input line empty and text that the human typed on the second
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: A working agent is left to finish  {#s-2e1b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in the middle of a turn that its screen does not show
- **WHEN** the user runs flume agent stop --name alpha, and later the turn ends
- **THEN** its session is not told to end during the turn
- **AND** it is, once, after the turn has ended

#### Scenario: A turn that begins as flume looks at the input line  {#s-502a}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line empty
- **WHEN** the user runs flume agent stop --name alpha, and alpha begins a turn while flume looks at its input line
- **THEN** its session is not told to end until that turn is over

#### Scenario: An agent that waits for an answer  {#s-464f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, waiting for an answer to a permission prompt
- **WHEN** the user runs flume agent stop --name alpha, and then the prompt is answered and the turn ends
- **THEN** its session is not told to end, also not after the turn
- **AND** the daemon's standard error says that alpha is waiting for an answer

#### Scenario: A command still runs in the background  {#s-6954}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, its turn over and a command of it still running in the background
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end

#### Scenario: Flume cannot tell whether the agent is working  {#s-4688}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, its input line empty
- **WHEN** the user runs flume agent stop --name alpha while Claude Code has recorded no state for alpha, and again while the state is one that flume does not know
- **THEN** its session is not told to end
- **AND** the daemon's standard error says each time that flume cannot tell whether alpha is working

#### Scenario: A state left over from before the launch  {#s-6ff6}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, its input line empty, and the only state recorded for its session's process older than alpha's launch
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that flume cannot tell whether alpha is working

#### Scenario: Two commands wait for one agent  {#s-e7d5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in the middle of a turn
- **WHEN** the user runs flume agent stop --name alpha and then flume agent done --name alpha, and the turn ends
- **THEN** its session is told to end once, after the turn has ended, also when the agent is slow to end

#### Scenario: An input line left in NORMAL mode  {#s-b26f}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its empty input line left in NORMAL mode
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end, and no key is pressed in its pane

#### Scenario: Typed text in NORMAL or VISUAL mode  {#s-7b92}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line holding "half a sentence" that the human typed, left in NORMAL mode or in VISUAL mode
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end and the line is unchanged, its mode too
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: Nothing is typed  {#s-6fe5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, between turns, its input line empty
- **WHEN** the user ends it with flume agent stop, and in other cases with flume agent done and flume agent restart --no-handover
- **THEN** each time the session ends and its pane is back at its shell, and "/exit" never stood in the pane

#### Scenario: A small pane, an agent that keeps its place  {#s-9733}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running that keeps its place, between turns, its pane so small that flume cannot see its whole input line, and no text in the part that shows
- **WHEN** the user runs flume agent stop --name alpha, and in other cases flume agent done and flume agent restart --no-handover
- **THEN** alpha goes on running, and flume agent list shows "not ended yet: flume cannot see its whole input line; it tries again until it can", with the reason in end_held in the JSON of list and show
- **AND** once the pane is large again and the input line empty, the session is told to end, once, without a new command, and the column NOTE shows -

#### Scenario: A small pane, a flexible agent  {#s-e0e6}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, a flexible one, between turns, its pane so small that flume cannot see its whole input line, and no text in the part that shows
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is told to end at once

#### Scenario: Words in the part of the input line that shows  {#s-ba8c}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running, in one case one that keeps its place, in another a flexible one, between turns, in a small pane that shows a part of the words that the human typed; and in a further case in a large pane, the lines that show blank, and the input box saying that more lines are hidden below
- **WHEN** the user runs flume agent stop --name alpha
- **THEN** its session is not told to end
- **AND** the daemon's standard error says that alpha's input line has text in it

#### Scenario: Words in the input line once it can be seen  {#s-4272}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running that keeps its place, held back from ending as flume cannot see its whole input line
- **WHEN** the pane is large again and the input line holds words that the human typed
- **THEN** its session is not told to end, and flume agent list shows "not ended: its input line has text in it"

#### Scenario: The agent ends while it is held  {#s-dd38}

*Verification*: **executable**

- **GIVEN** a running daemon, management on and agent alpha running that keeps its place, held back from ending as flume cannot see its whole input line, in one case by flume agent stop, in another by flume agent done
- **WHEN** the human ends alpha's session
- **THEN** flume agent list shows - in the column NOTE, and alpha is marked done only with flume agent done

#### Scenario: A process ID that was given away  {#s-56d0}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha, whose entry names as its launcher a process ID that now belongs to another process, which has a child process
- **WHEN** the user runs flume agent stop, done and restart --no-handover for alpha
- **THEN** neither that process nor its child is told to end

#### Scenario: Text at the prompt of the agent's own pane  {#s-9bd3}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha not running, its saved pane at a shell with a half-typed command, in a window with room
- **WHEN** the user runs flume agent start --name alpha
- **THEN** alpha goes to another pane of that window, and nothing is typed in the first

### Requirement: Context reporting  {#r-c0c1}

When the user runs "flume statusline" with a Claude Code status line JSON on standard input, flume SHALL print one line made of the status line parts that have data (Status line content requirement), and exit with code 0; and when the agent's name is known (AGENT_NAME, else the tmux pane's @flume_agent), a daemon is running and the context in use is known, flume SHALL send it to the daemon, which records it in the agent's entry when the agent belongs to the daemon's own workspace (the requirement "A workspace's daemon acts only on its own agents") and otherwise records nothing. The context in use is the sum of input_tokens, cache_creation_input_tokens and cache_read_input_tokens of context_window.current_usage in the JSON; when the JSON has none, it is that sum for the last assistant message with usage in the session transcript the JSON names in transcript_path. With no daemon, no name, unreadable input or no context found, flume SHALL still print a line and exit with code 0, and SHALL not start a daemon.

#### Scenario: Statusline reports the context  {#s-c0c2}
*Verification*: **executable**
- **GIVEN** a running daemon and an entry for alpha, launched in its workspace
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose context_window.current_usage has input_tokens 1000, cache_creation_input_tokens 2000 and cache_read_input_tokens 3000 and whose context_window.context_window_size is 1000000
- **THEN** standard output is one line holding alpha and "1% 6k", the exit code is 0, and flume agent show alpha --json holds context_tokens 6000

#### Scenario: Statusline falls back to the transcript  {#s-c0c3}
*Verification*: **executable**
- **GIVEN** a running daemon, an entry for alpha, launched in its workspace, and a transcript file whose last assistant message has usage input_tokens 10, cache_creation_input_tokens 20 and cache_read_input_tokens 30
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input that has transcript_path naming the file and no context_window
- **THEN** flume agent show alpha --json holds context_tokens 60

#### Scenario: Statusline never fails  {#s-c0c4}
*Verification*: **executable**
- **GIVEN** no daemon running
- **WHEN** flume statusline is run as agent alpha with the text not json on standard input
- **THEN** standard output is one line, the exit code is 0, and no daemon was started

#### Scenario: Context in list  {#s-c0c5}
*Verification*: **executable**
- **GIVEN** entries for alpha and beta, both launched in the daemon's workspace, alpha with a reported context of 123456 tokens and beta with none
- **WHEN** the user runs flume agent list and flume agent list --json
- **THEN** the columns CONTEXT and NOTE end the header, CONTEXT shows 123k for alpha and - for beta, and the JSON holds context_tokens 123456 for alpha and null for beta

### Requirement: Status line content  {#r-b3a5}

When the user runs "flume statusline", flume SHALL print the parts that have data, in this order, joined by a space, the middle dot character (U+00B7) and a space (in this spec, | stands for U+00B7 in the expected lines): the agent's name; the model's display name; the context in use as a percentage of the context window rounded to a whole number, then the context in use in thousands of tokens rounded to a whole thousand with a k after it (for example "46% 183k"); the five-hour usage percentage as "5h" and a whole number (for example "5h 9%"); the seven-day usage percentage as "7d" and a whole number (for example "7d 10%"); the folder; the branch; and the session cost in US dollars with two decimals (for example "$24.07"). A part whose data is missing SHALL be left out together with its separator, and the context percentage alone SHALL be left out when the context window size is unknown. A value of the wrong type SHALL count as missing, and a value of zero SHALL show as data. Every control character in a text part, newlines included, SHALL be replaced by a space, so that the line is always one line. When every part is missing, the line SHALL be the word flume.

#### Scenario: Full status line  {#s-24b1}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose model.display_name is "Opus 5.5", whose context_window has context_window_size 400000 and current_usage input_tokens 183000, whose rate_limits five_hour used_percentage is 9.4 and seven_day used_percentage is 10, whose workspace.current_dir is the kiln folder and whose cost.total_cost_usd is 24.068
- **THEN** standard output is exactly the line "alpha | Opus 5.5 | 46% 183k | 5h 9% | 7d 10% | kiln | main | $24.07" with | standing for the middle dot U+00B7 as the separator, and the exit code is 0

#### Scenario: Missing parts leave out their separators  {#s-f9bf}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run with no agent name, with a JSON on standard input that has context_window current_usage input_tokens 183000 and context_window_size 400000, no model, no rate_limits and no cost, and workspace.current_dir set to the kiln folder
- **THEN** standard output is exactly the line "46% 183k | kiln | main"

#### Scenario: Unknown window size  {#s-5c59}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose context_window has current_usage input_tokens 183000 and no context_window_size, and workspace.current_dir set to the kiln folder
- **THEN** standard output is exactly the line "alpha | 183k | kiln | main"

#### Scenario: Empty and invalid JSON  {#s-e87c}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run as agent alpha in the folder kiln with empty standard input; then as agent alpha in the folder kiln with the text not json on standard input; then with no agent name in the folder "/" with empty standard input
- **THEN** the first two runs each print exactly the line "alpha | kiln | main", the third prints exactly the line "flume", and the exit code is 0 for every run

#### Scenario: Zero is data and wrong types are missing  {#s-4a7b}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose rate_limits five_hour used_percentage is 0, whose cost.total_cost_usd is 0, whose model.display_name is 7 and whose context_window_size is "big", and workspace.current_dir set to the kiln folder
- **THEN** standard output is exactly the line "alpha | 5h 0% | kiln | main | $0.00" with no context part and no model part, and the exit code is 0

#### Scenario: Control characters become spaces  {#s-b6f7}
*Verification*: **executable**
- **GIVEN** a folder named kiln that is a git repository on branch main
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose model.display_name is "Opus\n5.5", and workspace.current_dir set to the kiln folder
- **THEN** standard output is exactly one line, "alpha | Opus 5.5 | kiln | main"

### Requirement: Status line folder and branch  {#r-0131}

In the expected lines below, | stands for the middle dot U+00B7. When the user runs "flume statusline", flume SHALL take the folder part as the name of the git repository the current folder belongs to, or else the name of the current folder itself, where the current folder is workspace.current_dir from the JSON, else cwd from the JSON, else the folder the command is run in. In a git worktree the name SHALL be the name of the repository the worktree belongs to, not of the worktree's own folder. The branch part SHALL be the name of the branch checked out in the current folder's repository, and SHALL be left out when HEAD is detached or the folder is not a repository. A new repository with no commits still has a branch. A git query that takes longer than about half a second SHALL be stopped and counts as having no answer, so the line never waits on git, and git being missing or failing SHALL have the same effect.

#### Scenario: Worktree shows the repository's name  {#s-7657}
*Verification*: **executable**
- **GIVEN** a git repository named kiln with a commit, and a worktree of it in a folder named kiln-feature on branch feature
- **WHEN** flume statusline is run with a JSON on standard input whose workspace.current_dir is the worktree folder and no agent name
- **THEN** standard output is exactly the line "kiln | feature"

#### Scenario: Folder that is not a repository  {#s-a6bf}
*Verification*: **executable**
- **GIVEN** a folder named notes that is not in any git repository
- **WHEN** flume statusline is run with a JSON on standard input whose workspace.current_dir is the notes folder and no agent name
- **THEN** standard output is exactly the line "notes"

#### Scenario: Detached HEAD leaves out the branch  {#s-e909}
*Verification*: **executable**
- **GIVEN** a git repository named kiln with a commit whose HEAD is detached
- **WHEN** flume statusline is run with a JSON on standard input whose workspace.current_dir is the kiln folder and no agent name
- **THEN** standard output is exactly the line "kiln"

#### Scenario: A hanging git is stopped  {#s-b51a}
*Verification*: **executable**
- **GIVEN** a folder named kiln and a git program on the search path that never ends
- **WHEN** flume statusline is run as agent alpha with a JSON on standard input whose workspace.current_dir is the kiln folder
- **THEN** standard output is exactly the line "alpha | kiln", the exit code is 0, and the command finishes within a few seconds

### Requirement: Context notices  {#r-c0c6}

When the reported context of an agent of the daemon's own workspace (the requirement "A workspace's daemon acts only on its own agents") first reaches the notice threshold (200000 tokens unless the workspace's .flume/config.yaml sets context_notice_tokens), the daemon SHALL give the agent a notification (the requirement "Notifications are kept until they are read") of the kind context that it may be time to write a handover note (naming the command flume agent handover write) and restart; and when it first reaches the final threshold (250000 unless context_final_tokens), the daemon SHALL give it one of the kind handover that tells it to write a handover note now. Nothing of this is typed. With "agents: managed" in the workspace's config, the final notice SHALL say the agent will be restarted in the configured number of minutes (5 unless context_restart_minutes), and that many minutes after it the daemon SHALL restart the agent, if it still runs, as flume agent restart does (asking for a note first when it has none unread); when it does not run any more, or flume cannot tell, the daemon SHALL start nothing and report no failure; without it, the final notice SHALL ask the agent to write the note and ask the human to restart it, and nothing is restarted. Each notice is given once per Claude session; a report with a different session, or below the notice threshold, starts the counting again, cancels a restart not yet due and one under way whose session was not told to end yet, with its unread request for a note, and drops these notices if they are unread. A restart that somebody asked for, also one that took the place of an automatic one, goes on.

#### Scenario: Notice at the first threshold  {#s-c0c7}
*Verification*: **executable**
- **GIVEN** a running daemon, an entry for alpha, launched in its workspace, and a config with context_notice_tokens 1000 and context_final_tokens 2000
- **WHEN** alpha's context is reported as 1500 tokens and as 1600, and then flume task list, flume agent notifications read and flume task list are run as alpha
- **THEN** the first says on standard error that one notification waits, the second prints "may be time to write a handover note (flume agent handover write)", and the third says nothing of it

#### Scenario: Final notice with management off  {#s-c0c8}
*Verification*: **executable**
- **GIVEN** a running daemon with management off, an entry for alpha, launched in its workspace, and a config with context_notice_tokens 1000 and context_final_tokens 2000
- **WHEN** alpha's context is reported as 2500 tokens and then flume agent notifications read is run as alpha
- **THEN** standard output holds "Write a handover note now" and "ask the human to restart you", and no restart is attempted

#### Scenario: Final notice with management on  {#s-c0c9}
*Verification*: **executable**
- **GIVEN** a running daemon with "agents: managed", an entry for alpha, launched in its workspace, and a config with context_final_tokens 2000 and context_restart_minutes 5
- **WHEN** alpha's context is reported as 2500 tokens and then flume agent notifications read is run as alpha
- **THEN** standard output holds "Write a handover note now" and "restarted in 5 minutes"

#### Scenario: Default thresholds  {#s-c0d0}
*Verification*: **executable**
- **GIVEN** a running daemon, an entry for alpha, launched in its workspace, and no thresholds in the config
- **WHEN** alpha's context is reported as 199000 tokens, then as 200000, and flume agent notifications list is run after each
- **THEN** only the second shows the notice about a handover note

#### Scenario: Words in the input line of a tiny pane  {#s-15c4}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running with an open wait, its pane of 26 columns by 6 rows and its input line holding words of the human
- **WHEN** alpha's context passes the notice threshold
- **THEN** the wait ends, flume agent notifications read prints the notice, no key was pressed in the pane, and the words are still there

#### Scenario: A notice that no longer holds  {#s-4d3c}

*Verification*: **executable**

- **GIVEN** a running daemon and agent alpha with an unread notice, of the first threshold or of the final one
- **WHEN** its context is reported below the notice threshold, or for another session, or alpha is launched again
- **THEN** it has no unread notification, and a handover note asked for by flume agent restart is still asked for after the first two

#### Scenario: The agent has ended when its restart comes due  {#s-e377}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, past the final threshold and with an unread handover note
- **WHEN** alpha's session ends before the minutes until the restart have passed, and then they pass
- **THEN** alpha is not started, flume agent list shows - in the column NOTE, and its note is still unread

#### Scenario: The count starts again during an automatic restart  {#s-2042}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, past the final threshold, its automatic restart under way and waiting, in one case for a small pane to show the whole input line, in another for the handover note
- **WHEN** alpha's context is reported for another session, and then the input line can be seen and the note is there
- **THEN** alpha goes on running, flume agent list shows - in the column NOTE, and alpha has no unread request for a note

#### Scenario: The count starts again when the session was told to end  {#s-327b}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running, past the final threshold, its automatic restart under way, its session told to end and still ending
- **WHEN** alpha's context is reported for another session, and then the session ends
- **THEN** alpha is launched again

#### Scenario: The count starts again during a restart that somebody asked for  {#s-f129}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running and past the final threshold, being restarted by flume agent restart and waiting for the handover note, in one case in the place of an automatic restart
- **WHEN** alpha's context is reported for another session, and alpha then writes its note
- **THEN** its session is told to end

### Requirement: Context from the session transcript  {#r-da60}

When an agent runs a flume command with CLAUDE_CODE_SESSION_ID in its environment, flume SHALL send that value to the daemon in the header X-Flume-Session, and the daemon SHALL save it in the agent's entry, only when the entry exists and the value holds nothing but letters, digits, hyphens and underscores. While the daemon runs, at least every 30 seconds, for each agent of its own workspace (the requirement "A workspace's daemon acts only on its own agents") that is running and has a saved session, the daemon SHALL look for the file named SESSION.jsonl in a folder of projects under $CLAUDE_CONFIG_DIR (else under .claude in the home folder), and SHALL take as the agent's context in use the sum of input_tokens, cache_creation_input_tokens and cache_read_input_tokens of the usage in the last assistant message in it that has usage and is not a subagent message (isSidechain true), reading only the end of the file. The figure then acts as one reported by flume statusline (the Context notices requirement), with the file's last modification time as the time it was reported. A figure for the same session is ignored when the entry's context time is not older than that time, so the newer of a statusline report and the transcript wins, and a figure read again unchanged repeats no notice and does not restart a restart timer. With no saved session, no such file, an unreadable file or no usage found, the context SHALL stay as it was (unknown when none was reported) and nothing SHALL fail.

#### Scenario: Context read from the transcript  {#s-5675}
*Verification*: **executable**
- **GIVEN** a running daemon, a config with context_notice_tokens 1000 and context_final_tokens 2000, a running agent alpha launched in the workspace, and a transcript SESSION.jsonl in a projects folder of the Claude config folder whose last assistant message has usage input_tokens 100, cache_creation_input_tokens 200 and cache_read_input_tokens 1300
- **WHEN** alpha runs flume task list with CLAUDE_CODE_SESSION_ID set to that session, and the daemon then reads the transcripts
- **THEN** flume agent show alpha --json holds context_tokens 1600, and flume agent notifications list run as alpha shows one that holds "may be time to write a handover note"

#### Scenario: Newer figure wins, unchanged figure repeats nothing  {#s-1fd7}
*Verification*: **executable**
- **GIVEN** the setup of the previous scenario, with the transcript read once
- **WHEN** flume statusline reports 5000 tokens for the same session after the transcript's last change, the daemon reads the transcripts again, and the transcript is then changed to a larger figure and read again
- **THEN** after the second read context_tokens is still 5000, after the third it is the transcript's new figure, and no notice is given twice

#### Scenario: Unsafe, missing or unreadable  {#s-891e}
*Verification*: **executable**
- **GIVEN** a running daemon and a running agent alpha launched in its workspace
- **WHEN** a request with X-Flume-Agent alpha and X-Flume-Session ../x is made, then one for an agent with no entry, and the daemon reads the transcripts with a saved session that has no file, and with a file that is not a transcript
- **THEN** alpha's entry holds no session, no entry is created, alpha's context stays unknown, and nothing fails

## Notifications

Task 4e5c. A notification is flume telling an agent something about its work. It is not a message between agents. "Notification" below always means this.

### Requirement: Notifications are kept until they are read  {#r-d95a}

The daemon SHALL keep the notifications of each agent of its own workspace in the file .flume/notifications/NAME.yaml of the workspace folder, outside git, as a YAML list, oldest first. Each has id (a whole number, larger than that of every earlier one of this agent, also of one that is gone, and also after a restart of the daemon), at (ISO 8601 UTC), kind, task (only when it is about one), by (an agent's name, human or flume), text, read (empty until the agent has read it, then the ISO 8601 UTC time), only when it is about one session, launch (the agent's last_launch at that time), and, only when flume took it back before it was read, dropped (the ISO 8601 UTC time). A reader SHALL never see half a file. Restarting the daemon SHALL lose none. An unread one whose launch is not the agent's last_launch any more, and one that was taken back, SHALL count as not there. Those, and one that was read more than 7 days ago, SHALL be gone after the file is next written, but for the one with the largest id, which stays until a newer one comes. Removing or pruning the agent SHALL delete its file. A file that is missing or cannot be read SHALL count as empty for whoever looks. The daemon SHALL NOT write over one that is there and cannot be read, or is not a YAML list. When a notification cannot be written, for that or another reason, the daemon SHALL say so on its standard error, and what caused it SHALL go on as if it had been. The human, an agent with no entry, one of another workspace, and the agent that caused what it is about get none.

*Intent*: i-801f, i-ee3f, i-6163

#### Scenario: The daemon restarts  {#s-0e22}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification
- **WHEN** the daemon is stopped and another is started, and the agent runs flume agent notifications read
- **THEN** it prints the notification

#### Scenario: One about a session that is over  {#s-91c9}

*Verification*: **executable**

- **GIVEN** an agent with two unread notifications, one of them about its session
- **WHEN** the agent is launched again
- **THEN** flume agent notifications list shows the other one only

#### Scenario: Old ones that were read  {#s-2468}

*Verification*: **executable**

- **GIVEN** an agent with one notification that it read 8 days ago, one that it read 6 days ago, and one of 8 days ago that is unread
- **WHEN** it gets another
- **THEN** the first is gone and the other two are still there, and the new one's id is larger than all of them

#### Scenario: A file that cannot be written  {#s-c6a4}

*Verification*: **executable**

- **GIVEN** a workspace in which the folder for notifications cannot be made
- **WHEN** the human assigns a task to an agent
- **THEN** the task is assigned and the command exits with code 0, and the daemon says on its standard error that the agent was not notified

#### Scenario: An id is given only once  {#s-58a3}

*Verification*: **executable**

- **GIVEN** an agent that has got the text of a notice about its context and not yet marked it read
- **WHEN** the notice is taken back, the daemon is stopped and another is started, someone comments on a task of the agent, and the agent then marks the notice read
- **THEN** the comment's notification has a larger id and is still unread, and flume agent notifications list shows it and not the notice

#### Scenario: A file that cannot be read for a moment  {#s-eb91}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification, whose file then cannot be read, or is no list
- **WHEN** the human assigns a task to the agent
- **THEN** the task is assigned, the daemon says on its standard error that the agent was not notified and names the file, and the file is as it was

#### Scenario: Remove and prune delete them  {#s-733d}

*Verification*: **executable**

- **GIVEN** two agents that do not run, each with a notification that was read
- **WHEN** one is removed with flume agent remove, and then flume agent prune is run
- **THEN** neither has a file of notifications any more

### Requirement: An agent reads its notifications with a command  {#r-c67a}

When an agent runs "flume agent notifications read", flume SHALL print its unread notifications, oldest first, each with the local time it came and its text, and only when they are printed mark exactly those read, with the time; then exit with code 0. With none unread it SHALL say so. With --json it SHALL print one JSON object with notifications (a list with the fields of the file) and start_wait (whether the agent should start its wait, see "A waiting command wakes an idle agent"). It is only for an agent about itself: run by the human or by a session with no agent name, it SHALL print a line on standard error and exit with code 1, as it does when no daemon answers.

*Intent*: i-ee3f, i-fe74

#### Scenario: Read by getting the text  {#s-d948}

*Verification*: **executable**

- **GIVEN** an agent with one unread notification
- **WHEN** it runs flume agent notifications read twice
- **THEN** the first prints the text, and from then on flume agent notifications list shows it as read, with the time; the second says that no notification waits

#### Scenario: A read that breaks off  {#s-b8c9}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification
- **WHEN** flume agent notifications read cannot print it, as its standard output is closed
- **THEN** the notification is still unread

#### Scenario: Only an agent reads  {#s-f64e}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification
- **WHEN** the human runs flume agent notifications read
- **THEN** the exit code is 1, standard error says that only an agent can read its notifications, and the notification is still unread

### Requirement: Anyone can see an agent's notifications  {#r-d540}

When the user runs "flume agent notifications list [--name NAME] [--unread]", flume SHALL print the agent's notifications, oldest first, one line each: the agent, when it came (local time), the task or -, "unread" or "read" with the local time, and the text; and mark none. Without --name it shows the caller's own, and for the human those of every agent of this workspace. With --unread only the unread ones are shown. With --json it SHALL print a JSON array with the fields of the file and agent, times in UTC. An agent with no entry gives a line on standard error and exit code 1.

*Intent*: i-a34d, i-fe74

#### Scenario: Looking is not reading  {#s-a15f}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification
- **WHEN** the human runs flume agent notifications list, and another agent runs it with --name
- **THEN** both see the text and "unread", and the notification stays unread

#### Scenario: Who has read what  {#s-2b2c}

*Verification*: **executable**

- **GIVEN** an agent with one notification that it has read and one that it has not, and a second agent with one
- **WHEN** the human runs flume agent notifications list, with --name of the first, with --unread and with --json
- **THEN** each shows its task, when it came, and "unread" or when it was read; without --name those of both agents are shown, with --unread only the unread ones, and the JSON holds the same

### Requirement: The human sees what stays unread  {#r-100e}

A notification of an agent of this workspace that is unread for longer than notification_overdue_minutes of .flume/config.yaml (15 when that is missing or not a number of 0 or more) is overdue, also when the agent does not run. Flume SHALL show that to the human in three places, without being asked about that agent:

- after each of the human's commands, other than flume serve and flume statusline: one line on standard error with the agents and how many each has, and the command that lists them; never after the command of an agent;
- in the column NOTE of flume agent list: how many of the agent's are unread, and since when the oldest is;
- in the pane of flume serve: one line for each notification when it becomes overdue, with the agent, when it came, and its text. After a start of the daemon there is one line for all that are overdue already.

flume agent list --json and flume agent show --json SHALL have unread_notifications, the number of the agent's unread ones, and oldest_unread, when the oldest of them came (null without one), whether overdue or not.

*Intent*: i-a34d

#### Scenario: One that stays unread  {#s-1227}

*Verification*: **executable**

- **GIVEN** an agent that runs and one that does not, each with a notification that came 16 minutes ago, and a third with one that came 14 minutes ago
- **WHEN** the human runs flume task list and flume agent list, also with --json, and the first agent runs flume task list
- **THEN** after both commands of the human one line on standard error names the first two and not the third; the list has in NOTE of the first two that one is unread, and since when, and - for the third; the JSON has one unread for all three; and the agent's command has no such line

#### Scenario: The time can be set  {#s-c879}

*Verification*: **executable**

- **GIVEN** an agent with a notification that came 16 minutes ago
- **WHEN** notification_overdue_minutes is 20, then 5, and then "soon"
- **THEN** the line after the human's command is missing with the first, and there with the other two

#### Scenario: In the pane of flume serve  {#s-15bd}

*Verification*: **executable**

- **GIVEN** a daemon and two agents with an unread notification each, one that came 20 minutes ago and one that came just now
- **WHEN** the daemon looks at once and then until 16 minutes have passed, and is then stopped and started and looks twice
- **THEN** it prints one line for the first, later one for the second with its text, and after the start one line for both, each once

### Requirement: An agent is told what happens to its tasks  {#r-992e}

After a change to a task is made, the daemon SHALL notify, each at most once for one request and with the first of these that fits: the new assignee, when the assignee changed (kind assigned; asked, when the task is lent to it; answered, when a loan to the human ended by a return, whoever recorded it; returned, when any other loan did); then whoever owned or held the task before the change, or does after it, when a comment was added (kind comment), also one of a step that was completed or sent back, of closing, or of a change of the workflow; then whoever owns or holds an open task of which the last open blocker was resolved or taken out of blocked_by (kind unblocked). The text SHALL name the task by ID and title, say what happened and who did it, and end with the command that shows more; it SHALL NOT hold the words of a comment or a question. That of answered SHALL be "human answered", or "NAME recorded the human's answer" when an agent did, and then, when approval was asked (workflow spec, r-da49), which answer it was: ": approved", ": approved with comments" or ": not approved, comments only". That of a comment SHALL say so when the task is no longer the agent's, or when another has it in hand now. That of unblocked SHALL name both tasks.

*Intent*: i-801f, i-dbb9, i-fce7

#### Scenario: A task that comes back reaches its owner  {#s-158c}

*Verification*: **executable**

- **GIVEN** an agent alpha that owns a task
- **WHEN** it lends the task to the human with a question and the human returns it with an answer; it lends the task to the agent beta, which returns it; and another task is assigned to it by the human
- **THEN** alpha has a notification for each of the three, each naming the task and who did it; the first is of the kind answered, the second of returned and the third of assigned; none holds the words of the question or the answer

#### Scenario: Returned with the human's words  {#s-85ee}

*Verification*: **executable**

- **GIVEN** two tasks owned by alpha and lent to the human
- **WHEN** beta returns the first with --consent, and alpha itself the second
- **THEN** alpha has one notification, of the kind answered, about the first

#### Scenario: The agent is told  {#s-cbe1}

*Verification*: **executable**

- **GIVEN** an agent alpha that owns tasks lent to the human, four for decision and one for input
- **WHEN** the human returns one with each of the three answers and the one for input without, and the agent beta one for them with approved
- **THEN** alpha has one notification of the kind answered for each; they say "human answered: approved", "human answered: approved with comments", "human answered: not approved, comments only", "human answered" and "beta recorded the human's answer: approved"; and none holds the human's words

#### Scenario: A comment by someone else  {#s-2656}

*Verification*: **executable**

- **GIVEN** a task owned by alpha and lent to beta
- **WHEN** the human comments on it, and then alpha does
- **THEN** alpha has one notification, naming the task and the human, and beta has two

#### Scenario: A step that is ended  {#s-11ee}

*Verification*: **executable**

- **GIVEN** a task with steps that alpha holds at its second step
- **WHEN** beta sends it back to the first with a comment
- **THEN** alpha has one notification of the kind comment, which says that the task was sent back and is no longer alpha's, and beta has none

#### Scenario: No longer blocked  {#s-d006}

*Verification*: **executable**

- **GIVEN** a task of alpha blocked by two others, and one blocked by a third
- **WHEN** the two are closed one after the other, and the third is taken out of blocked_by
- **THEN** the first closing notifies nobody, and the second and the change each give alpha one of the kind unblocked, naming both tasks

#### Scenario: One request, one notification  {#s-13e0}

*Verification*: **executable**

- **GIVEN** a task owned by alpha
- **WHEN** beta, which holds it, returns it with a comment
- **THEN** alpha has one notification

#### Scenario: Nobody to tell  {#s-ed7c}

*Verification*: **executable**

- **GIVEN** a daemon
- **WHEN** tasks are assigned to the human, to a session with no agent name, and to an agent by itself, and commented on
- **THEN** the workspace has no file of notifications

### Requirement: Whoever started an agent hears when it did not start or has ended  {#r-08f6}

When an agent runs flume agent start, or flume agent restart for one that does not run, the daemon SHALL save its name and the time on the entry of the agent started, as started_by and started_at, before the launch is typed. Such a start by the human SHALL remove both; flume's own restart SHALL leave them, and a start that fails at once SHALL leave them as they were. At least every 30 seconds the daemon SHALL look at the agents of its workspace that have a started_by, and notify that one:

- when no launch has followed the start and the agent is not done (kind not-started);
- when the agent's session is over while it owns or holds an open task with a step, and the task's history has no end of a step by the agent, complete or sent back, since its last launch (kind ended).

The text SHALL name the agent and the task, if there is one, and end with the command that shows more. Nothing SHALL be told while the start or launch is less than a minute old, or while flume is starting, restarting or ending the agent. For each start and each launch this is decided once, also when the daemon is stopped and started in between. No end is told when started_by has ended the agent itself with flume agent done or flume agent stop.

When a restart has failed (the requirement "A restart that failed is shown"), the daemon SHALL notify started_by and the agent that asked for the restart, each once, with the reason (kind not-started); the end of that session is then not told again. An agent that asked for its own restart is notified only while it still runs.

*Intent*: i-801f, i-2d82

#### Scenario: A worker that stopped  {#s-5f9c}

*Verification*: **executable**

- **GIVEN** agents that the agent lead has started, each with a task at a step
- **WHEN** the session of each is over: one has ended no step, one has completed its step, one has sent it back, and one had ended a step only before its last launch
- **THEN** lead has one notification of the kind ended for the first and one for the last, each naming the agent and the task, and none for the others

#### Scenario: A worker that did not start  {#s-6864}

*Verification*: **executable**

- **GIVEN** an agent with a task that lead has started, and that was not launched since
- **WHEN** less than a minute has passed, and then more
- **THEN** lead has no notification at first, and then one of the kind not-started that names the agent and the task; an agent that is done brings none

#### Scenario: Told once  {#s-e85f}

*Verification*: **executable**

- **GIVEN** an agent started by lead that has ended with its step unfinished, of which lead was told
- **WHEN** the daemon is stopped and started, and looks again; and later the agent is launched again and ends again
- **THEN** lead has one notification after the first, and two after the second

#### Scenario: Ended by the one who started it  {#s-05ae}

*Verification*: **executable**

- **GIVEN** management on and running agents that lead has started, each with a task at a step
- **WHEN** lead ends one with flume agent stop and one with flume agent done, marks one done that has ended by itself, and the human ends one with flume agent stop
- **THEN** lead is notified only of the one that the human has ended

#### Scenario: Who has started it  {#s-f7c8}

*Verification*: **executable**

- **GIVEN** management on and an agent that does not run
- **WHEN** lead starts it, in one case with tmux refusing the launch; flume restarts it by itself while it runs; and then, when it has ended, the human starts it
- **THEN** its entry has lead as started_by after the first, with a time before the launch is typed; none when the launch was refused; still lead after flume's own restart; and none after the start by the human

#### Scenario: A restart that failed is told  {#s-9ed5}

*Verification*: **executable**

- **GIVEN** management on and a running agent that lead has started, with a task at a step
- **WHEN** another agent restarts it, or lead itself does, or flume does at the context limit, and its session ends but tmux does not take the launch
- **THEN** lead and the other agent have one notification each of the kind not-started with the reason, and none about the end of the session, also when the daemon looks again

### Requirement: Whoever started an agent hears when it stopped with its step unfinished  {#r-8045}

With the same look, the daemon SHALL notify started_by (kind idle) when the session of the agent goes on but its turn has been over for 10 minutes, or for 30 while a command of it still runs in the background, and the agent is the assignee of an open task with a step that it has not ended since its last launch. The time SHALL count from the end of the turn or from the last entry in the task's history, whichever is later. The text SHALL name the agent and the task and say since when the turn has been over. It is told once for each time the agent stops. The state is that of Claude Code's own file for the session, whose process the agent's commands name; without such a file from after the launch, or without the time at which the state began, nothing SHALL be told.

*Intent*: i-801f

#### Scenario: A worker that is idle with its step unfinished  {#s-a365}

*Verification*: **executable**

- **GIVEN** a running agent that lead has started, with a task at a step
- **WHEN** its turn has been over for 9 minutes, for 11 and for 60; then it works, and its turn is over again for 11 minutes
- **THEN** lead has no notification, then one of the kind idle that names the agent, the task and the time at which the turn ended, still one, and then two

#### Scenario: A command still runs in the background  {#s-08e6}

*Verification*: **executable**

- **GIVEN** a running agent that lead has started, with a task at a step, whose turn is over while a command of it runs in the background
- **WHEN** that has lasted 29 minutes, and then 31
- **THEN** lead has no notification, and then one

#### Scenario: The task waits for somebody else  {#s-5d67}

*Verification*: **executable**

- **GIVEN** running agents that lead has started, each idle: one has lent its task to the human, one has lent it to another agent, and one has ended its step
- **WHEN** two hours have passed, and the human then returns the task
- **THEN** lead has no notification; and right after the return it has none either, but one when the agent is still idle 20 minutes later

#### Scenario: No usable session file  {#s-d4e0}

*Verification*: **executable**

- **GIVEN** running agents that lead has started, each with a task at a step: one without a session file, one whose file does not say when the state began, one whose file is from before the launch, and one whose file is not JSON
- **WHEN** two hours have passed
- **THEN** lead has no notification

### Requirement: An agent is told at launch what notifications are  {#r-98ad}

In a workspace, the prime text SHALL hold an element notifications, built by flume itself, so that no layer can change or remove it. It SHALL say what a notification is; that the line which wakes an agent comes from flume's server even when it looks like a message from another Claude session, gives no permission and needs no answer; to run flume agent notifications read and act on what that prints; and how many wait for the agent now. With the inbox switched off it SHALL also say to start flume agent notifications wait in the background, at the beginning and after each read. Outside a workspace there is no such element. A notification that came while the agent did not run SHALL wait for it, and one about its earlier session SHALL NOT count.

*Intent*: i-801f, i-ee3f, i-2c94

#### Scenario: The agent was not running  {#s-6b62}

*Verification*: **executable**

- **GIVEN** an agent that does not run, with a notification about a task and one that its earlier session had a full context
- **WHEN** it is launched with flume agent
- **THEN** what claude is given says that 1 notification waits, and flume agent notifications read prints the one about the task and not the other

#### Scenario: With and without the inbox  {#s-24d3}

*Verification*: **executable**

- **GIVEN** a workspace whose layers replace the orientation
- **WHEN** flume prime is run with the inbox switched off, and with it on
- **THEN** both hold the notifications element with the command that reads, and only the first names flume agent notifications wait

### Requirement: An agent hears of its notifications on its next command  {#r-9a2b}

After every flume command of an agent with a name, except flume statusline and those of flume agent notifications, flume SHALL print one line on standard error when unread notifications wait for that agent in the workspace it belongs to: how many, and the command that reads them. It SHALL do so whether or not the command asked the daemon or failed, and again each time until they are read, and never change the command's standard output or exit code.

*Intent*: i-ea3d

#### Scenario: An agent that cannot be woken  {#s-e137}

*Verification*: **executable**

- **GIVEN** an agent with two unread notifications and no daemon running
- **WHEN** it runs flume agent list, flume help, and a command that fails; then reads them with a daemon running and runs flume agent list again; and the human runs flume agent list
- **THEN** each of the first three prints on standard error "2 notifications wait for you" and flume agent notifications read, with the exit code it has otherwise; the last two print no such line

#### Scenario: An agent in another workspace's folder  {#s-c318}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification in its own workspace
- **WHEN** it runs flume agent list in the folder of another workspace
- **THEN** standard error says that one notification waits

### Requirement: An idle agent is woken only when there is news  {#r-f3fb}

When an agent gets a notification and no wake is due for it, the daemon SHALL wake it 3 seconds later, through its open wait (the requirement "A waiting command wakes an idle agent") or else its inbox ("Claude Code's inbox wakes an agent when switched on"), unless it has read all of them by then. What wakes it SHALL be one line of the form "flume: a notification waits for NAME (HH:MM:SS). Read it: flume agent notifications read", with the time of the wake, and hold nothing else of the notification. Waking SHALL NOT mark anything read. After a wake none SHALL follow until the agent has read, but for a notification that comes more than 10 minutes after it. A wake SHALL no longer count once all that were unread when it was made have been taken back: what is unread then, or comes later, wakes the agent as if there had been none. When neither way is there, the wake stays due until a wait opens or an inbox becomes known, and is then made 3 seconds later if something is still unread. After a start of the daemon it SHALL wake each agent that has unread notifications once. It SHALL wake no agent for any other reason, and needs no agent management for any of this.

*Intent*: i-2c94, i-ea3d, i-6163

#### Scenario: Waking is not reading  {#s-1814}

*Verification*: **executable**

- **GIVEN** an agent with an open wait, in a workspace with agent management off
- **WHEN** a task is assigned to it and 3 seconds pass
- **THEN** its wait ends with the line that names the agent and the command, the line does not name the task, and the notification is unread

#### Scenario: A quiet night  {#s-3bdd}

*Verification*: **executable**

- **GIVEN** an agent with an open wait
- **WHEN** 10 hours pass in which nothing happens that concerns it, and then a task is assigned to it
- **THEN** the same wait is open all the time, and ends 3 seconds after the task is assigned

#### Scenario: Several at once  {#s-c90b}

*Verification*: **executable**

- **GIVEN** an agent with an open wait
- **WHEN** three tasks are assigned to it, a second apart
- **THEN** its wait ends once, and flume agent notifications read prints all three

#### Scenario: Read before the wake  {#s-7b33}

*Verification*: **executable**

- **GIVEN** an agent with an open wait
- **WHEN** a task is assigned to it and it reads the notification 2 seconds later
- **THEN** its wait stays open

#### Scenario: No second wake until it has read  {#s-53d0}

*Verification*: **executable**

- **GIVEN** an agent that was woken, has not read, and has started its wait again
- **WHEN** it gets another notification 5 minutes after the wake, and another 11 minutes after it; or reads the first ones, and then gets another
- **THEN** the one after 5 minutes does not end its wait and the one after 11 minutes does; and so does the one that comes after it has read

#### Scenario: What it was woken for is taken back  {#s-32f5}

*Verification*: **executable**

- **GIVEN** an agent that was woken for a notice about its context, through its wait or through its inbox, and has not read it
- **WHEN** the notice is taken back, as its context is reported for a new session, and a minute later a task is assigned to it; or the task is assigned first and the notice then taken back
- **THEN** the agent is woken 3 seconds after the later of the two

#### Scenario: After a restart of the daemon  {#s-89a7}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification for which it was woken, and a wait started since
- **WHEN** the daemon is stopped and started again
- **THEN** the agent is woken once more

### Requirement: It is known how it stands with telling an agent of an answer  {#r-ae4b}
When the human's answer to a request was recorded, the daemon SHALL say in the reply of POST /api/tasks/{id}/return, under told, who hears of it (agent, the task's owner) and how it stands with that agent (state): "itself" when it recorded the answer; "nobody", with an empty agent, when the task has no owner or the human owns it; "no agent" when there is no agent of that name; "not notified" when no notification could be kept; "not running" when its launcher is not there; "can be woken" when flume tried to wake it and it has not read since, or it has a wait open, or its inbox may be used and the last line to it could be sent, or none was sent yet; and else "no way". Other returns SHALL have no told. Looking SHALL start no process. That an agent can be woken SHALL never count as its having been told.

*Intent*: i-87c8, i-ee3f, i-0c53

#### Scenario: How it stands with an agent  {#s-ba3c}

*Verification*: **executable**

- **GIVEN** an agent alpha with tasks that are lent to the human
- **WHEN** the human answers, one at a time, while alpha does not run; while it runs with no wait and no inbox; with an open wait; just after the wake ended that wait; after it has read, with an inbox that is on; after a line to that inbox could not be sent; and after one could again; and also where the task has no owner, its owner is no agent, and alpha's notifications cannot be written, and where alpha records the answer itself
- **THEN** state is not running, no way, can be woken, can be woken, can be woken, no way and can be woken; and nobody, no agent, not notified and itself; and no process was started to find out

### Requirement: A waiting command wakes an idle agent  {#r-6dab}

When an agent runs "flume agent notifications wait", which it does in the background, flume SHALL print nothing until the daemon wakes the agent, then print the line of the wake and exit with code 0. It has no time limit. When the daemon is not there or goes away, the command SHALL go on and try again, each pause longer than the one before up to 30 seconds, with the daemon's address as it is then. When the connection broke before the line of the wake arrived, the command that connects again SHALL be woken again. A second wait of the same session SHALL say on standard output that one runs already and exit with code 0 at once; one of a newer session of the agent SHALL end the old, which says so. Without an agent's name or outside a workspace it SHALL say so on standard error and exit with code 1. When an agent has no open wait, and flume cannot use its inbox, flume agent notifications read SHALL end with the line "Start the wait again in the background: flume agent notifications wait".

When a wait is gone for a minute, flume had not ended it, and the agent still runs in the same launch, the daemon SHALL count it on the agent's entry (waits_lost, and wait_lost_at with the time). flume agent list SHALL say so in NOTE, with how often and when last, also after the agent has started a new wait, until the agent is launched again; list --json and show SHALL give waits_lost as a number and wait_lost_at.

*Intent*: i-2c94, i-ea3d

#### Scenario: The daemon goes away and comes back  {#s-7b4d}

*Verification*: **executable**

- **GIVEN** an agent with an open wait
- **WHEN** the daemon is stopped and started again at another address, and a task is assigned to the agent
- **THEN** the same command ends with the line, and no lost wait is counted

#### Scenario: The line of the wake does not arrive  {#s-f80a}

*Verification*: **executable**

- **GIVEN** an agent whose wait the daemon has ended with the line of the wake
- **WHEN** the same wait connects again, as it got no line, and 3 seconds pass
- **THEN** it ends with the line of the wake

#### Scenario: A second wait  {#s-9a3c}

*Verification*: **executable**

- **GIVEN** an agent with an open wait
- **WHEN** it starts a second one in the same session, and then one in a newer session
- **THEN** the second says that one runs already and exits with code 0, and the first stays open; the third stays open and the first ends and says that a newer session waits

#### Scenario: A wait that is stopped  {#s-a3f1}

*Verification*: **executable**

- **GIVEN** a running agent with an open wait, and one whose session ends with its wait
- **WHEN** both waits are killed, a minute passes, and the first agent starts its wait again
- **THEN** flume agent list says in NOTE of the first that its wait ended without a notification, and when, and its entry has waits_lost 1; the second has neither

#### Scenario: Starting the wait again  {#s-5115}

*Verification*: **executable**

- **GIVEN** an agent with an unread notification
- **WHEN** it runs flume agent notifications read with no open wait, and again with one
- **THEN** only the first ends with the line that says to start the wait again

#### Scenario: Who cannot wait  {#s-29e8}

*Verification*: **executable**

- **GIVEN** a daemon
- **WHEN** the human runs flume agent notifications wait, and an agent does outside a workspace
- **THEN** each exits with code 1 and says why on standard error

### Requirement: Claude Code's inbox wakes an agent when switched on  {#r-eac2}

Only when the workspace's .flume/config.yaml has "notify_through_inbox: true", read at each wake, SHALL the daemon wake an agent that has no open wait through the inbox that Claude Code opens for each session: it SHALL connect to the inbox's address and send one line, a JSON object {"type":"user","message":{"role":"user","content":LINE}} where LINE is the line of the wake, and give up after 2 seconds. It SHALL send nothing to an agent that does not run. With no such line, or any other value, it SHALL send nothing.

Every command of an agent that asks the daemon, flume statusline too, SHALL tell it the address (CLAUDE_CODE_MESSAGING_SOCKET) and Claude Code's process (CLAUDE_PID), and the daemon SHALL keep them on the agent's entry as claude_inbox and claude_pid: only for an agent of its own workspace, only an absolute path with no control characters, and only a whole number above 0. A launch removes both. Neither is in the output of a command. Flume SHALL never read or send the token that Claude Code gives its sessions for messages (CLAUDE_CODE_MESSAGING_TOKEN).

When the line cannot be sent, the notification stays unread, and the daemon SHALL say so on standard error once for each address, without the address. The wake then stays due until a wait opens or another address becomes known.

*Intent*: i-2c94, i-ea3d, i-ee3f, i-6163

#### Scenario: The inbox is off by default  {#s-fe49}

*Verification*: **executable**

- **GIVEN** a running agent whose inbox's address is known and that has no open wait, in a workspace with no notify_through_inbox line, or with one that is not true
- **WHEN** a task is assigned to it
- **THEN** nothing arrives in the inbox, and flume agent notifications read says to start the wait

#### Scenario: The inbox is on  {#s-fc2a}

*Verification*: **executable**

- **GIVEN** a workspace with "notify_through_inbox: true" and a running agent, which gets a notification before its inbox is known
- **WHEN** the agent runs a flume command in its session, and 3 seconds pass
- **THEN** its entry has the address and the process, one JSON line with the line of the wake arrives in the inbox, the notification is still unread, and flume agent notifications read does not say to start the wait

#### Scenario: An open wait is used instead of the inbox  {#s-5fca}

*Verification*: **executable**

- **GIVEN** the same with an open wait
- **WHEN** a task is assigned to the agent
- **THEN** the wait ends with the line and nothing arrives in the inbox

#### Scenario: An inbox that does not answer  {#s-2dda}

*Verification*: **executable**

- **GIVEN** the same with an address where nothing listens
- **WHEN** two tasks are assigned to the agent, one after the other, and then it starts its wait
- **THEN** the daemon says once that the agent could not be woken through its inbox, both notifications are unread, and the wait ends with the line

#### Scenario: No inbox of another workspace's agent  {#s-8acd}

*Verification*: **executable**

- **GIVEN** an agent of another workspace, and one of this workspace that does not run but whose entry has an address
- **WHEN** a request in the name of the first brings an address and a process, and a task is assigned to each
- **THEN** the entry of the first has neither, and nothing arrives in either inbox

#### Scenario: An address that is not one  {#s-68cb}

*Verification*: **executable**

- **GIVEN** an agent of the workspace
- **WHEN** requests in its name bring a relative path, a path with a line break, one that is not percent-encoded as it should be, and a process that is not a whole number above 0
- **THEN** each is answered as without them, and the entry has neither claude_inbox nor claude_pid

#### Scenario: The message token is left alone  {#s-770d3}

*Verification*: **executable**

- **GIVEN** an agent whose session has an inbox and a message token, with the inbox switched on
- **WHEN** it runs a flume command, and is then woken through the inbox
- **THEN** the token is in no header or body of what the command sends, in no file of flume, and not in what arrives in the inbox

## Remote Control

Ticket fl-x95s. With management on, every agent flume launches is registered with Claude Code's Remote Control, so the human can reach it from another device. The setting is remote_control: true or false in the workspace's .flume/config.yaml.

### Requirement: Agents launch with Remote Control  {#r-6ab4}

When the user launches an agent with flume agent (by hand, or by start or restart), flume SHALL pass "--remote-control <name>" to claude, where name is the agent's name followed by "-" and the project when the agent has one, when the workspace's .flume/config.yaml has "remote_control: true", or has no remote_control line and has "agents: managed"; flume SHALL pass no --remote-control when the config has "remote_control: false", or has no remote_control line and management is off; and flume SHALL pass none of its own when the user gave --remote-control after "--".

#### Scenario: Managed workspace, defaulted  {#s-d24e}

*Verification*: **executable**

- **GIVEN** a workspace with "agents: managed" and no remote_control line
- **WHEN** the user runs flume agent --name alpha --project web
- **THEN** claude is started with "--remote-control alpha-web"

#### Scenario: Agent without a project  {#s-a505}

*Verification*: **executable**

- **GIVEN** a workspace with "agents: managed" and no remote_control line
- **WHEN** the user runs flume agent --name alpha
- **THEN** claude is started with "--remote-control alpha"

#### Scenario: Switched off  {#s-6cee}

*Verification*: **executable**

- **GIVEN** a workspace with "agents: managed" and "remote_control: false"
- **WHEN** the user runs flume agent --name alpha
- **THEN** claude is started without --remote-control

#### Scenario: Management off  {#s-56a1}

*Verification*: **executable**

- **GIVEN** a workspace with no agents line, and then one with "remote_control: true"
- **WHEN** the user runs flume agent --name alpha in each
- **THEN** claude is started without --remote-control in the first, and with "--remote-control alpha" in the second

#### Scenario: The human's own option wins  {#s-a70c}

*Verification*: **executable**

- **GIVEN** a workspace with "agents: managed"
- **WHEN** the user runs flume agent --name alpha -- --remote-control mine
- **THEN** claude is started with exactly one --remote-control, followed by "mine"

### Requirement: Remove an agent  {#r-d83c}

When the user runs "flume agent remove <name>", flume SHALL do it through the daemon (so it works from a process that cannot write the agent entries itself), delete the agent's entry and its handover note and print the name removed, and SHALL refuse with exit code 1, naming --force and changing nothing, when the agent is live, may be live (its liveness is unknown) or holds an open task (a task assigned to it, or owned by it and lent to someone else, that is not closed), or when it has the handover note of an open task, naming that task: it has a note, read or not, and its name is in the task's history as one who held it; with --force flume SHALL remove it anyway and SHALL NOT stop a live session; an agent known to belong to another workspace (the requirement "A workspace's daemon acts only on its own agents") SHALL be refused with exit code 1, naming that workspace and changing nothing, with --force too; for a name with no entry flume SHALL exit with 1 naming it. Tasks the agent worked keep its name as text. A filesystem error SHALL be one line on standard error naming the path, with exit code 1, never a stack trace. Ticket: fl-fcut, fl-6wzr.

*Intent*: i-10b9

#### Scenario: Remove an idle agent  {#s-0ace}

*Verification*: **executable**

- **GIVEN** a running daemon, an agent alpha that is not live, holds no task and has a handover note
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 0 and the output says alpha was removed
- **AND** the entry of alpha and its handover note no longer exist

#### Scenario: Refused when live  {#s-c0c6}

*Verification*: **executable**

- **GIVEN** a running daemon and a live agent alpha
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 1 and the error says alpha is live and names --force
- **AND** the entry of alpha still exists

#### Scenario: Refused with an open task  {#s-1ab6}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha that is not live and is assigned an open task
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 1 and the error says alpha holds an open task and names --force
- **AND** the entry of alpha still exists

#### Scenario: Refused for an owner who lent its task  {#s-f886}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha that is not live, owns an open task and has lent it to human
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 1 and the error says alpha holds an open task and names --force
- **AND** the entry of alpha still exists

#### Scenario: Forced removal  {#s-c065}

*Verification*: **executable**

- **GIVEN** a running daemon and a live agent alpha that is assigned an open task
- **WHEN** the user runs flume agent remove alpha --force
- **THEN** the exit code is 0 and the entry of alpha no longer exists
- **AND** the task is still assigned to alpha as text

#### Scenario: Unknown agent  {#s-6857}

*Verification*: **executable**

- **GIVEN** a running daemon and no agent ghost
- **WHEN** the user runs flume agent remove ghost
- **THEN** the exit code is 1 and the error names ghost

#### Scenario: Liveness unknown when the process check cannot run  {#s-fe0b}

*Verification*: **executable**

- **GIVEN** an entry for an agent a of the workspace that records a launcher process, and the process-listing tool not available to flume
- **WHEN** the user runs flume agent list --json, flume agent show a and flume agent list
- **THEN** the JSON has live unknown for a, the YAML says live unknown, the line for a shows unknown in the LIVE column, and the exit code is 0

#### Scenario: Remove refused when liveness is unknown  {#s-0886}

*Verification*: **executable**

- **GIVEN** a running daemon whose process check cannot run, and an agent alpha that records a launcher process
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 1, the error says alpha may be live and names --force, and the entry still exists
- **AND** flume agent remove alpha --force exits 0 and the entry is gone

#### Scenario: Remove from a process that cannot write the entries  {#s-f6c0}

*Verification*: **executable**

- **GIVEN** a running daemon that can write the agent entries and an idle agent alpha
- **WHEN** a process that cannot write the agent entries runs flume agent remove alpha
- **THEN** the exit code is 0 and the entry of alpha no longer exists

#### Scenario: A filesystem failure is one line  {#s-381e}

*Verification*: **executable**

- **GIVEN** a running daemon that cannot delete the entry of an idle agent alpha
- **WHEN** the user runs flume agent remove alpha
- **THEN** the exit code is 1 and standard error is one line naming the path of the entry, with no stack trace


### Requirement: Prune agents  {#r-49df}

When the user runs "flume agent prune", flume SHALL remove the entry and handover note of every agent of this workspace in the project scope that is not live and holds no open task, and has no handover note of an open task (the requirement "Remove an agent"), through the daemon, and print the names removed; an agent whose liveness is unknown SHALL be skipped, and flume SHALL say on standard error how many it skipped and why (the JSON object also holds skipped_unknown, the names); with --older-than <duration> (a number and m, h or d) flume SHALL remove only entries last seen before that long ago (the last launch when never seen); with --dry-run flume SHALL print the names it would remove and remove nothing; with --json flume SHALL print one JSON object with dry_run, names and skipped_unknown. The project scope is that of every agent command: --project, --all-projects, else the current folder's project; also with --all-projects it holds only this workspace's agents (the requirement "A workspace's daemon acts only on its own agents"). An agent of another workspace, or of no known one, SHALL be neither removed nor named, in the output, the JSON object or the count of those skipped. Ticket: fl-fcut.

*Intent*: i-bac7, i-10b9

#### Scenario: Prune the idle  {#s-97d2}

*Verification*: **executable**

- **GIVEN** a running daemon, and of its workspace an idle agent old, a live agent busy and an agent tasked that holds an open task
- **WHEN** the user runs flume agent prune --all-projects
- **THEN** the output names old only, and only the entry of old is gone

#### Scenario: Prune older than  {#s-85f6}

*Verification*: **executable**

- **GIVEN** a running daemon and two idle agents of its workspace, one last seen 10 days ago and one just now
- **WHEN** the user runs flume agent prune --older-than 7d --all-projects
- **THEN** only the entry last seen 10 days ago is removed

#### Scenario: Prune dry run  {#s-ff23}

*Verification*: **executable**

- **GIVEN** a running daemon and an idle agent old of its workspace
- **WHEN** the user runs flume agent prune --dry-run --all-projects
- **THEN** the output names old and every entry still exists

#### Scenario: Prune as JSON  {#s-b851}

*Verification*: **executable**

- **GIVEN** a running daemon and an idle agent old of its workspace
- **WHEN** the user runs flume agent prune --json --all-projects
- **THEN** standard output is one JSON object with dry_run false and names holding old
#### Scenario: Prune skips unknown liveness  {#s-4933}

*Verification*: **executable**

- **GIVEN** a running daemon whose process check cannot run, and of its workspace an agent alpha that records a launcher process and an agent beta that records none
- **WHEN** the user runs flume agent prune --all-projects
- **THEN** beta is removed, alpha still exists, and standard error says one agent was skipped because its liveness could not be checked
- **AND** with --json the object holds skipped_unknown with alpha

#### Scenario: Prune leaves other workspaces alone  {#s-b6db}

*Verification*: **executable**

- **GIVEN** the running daemon of workspace one, an idle agent alpha of one, an idle agent beta of workspace two that holds an open task there, and an agent gamma of two whose liveness is unknown
- **WHEN** the user runs flume agent prune --all-projects in one, with --dry-run, and then with --json
- **THEN** both name alpha only, skipped_unknown is empty, and only the entry of alpha is gone

#### Scenario: The note stays while the task is open  {#s-761f}

*Verification*: **executable**

- **GIVEN** a running daemon, and agents coder and idle that do not run, coder with a handover note and once the holder of an open task that another agent holds now, idle once a holder of it too, with no note
- **WHEN** the user runs flume agent prune --all-projects
- **THEN** only idle is removed, and coder's note can still be read
- **AND** once the task is closed, the same command removes coder and its note

#### Scenario: Remove refuses an agent with the note of an open task  {#s-2962}

*Verification*: **executable**

- **GIVEN** the agent coder of the scenario "The note stays while the task is open"
- **WHEN** the user runs flume agent remove coder, and then with --force
- **THEN** the first exits 1, says that coder has the handover note of that open task, and names --force, and the second removes coder and its note

#### Scenario: It comes back with its note  {#s-ecc5}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, an agent coder that ran with a staged prompt and held a task, was ended with flume agent done --handover, and whose task another agent holds now
- **WHEN** the user runs flume agent start --name coder --task <the task>
- **THEN** the first prompt of coder's session is its note, and coder owns and holds the task

#### Scenario: Back after a restart  {#s-4e4a}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, and agent alpha running in a pane, with no handover note
- **WHEN** the user runs flume agent restart --name alpha, and alpha writes its note
- **THEN** alpha runs again in the same pane, and the first prompt of its session is its note

## Background work

Task dmqu. Many daemons may run on one slow computer, so what flume does by itself is counted here: the processes it starts.

### Requirement: Looking at agents costs the same for one as for many  {#r-420c}

Each time flume looks at its agents by itself, lists them or prunes them, it SHALL start at most one process to learn which of them run, whatever their number. While no agent's transcript has anything new, reading the transcripts SHALL start no process, and neither SHALL the look for agents that did not start, have ended or are idle; when it cannot be told whether an agent runs, flume SHALL look at its transcript again the next time. While flume waits for one agent (for its turn to end, its handover note, its session to end, its pane to be back at a prompt, or its launch), each pause between two looks SHALL be longer than the one before, from half a second up to 10 seconds, and never past the time the wait may last. While flume holds back from ending an agent as it cannot see its input line, its looks SHALL start no process to learn what runs, but for the first. To choose a pane for an agent, flume SHALL ask once what runs in all panes, and once which agents run, whatever the number of agents and panes. A look at the tasks repo with nothing to push SHALL start at most 4 processes. Stopping the daemon SHALL leave no process of its own running, and no file but those its next start uses again.

*Intent*: i-0c53

#### Scenario: Nobody is using it  {#s-a120}

*Verification*: **executable**

- **GIVEN** a daemon's workspace with 1 agent, and one with 20, all running and with a session whose transcript was read
- **WHEN** the transcripts are looked at 20 times with nothing new in them
- **THEN** no process is started

#### Scenario: Agents that another has started  {#s-2a71}

*Verification*: **executable**

- **GIVEN** 20 agents that another has started, some not launched, some ended and some idle, each with a task at a step
- **WHEN** the daemon looks at them 20 times
- **THEN** the one that started them is notified of each once, and no process is started

#### Scenario: Many agents  {#s-2b20}

*Verification*: **executable**

- **GIVEN** a workspace with 1 running agent, and one with 20, each with a session
- **WHEN** every agent's transcript has a new figure each time the transcripts are looked at, 20 times
- **THEN** one process is started each time, and every agent's context is its new figure

#### Scenario: An agent launched again, and a check that fails  {#s-7a74}

*Verification*: **executable**

- **GIVEN** a running agent whose transcript has a new figure
- **WHEN** the process check cannot run at one look and can at the next; and later an agent that had ended when its transcript was looked at is launched again with the same session
- **THEN** the figure is taken at the second look, and after the launch

#### Scenario: Listing and pruning  {#s-b21f}

*Verification*: **executable**

- **GIVEN** a workspace with 1 running agent, and one with 20
- **WHEN** flume agent list and flume agent prune are run
- **THEN** each starts one process to learn which agents run, for 1 and for 20

#### Scenario: A long wait  {#s-8990}

*Verification*: **executable**

- **GIVEN** management on and a running agent whose turn lasts longer than flume waits for it
- **WHEN** it is asked to stop
- **THEN** flume looks at it at most 80 times until it gives up, and it gives up when the time is over

#### Scenario: Waiting for the note, and for the session to end  {#s-7582}

*Verification*: **executable**

- **GIVEN** management on and a running agent between two turns, which writes no handover note and does not end its session
- **WHEN** the user runs flume agent done, once with --handover and once without
- **THEN** flume looks at it less and less often, at most 80 times while it waits for the note and at most 40 times while it waits for the session to end, and each time it gives up when the time is over

#### Scenario: Holding back for an input line that cannot be seen  {#s-4f26}

*Verification*: **executable**

- **GIVEN** management on and a running agent that keeps its place, its pane so small that its whole input line cannot be seen
- **WHEN** it is asked to stop
- **THEN** flume looks at its pane less and less often, and none of the looks after the first asks which processes run

#### Scenario: Choosing a pane  {#s-cdb9}

*Verification*: **executable**

- **GIVEN** management on, a window for agents with several panes in which something runs and one that is free, and an agent with no pane
- **WHEN** the agent is started
- **THEN** it starts in the free pane, and flume asked once what runs in the panes

#### Scenario: Choosing a pane among many agents  {#s-df34}

*Verification*: **executable**

- **GIVEN** management on, and a workspace with 1 and one with 20 of each of these: agents that run, flexible agents that have ended with their label on a pane in use, and ended agents recorded in the one free pane
- **WHEN** an agent with no pane is started
- **THEN** it starts in the free pane, and flume started as many ps for 20 as for 1, at most 5

#### Scenario: Nothing to push  {#s-f1fc}

*Verification*: **executable**

- **GIVEN** a tasks repo with an origin that has all its commits, in a workspace with 1 agent and in one with 20
- **WHEN** the daemon looks whether there is something to push
- **THEN** it starts at most 4 processes, as many for 1 agent as for 20

#### Scenario: Nothing is left behind  {#s-2055}

*Verification*: **executable**

- **GIVEN** a workspace
- **WHEN** flume serve is started, a document, a folder, the list of files and what changed last are read, and it is stopped, 5 times, once while it still lists a repo
- **THEN** the temporary folder holds nothing new, .flume holds the same files after the fifth time as after the first, and no process it started still runs
