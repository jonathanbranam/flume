# Pushing the tasks repo

The daemon pushes the tasks repo to its remote by itself. Ticket: fl-ecce.

## Requirements

### Requirement: The daemon pushes what is committed  {#r-a5e2}

When flume serve starts, and every 5 minutes while it runs, flume SHALL push the tasks branch of the tasks repo to the branch of the same name on the remote origin when the remote lacks commits of it, all of them in one push, whoever made them. It SHALL push no other branch and no tag, commit nothing for the sake of pushing, and never pull, merge, rebase or force.

*Intent*: i-4c52

#### Scenario: Several changes go in one push  {#s-4d3e}

*Verification*: **executable**

- **GIVEN** a tasks repo with a remote and a running daemon
- **WHEN** three tasks are created within one interval
- **THEN** within the interval the remote has all those commits, and it received them in one push

#### Scenario: Commits made while the daemon was stopped  {#s-a71c}

*Verification*: **executable**

- **GIVEN** commits made by hand in the tasks repo while the daemon was stopped
- **WHEN** the daemon starts
- **THEN** the remote gets them

#### Scenario: A tasks repo with no remote  {#s-32f4}

*Verification*: **executable**

- **GIVEN** a tasks repo with no remote
- **WHEN** a task is created
- **THEN** the command succeeds with nothing on standard error, and flume status says there is nowhere to push

### Requirement: The setting push_tasks_repo  {#r-e2e8}

Flume SHALL push only when .flume/config.yaml of the workspace is missing, or can be read as fields and its line push_tasks_repo is missing or true. Otherwise it SHALL push nothing and flume status SHALL say that pushing is off and, unless the line is false, why.

*Intent*: i-4c52

#### Scenario: Pushing turned off  {#s-ac6a}

*Verification*: **executable**

- **GIVEN** a tasks repo with a remote, push_tasks_repo: false in .flume/config.yaml and a running daemon
- **WHEN** a task is created
- **THEN** the remote does not change, and flume status says pushing is off

#### Scenario: No line means pushing  {#s-5e97}

*Verification*: **executable**

- **GIVEN** a workspace with no push_tasks_repo line and a running daemon
- **WHEN** a task is created
- **THEN** the remote gets the commit

#### Scenario: A setting flume cannot read  {#s-e772}

*Verification*: **executable**

- **GIVEN** a running daemon, and a config.yaml that says push_tasks_repo: no, or push_tasks_repo: off, or that holds a YAML error beside push_tasks_repo: false
- **WHEN** a task is created
- **THEN** the remote does not change, and flume status says pushing is off and why

### Requirement: Init writes the setting  {#r-2896}

