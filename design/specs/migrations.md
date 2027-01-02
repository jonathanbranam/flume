# Migrations

A change of the format or layout of flume's files ships with a migration, which flume serve runs once on each tasks repository. The tasks repository records the migrations it has had, so every command knows which form its files are in. Ticket: fl-n7wu.

In this spec the flume root is the folder named by the dir key of flume.yaml at the top of the tasks repository, and the record is the file migrations.yaml in the flume root. A migration has a name and two release versions: from (the form it reads) and to (the form it writes). The format version of a tasks repository is the to of the last entry of its record. The current form is the one this flume reads and writes: the to of its newest migration. Versions are three numbers joined by dots and compare part by part as numbers.

Assumptions (recorded on fl-n7wu): one person uses a tasks repository, so two daemons starting on it at the same moment are not guarded against; the .flume folder of the workspace and the agent registry in the home folder are not covered; no migration changes dir in flume.yaml, which says where the record is.

## Requirements

### Requirement: The record says which form the files are in  {#r-0937}
flume SHALL keep the record as a YAML list that is only ever added to, each entry holding name, to, at (the time, UTC) and flume (the version that wrote it), and from for a migration; the first entry SHALL be named start, have no from, and say the form the tasks repository had when the record began. With no record the format version SHALL be 0.26.0, and the first migration SHALL write the start entry too.

#### Scenario: The first migration begins the record  {#s-e3f7}
*Verification*: **executable**
- **GIVEN** a workspace whose tasks repository has committed tasks and no migrations.yaml
- **WHEN** flume serve is run
- **THEN** migrations.yaml holds an entry start with to 0.26.0 and no from, then an entry task-owner with from 0.26.0 and to 0.28.0 and an entry task-folders with from 0.28.0 and to 0.29.0 and an entry workflow-folders with from 0.29.0 and to 0.36.0 and an entry id-quotes with from 0.36.0 and to 0.56.0, each with at and flume

### Requirement: A record that cannot be trusted is refused  {#r-b4fd}
When the record does not parse, does not begin with start, has a version that is not three numbers, has versions that do not rise from entry to entry, holds a migration this flume knows by that name with another to, or holds a name this flume does not know with a to in the range its own migrations cover, flume SHALL treat the record as damaged: flume serve and every command that reads or writes the flume root SHALL change nothing, name the file and the reason on standard error, and exit with code 1.

#### Scenario: Damaged records  {#s-38a7}
*Verification*: **executable**
- **GIVEN** a workspace with a record, changed and committed in turn to: text that is not YAML, a list that does not begin with start, versions that fall, the task-owner entry with to 0.27.0, and an entry mystery with to 0.28.0 in the place of task-owner
- **WHEN** flume serve and flume check are run for each
- **THEN** each exits with code 1, standard error names migrations.yaml, and the tasks repository is unchanged

#### Scenario: A record with a merge conflict  {#s-120c}
*Verification*: **executable**
- **GIVEN** a tasks repository in the middle of a merge that left a conflict in migrations.yaml
- **WHEN** flume check is run
- **THEN** the exit code is 1 and standard error says that migrations.yaml has a merge conflict

### Requirement: Init starts the record of a new tasks repository  {#r-36c5}
When flume init is run and the tasks repository is new (no flume.yaml, and no tasks, archive, workspace, projects, agents, roadmap.md or migrations.yaml in the flume root), flume SHALL write a record holding one start entry with the current form, in the same commit as flume.yaml. For any other tasks repository flume init SHALL NOT write or change the record or bring any file to the current form; and with --workflow, when the files are not in the current form, it SHALL set up nothing and exit with code 1.

#### Scenario: Init on a new repository  {#s-3c0a}
*Verification*: **executable**
- **GIVEN** a git repository holding a README and a folder flume with a code file
- **WHEN** flume init is run, and then flume check
- **THEN** one commit is added, it holds flume.yaml and flume/migrations.yaml, the record is one start entry whose to is 0.56.0, and flume check exits with code 0

#### Scenario: Init on an existing repository  {#s-2a62}
*Verification*: **executable**
- **GIVEN** a git repository with a committed task in flume/tasks and no flume.yaml
- **WHEN** flume init --workflow light is run, and then flume init
- **THEN** the first exits with code 1, says to run flume serve and makes no .flume folder; the second exits with code 0, the task is unchanged and there is no migrations.yaml

#### Scenario: Init with no git identity  {#s-4c0f}
*Verification*: **executable**
- **GIVEN** a git repository in which git has no name and email to commit with
- **WHEN** flume init is run
- **THEN** the exit code is 1, standard error holds git's reason, and flume.yaml, migrations.yaml and .flume are not made

### Requirement: Clone does not read an older form  {#r-454a}
When flume clone is run on a tasks repository whose files are not in the current form, flume SHALL set up the workspace, clone no project, say on standard error to run flume serve and then flume project clone, and exit with code 1.

#### Scenario: Clone of a repository in an older form  {#s-7dc3}
*Verification*: **executable**
- **GIVEN** a tasks repository with no record whose flume.yaml lists a project backend with a URL
- **WHEN** flume clone is run on it
- **THEN** the exit code is 1, standard error names flume serve and flume project clone, the workspace has its .flume folder and the tasks repository, and there is no folder backend

### Requirement: Serve runs the missing migrations  {#r-f7f3}
When flume serve is run on a tasks repository in an older form, flume SHALL, after checking that no other daemon serves the workspace and before it listens, run the missing migrations in the order of their versions, each as one commit that holds its entry in the record and its changes and nothing else, and print one line on standard error for each naming the migration, its from and its to; it SHALL ask for no input. When the files are in the current form it SHALL commit nothing.

#### Scenario: Serve migrates once  {#s-47a0}
*Verification*: **executable**
- **GIVEN** a workspace whose tasks repository is in the form of 0.26.0, with a change outside the flume root already staged
- **WHEN** flume serve is run, stopped, and run again
- **THEN** the first run prints a line with task-owner, 0.26.0 and 0.28.0, a line with task-folders, 0.28.0 and 0.29.0, a line with workflow-folders, 0.29.0 and 0.36.0, and a line with id-quotes, 0.36.0 and 0.56.0, and adds one commit for each that holds only files in the flume root, the staged change is still staged, the second run adds no commit, and the first line on standard output is the version line both times

### Requirement: A migration does not start when git could not undo it  {#r-feff}
Before it runs a migration, flume serve SHALL check the tasks repository, and SHALL change nothing, name the reason and the files on standard error and exit with code 1, when: the flume root or flume.yaml has uncommitted or untracked files (whatever the git configuration hides) or files marked assume-unchanged or skip-worktree; a merge, rebase, cherry-pick or revert is in progress; HEAD is detached; git has no identity to commit with; the new path of a file, or the record, is ignored by git; a folder to be moved, or a file to be changed, is or holds an ignored file; or a path to be changed is a symbolic link or in a submodule. A .DS_Store file SHALL never be such a reason.

#### Scenario: An unsafe tasks repository is refused  {#s-07af}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0, put in turn in each of these states: a changed task file; an untracked file in the flume root with status.showUntrackedFiles set to no; a changed file marked assume-unchanged; a file marked skip-worktree; a merge in progress; a detached HEAD; no git identity; migrations.yaml ignored
- **WHEN** flume serve is run in each state
- **THEN** each run exits with code 1 before it listens, standard error says what is in the way, and HEAD and every file are unchanged

#### Scenario: A .DS_Store file is no reason  {#s-5cd0}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0 with an untracked .DS_Store file in its tasks folder
- **WHEN** flume serve is run
- **THEN** it migrates and listens, and the .DS_Store file is not committed

### Requirement: A migration that fails can be undone with one command  {#r-decd}
When a migration fails after it began to change files, flume serve SHALL exit with code 1 and print on standard error the reason and one command that puts the files back and deletes nothing (git stash push with untracked files, on the flume root and flume.yaml), and say not to commit, to look in the stash before dropping it, and what to do when git says index.lock exists. flume SHALL NOT run that command itself. When flume serve starts and the record has uncommitted changes, it SHALL say that a migration was interrupted, change nothing, print the same command and exit with code 1. When the commit was made although git reported an error, flume serve SHALL go on.

#### Scenario: The commit fails  {#s-fb69}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0 whose git hook refuses every commit
- **WHEN** flume serve is run, then flume serve again, then the printed command, and then flume serve with the hook removed
- **THEN** the first exits with code 1 and prints the command; the second exits with code 1, says a migration was interrupted and prints the same command; after the command git status lists nothing and every file is as before; and the last migrates and listens