When flume init is run in a workspace whose config.yaml has no push_tasks_repo line, flume SHALL write the line: false when the workspace folder is the tasks repo or inside it (the one-repo layout, where that repo also holds a project's code), or when the tasks repo already has a flume.yaml that lists no projects (as in a clone of a one-repo tasks repo); else true, so also true for flume init --root on a repository that holds code and has no flume.yaml yet, which flume cannot tell from a new tasks repo. It SHALL print which it wrote, and why when false. It SHALL keep a line that is already there. When config.yaml is there and cannot be read as fields, flume init SHALL print a message naming the file, exit with code 1 and change nothing.

*Intent*: i-4c52

#### Scenario: A new workspace says whether it pushes  {#s-7f35}

*Verification*: **executable**

- **GIVEN** a folder holding a tasks repo of its own, and a project repository
- **WHEN** flume init --root tasks is run in the folder, and flume init is run in the project repository
- **THEN** the first config.yaml holds push_tasks_repo: true and the second push_tasks_repo: false, and each run prints the line it wrote

#### Scenario: Init keeps the line  {#s-87b8}

*Verification*: **executable**

- **GIVEN** a workspace whose config.yaml says push_tasks_repo: false
- **WHEN** flume init is run again
- **THEN** the line still says false

#### Scenario: A clone of a one-repo tasks repo  {#s-c2aa}

*Verification*: **executable**

- **GIVEN** the url of a one-repo tasks repo, whose flume.yaml lists no projects
- **WHEN** flume clone is run with it
- **THEN** config.yaml of the new workspace holds push_tasks_repo: false, and the printed line says flume.yaml lists no projects

#### Scenario: Init refuses a config.yaml it cannot read  {#s-0410}

*Verification*: **executable**

- **GIVEN** a workspace whose config.yaml holds a YAML error
- **WHEN** flume init is run
- **THEN** the exit code is 1, standard error names config.yaml, and the file is unchanged

### Requirement: A push that cannot be made is tried again  {#r-2451}

When a push fails, flume SHALL keep the commits, go on serving every command, and try again at the next look, with no restart and no command from anyone. A push SHALL NOT ask for a password or a passphrase, SHALL be ended after a minute, and SHALL NOT delay other requests to the daemon while it runs.

*Intent*: i-4c52

#### Scenario: The remote cannot be reached and comes back  {#s-7a90}

*Verification*: **executable**

- **GIVEN** a running daemon and a remote that cannot be reached
- **WHEN** a task is created, and later the remote can be reached again
- **THEN** the command succeeds, flume status says how many commits wait and why, and after the remote is back the commits arrive without anyone doing anything

#### Scenario: A push that hangs  {#s-4322}

*Verification*: **executable**

- **GIVEN** a running daemon whose push to the remote never answers
- **WHEN** a task is created while the push runs, and the push has run for its time limit
- **THEN** the command succeeds without waiting for the push, the push is ended, and flume status says one commit waits and why

#### Scenario: ssh is told not to ask  {#s-a6e1}

*Verification*: **executable**

- **GIVEN** a remote reached over ssh
- **WHEN** the daemon pushes to it
- **THEN** ssh is run with the option BatchMode=yes and git with GIT_TERMINAL_PROMPT=0 and LC_ALL=C

### Requirement: The human is told what holds pushing back  {#r-ee53}

While the tasks repo cannot be pushed, every flume command that the human runs in the workspace, other than flume serve and flume statusline, SHALL print one warning line on standard error that says why and what to do, and SHALL leave standard output and the exit code as they are. Flume SHALL warn at once of a remote with commits this computer does not have, of the wrong branch and of a flume.yaml it cannot read, and of any other failure only after it has lasted an hour. A command run by an agent SHALL NOT print the warning. The warning ends when what caused it ends.

*Intent*: i-4c52

#### Scenario: Out of reach for over an hour  {#s-c5c6}

*Verification*: **executable**

- **GIVEN** a remote that has been out of reach
- **WHEN** the human runs a flume command before an hour has passed, then after, and an agent runs it after
- **THEN** only the human's command after the hour prints one warning line

### Requirement: flume status says how pushing stands  {#r-87e5}

While the daemon runs, flume status SHALL print a line beginning push that says when the tasks repo was last pushed; or how many commits wait and why; or that pushing is off; or that there is nowhere to push. With --json the object SHALL have a key push with the fields state (off, no_remote, ok, waiting, flume_yaml, branch, conflict or failed), branch, checked_out, last_pushed, waiting, reason and since (null where there is nothing to say).

*Intent*: i-4c52

#### Scenario: Status after a push  {#s-65dc}

*Verification*: **executable**

- **GIVEN** a running daemon that has pushed
- **WHEN** flume status and flume status --json are run
- **THEN** the text holds a line beginning push last pushed, and the JSON key push has state ok, waiting 0 and a last_pushed time

### Requirement: The serve pane is told once  {#r-3034}

While flume serve runs, it SHALL print one line on standard error when a problem with pushing starts, and one when it is over, not one at each try.

#### Scenario: One line at the start and one at the end  {#s-17c6}

*Verification*: **executable**

- **GIVEN** a running daemon whose remote cannot be reached for several looks, and then can
- **WHEN** the daemon's standard error is read
- **THEN** it holds one line saying the tasks repo is not being pushed and one saying it is no longer held back

### Requirement: A conflict is left to the human  {#r-e74a}

When the remote has commits this computer does not, flume SHALL change neither the remote nor the local branch, and SHALL tell the human to merge them, giving the command: git -C ROOT pull --no-rebase origin BRANCH, with the tasks repo's folder and the tasks branch. When the human has merged them, flume SHALL push the result by itself.

*Intent*: i-0619

#### Scenario: The remote has a commit this computer lacks  {#s-5ea0}

*Verification*: **executable**

- **GIVEN** a remote holding a commit the tasks repo lacks, and a running daemon
- **WHEN** a task is created and the daemon tries to push
- **THEN** neither the remote nor the local branch changes, and the next command the human runs prints a warning that says the remote has commits this computer does not and to merge them

#### Scenario: The human merges  {#s-5be8}

*Verification*: **executable**

- **GIVEN** that conflict
- **WHEN** the human has merged the remote's commits
- **THEN** the daemon pushes the result by itself and the warning is gone

#### Scenario: The printed command merges  {#s-04e7}

*Verification*: **executable**

- **GIVEN** that conflict, and a tasks branch with no upstream
- **WHEN** the human runs the command the warning gives
- **THEN** it merges the remote's commits

### Requirement: The tasks branch  {#r-6807}

The tasks branch is the branch that flume.yaml names at its top level with the key branch; without it, the default branch of origin as the clone knows it; when that is not known, main. Flume SHALL push only that branch.

*Intent*: i-af37

#### Scenario: A named branch  {#s-72ce}

*Verification*: **executable**

- **GIVEN** flume.yaml names the branch work, and that branch is checked out
- **WHEN** a task is created
- **THEN** the remote's branch work gets the commit and its other branches do not change

#### Scenario: The remote's default branch  {#s-1689}

*Verification*: **executable**

- **GIVEN** flume.yaml names no branch and the remote's default branch is trunk
- **WHEN** a task is created on trunk
- **THEN** the remote's trunk gets the commit

#### Scenario: No branch named or known  {#s-9e95}

*Verification*: **executable**

- **GIVEN** neither a branch named in flume.yaml nor a known default branch of the remote
- **WHEN** a task is created on main
- **THEN** the remote's main gets the commit

### Requirement: A flume.yaml that cannot be read  {#r-e491}

While pushing is on, the tasks repo has a remote origin and flume.yaml cannot be read as fields, flume SHALL push nothing, flume status SHALL still answer and say why, and the human's commands SHALL warn of it.

*Intent*: i-af37

#### Scenario: Conflict markers in flume.yaml  {#s-93bd}

*Verification*: **executable**

- **GIVEN** a running daemon and a flume.yaml holding git's conflict markers
- **WHEN** the human runs flume status and another command
- **THEN** flume status says the daemon is running and that flume.yaml cannot be read, and the other command prints a warning that says so

### Requirement: Another branch checked out  {#r-8f72}

While pushing is on, the tasks repo has a remote origin and a branch other than the tasks branch is checked out, flume SHALL work and commit there as usual, push nothing, say so in flume status, and warn the human, naming both branches. While pushing is off, or with no remote, flume SHALL NOT warn about the branch.

*Intent*: i-af37

#### Scenario: Work on the wrong branch  {#s-126a}

*Verification*: **executable**

- **GIVEN** a branch other than the tasks branch is checked out
- **WHEN** a task is created, and then the human runs a command
- **THEN** the task is committed, nothing on the remote changes, and the command prints a warning naming both branches

#### Scenario: No branch warning when pushing is off  {#s-1e1b}

*Verification*: **executable**

- **GIVEN** push_tasks_repo: false and a branch other than the tasks branch checked out
- **WHEN** the human runs a command
- **THEN** it prints no warning