### Requirement: Commands refuse files that are not in the current form  {#r-e007}
When the tasks repository is not in the current form, every command that reads or writes the flume root, with or without the daemon, SHALL change nothing, print the reason on standard error and exit with code 1. For an older form that flume can migrate the message SHALL say to restart flume serve; for a form older than its oldest migration it SHALL say which flume can still migrate it, by version and commit; for a newer form it SHALL say to update flume. A command that works without the daemon SHALL also refuse while the record has uncommitted changes, saying that a migration is running or was interrupted. flume serve stop, flume status, flume statusline, flume doctor, flume ui link and the help SHALL work in every form.

#### Scenario: An older form  {#s-8f2a}
*Verification*: **executable**
- **GIVEN** a workspace whose tasks repository is in the form of 0.26.0, and no daemon running
- **WHEN** flume check, flume project list, flume project add, flume pack list, flume workflow, flume roadmap check, flume prime --layers and flume agent are run
- **THEN** each exits with code 1, standard error says to restart flume serve, and no file changes

#### Scenario: A newer form  {#s-9dc2}
*Verification*: **executable**
- **GIVEN** a workspace whose record ends with an entry with to 99.0.0
- **WHEN** flume check and flume serve are run
- **THEN** each exits with code 1 and standard error says to update flume

#### Scenario: The record is uncommitted  {#s-c817}
*Verification*: **executable**
- **GIVEN** a workspace in the current form whose migrations.yaml has an uncommitted change that keeps it valid
- **WHEN** flume check is run
- **THEN** the exit code is 1 and standard error says that a migration is running or was interrupted

#### Scenario: Commands that work in every form  {#s-5cdc}
*Verification*: **executable**
- **GIVEN** a workspace whose tasks repository is in the form of 0.26.0, and no daemon running
- **WHEN** flume status, flume serve stop, flume statusline, flume doctor, flume doctor --last and flume help workspace are run
- **THEN** none of them says anything about the form of the files

### Requirement: The daemon checks the form on every request  {#r-f29a}
When a request to the daemon reads or writes the flume root and the files are not in the current form, the daemon SHALL answer 409 with the same message and change nothing; GET /api/status, POST /api/stop, POST /api/environment and POST /api/agents/{name}/context SHALL be answered in every form.

#### Scenario: A branch switch under a running daemon  {#s-2155}
*Verification*: **executable**
- **GIVEN** a running daemon on a tasks repository in the current form, with a branch old made before the migration
- **WHEN** the branch old is checked out, GET /api/tasks, POST /api/tasks and GET /api/status are requested, and then the first branch is checked out again and GET /api/tasks is requested
- **THEN** the statuses are 409, 409, 200 and 200, and nothing is committed

### Requirement: Migration task-owner  {#r-556e}
The migration task-owner (from 0.26.0 to 0.28.0) SHALL set owner to the assignee in every task.yaml, open or resolved, that has an assignee, no owner and no asked_for, where an empty field counts as none, and change no other field, comment or file; it SHALL leave a lent task (one with asked_for) that has no owner as it is. It SHALL change nothing and fail, naming every file or folder concerned, when a task.yaml does not parse or when there are tasks in tasks/open or tasks/resolved of the flume root.

#### Scenario: Owners are written  {#s-8680}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0 with an open and a resolved task held by scout with no owner, a task with an owner, a lent task with no owner, a task with no assignee, and comments, an unknown field and a long line in the first
- **WHEN** flume serve is run, and then flume check
- **THEN** after the migration task-owner the first two tasks have owner scout and are otherwise the same, comments and unknown fields included, and the files of the others are unchanged byte for byte; at the end flume task show prints the same task IDs as before; and flume check reports nothing

#### Scenario: Files it cannot read  {#s-91e1}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0 in which two task.yaml files do not parse, and another with a task folder in tasks/open and one in tasks/resolved
- **WHEN** flume serve is run on each
- **THEN** each exits with code 1, standard error names both files or both folders, and nothing has changed

### Requirement: Migration task-folders  {#r-762b}
The migration task-folders (from 0.28.0 to 0.29.0) SHALL give every task, open or resolved, the fields area and slug after kind, the place and the folder name of the task-files spec, and SHALL rewrite the links to the renamed folders in roadmap.md and the tasks' Markdown files as for a rename, changing nothing else and no ID. The slug SHALL come from the title; the area SHALL be the epic's for a task in an epic and misc otherwise; an area or slug field that is already there and follows the rules SHALL be kept, except that a task in an epic gets the epic's area. A folder without task.yaml SHALL stay as it is. It SHALL change nothing and fail, naming every file or folder concerned, when a task.yaml does not parse; an id is missing or differs from the one in the folder name; two tasks have one ID; a project is not a plain name, or two differ only in case; an area or slug field breaks the rules; a file whose links must change is not UTF-8; or there are tasks in tasks/open or tasks/resolved.

#### Scenario: Folders are moved and renamed  {#s-a808}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.26.0 with tasks of the projects web and api, of a project that flume.yaml does not list and of none; an epic with an open and a resolved task; a lent task; links of every form in bodies, comments and the roadmap; comments and unknown fields in task.yaml; and a title with letters outside ASCII
- **WHEN** flume serve is run, and then flume check
- **THEN** there is one commit for each migration, the IDs are the same, each task is in the place and under the name of its fields, every wiki link names a folder that exists, every other byte of the Markdown files and every other field and comment of task.yaml is as before, and flume check reports nothing

#### Scenario: Tasks it cannot place  {#s-2fe3}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.28.0 with, in turn, two tasks with one ID, a task whose id differs from its folder's, projects web and Web, a project ../x, a field area with the value Two words, and a file with a link to a task that is not UTF-8
- **WHEN** flume serve is run for each
- **THEN** each exits with code 1, standard error names what is wrong, and nothing has changed

### Requirement: Migration workflow-folders  {#r-28ea}
The migration workflow-folders (from 0.29.0 to 0.36.0) SHALL move, in the workspace layer, every project layer and every pack folder of them, each workflows/NAME.md to workflows/NAME/workflow.md and each workflow.md to workflows/standard/workflow.md, its text unchanged, and change no task. It SHALL change nothing and fail, naming every file concerned, when a folder holds both a workflow.md and a workflows/standard.md, when a new path exists already, or when a file is not UTF-8.

#### Scenario: Workflow files become folders  {#s-597f}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.29.0 with workflow files in the workspace, a project and a pack of each, and lent and resolved tasks
- **WHEN** flume serve is run, and then flume workflow show standard for the project and flume check
- **THEN** each file is in its folder with the same text, the workflow shown holds the workspace's, the project's and the packs' workflow text, check reports nothing and no task file has changed

#### Scenario: Two files for the standard workflow  {#s-0b84}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.29.0 whose workspace and a project each hold workflow.md and workflows/standard.md
- **WHEN** flume serve is run
- **THEN** it exits with code 1, standard error names all four files, and nothing has changed

### Requirement: Migration id-quotes  {#r-51cf}
The migration id-quotes (from 0.36.0 to 0.56.0) SHALL, in every task.yaml, open or resolved, of every project and of none, put in double quotes each ID in id, parent, blocked_by and related that is not in them, and each other text without quotes that YAML 1.2 (its core schema) reads as a number, true, false or null, and change no other byte; an empty value SHALL stay as it is, and a file that needs no quotes SHALL NOT be written. It SHALL change nothing and fail, naming every file concerned, when a task.yaml does not parse or is not UTF-8.

#### Scenario: Files of every form  {#s-af44}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.36.0 with open, lent and resolved tasks in the flume root and in a project, whose IDs are without quotes, in single quotes and in double quotes, in lists on one line and on several; with comments, CR LF line ends, a long line, an empty field and the titles 3.10 and yes; and one file that is already in the new form
- **WHEN** flume serve is run, and then flume check
- **THEN** every ID and the title 3.10 are in double quotes, every other byte of the files is as before, the title yes included, the file in the new form is not in the commit, the task IDs are the same, and flume check reports nothing

#### Scenario: Files that do not parse  {#s-20a9}
*Verification*: **executable**
- **GIVEN** a tasks repository in the form of 0.36.0 in which two task.yaml files do not parse, one of them of a resolved task in a project
- **WHEN** flume serve is run
- **THEN** it exits with code 1, standard error names both files, and nothing has changed
