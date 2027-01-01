# Packs

A pack is a folder of layer files (orientation.md, workspace.md, project.md, workflows/, first-prompt.md, roles/, guides/, templates/) that is its own layer. Installed packs sit in the packs folder of the workspace layer or of a project layer, listed in packs.yaml there. This spec covers packs as layers, packs.yaml, the check and the commands pack list, pack enable, pack disable, pack install, pack update and pack remove. Tickets: fl-j4dn, fl-z6bp.

Terms: the packs folder of a layer is the folder packs inside the workspace layer (<flume root>/workspace/) or inside projects/PROJECT of the flume root; packs.yaml is the file in it named packs.yaml; a pack folder is a folder in the packs folder, named by the pack's local name. Where a command finds the flume root and the workspace from any folder (the sibling project repo, the workspace folder or a subfolder of either) is the requirement "The flume root is found the same way from any folder" (r-6728) and "Every command finds the same workspace" (r-dd10) in the cli spec.

Assumptions (recorded on fl-j4dn): packs.yaml is a set of fields with one list, packs; an entry has name (required, a plain name) and may have source, path, ref, commit, version and enabled (true or false, default true); enabled and disabled packs alike are shown by pack list; a pack folder that packs.yaml does not list is not merged; a missing packs.yaml is an empty list; pack enable and disable change only enabled, leaving other fields and comments in the file; enabling removes the enabled field.

Assumptions (recorded on fl-z6bp): a source is a git URL, a bare git repository on disk, or any other local folder (copied as it is, with no ref or commit); a local folder is recorded in packs.yaml by its absolute path; a pack is found by a folder holding pack.yaml with a name that is a plain name and a description, and a folder that is a pack is not searched for packs; flume's built-in packs are the folders holding pack.yaml in the folder packs at the root of flume's own checkout; when confirmation is needed, standard input is not a terminal and --force is not given, flume refuses with exit code 1 and says to use --force; the same pack installed again from the same source (same name) replaces the folder and keeps its place and its enabled value in packs.yaml.

## Requirements

### Requirement: Packs are layers  {#r-3a50}
flume SHALL merge the layered documents (see the layers spec) in this order, each into the result of those before it: the base document, the enabled packs of the workspace layer in the order of packs.yaml, the workspace file, the enabled packs of the project layer (when a project is known) in the order of its packs.yaml, and the project file. A pack whose entry is disabled, whose entry has no pack folder, or whose folder packs.yaml does not list SHALL NOT be read. The same SHALL hold for the guides: a guide is found in, and its list includes, the guides folders of all those layers.

#### Scenario: Packs merge in order  {#s-7d12}
*Verification*: **executable**
- **GIVEN** a workspace with packs one then two in packs.yaml, each with a standard workflow.md replacing the same section, a workspace standard workflow.md replacing another section, and a project web with a pack of its own
- **WHEN** flume workflow show standard is run, and flume workflow show standard --project web
- **THEN** the section shows the text of pack two (the later pack), the other section shows the workspace file's text, and the project's output shows the project pack's text over both

#### Scenario: A disabled or unlisted pack is not read  {#s-1b6c}
*Verification*: **executable**
- **GIVEN** a pack with enabled false, a pack folder not listed in packs.yaml, and an entry with no folder, each holding a standard workflow.md that replaces a section
- **WHEN** flume workflow show standard is run
- **THEN** the output holds none of their text and the exit code is 0

#### Scenario: A pack's guide  {#s-a94e}
*Verification*: **executable**
- **GIVEN** an enabled pack holding guides/kubectl.md
- **WHEN** flume guide kubectl --layers is run, and the guides available are listed
- **THEN** the guide's text is shown and the guide is in the list

### Requirement: A pack's files are found by every command  {#r-9e41}
flume SHALL find the files of an enabled pack, in the workspace layer or in a project layer, wherever it finds the files of the layer itself: the guide list (flume guide, with and without --json and --project, and prime's guides block), flume guide NAME, the roles (flume prime --role and the agent text), the templates (flume task template and the task instructions), and the workflows, project.md and first-prompt.md. A name only a pack has SHALL be found, and the files of a disabled pack SHALL be found by no command.

#### Scenario: Files only a workspace pack has  {#s-4d10}
*Verification*: **executable**
- **GIVEN** a running daemon and an enabled workspace pack holding guides/kubectl.md, roles/zed.md and templates/risks.md, and no such file in the workspace
- **WHEN** flume guide, flume guide kubectl, flume prime --name a --role zed and flume task template risks are run
- **THEN** the guide is listed and printed, the prime text holds the role's text and the guides block names kubectl, the template is printed, and every exit code is 0

#### Scenario: Files only a project pack has  {#s-8b27}
*Verification*: **executable**
- **GIVEN** a running daemon and an enabled pack of project web holding guides/deploy.md, roles/lead.md and templates/notes.md
- **WHEN** flume guide --project web, flume guide deploy --project web, flume prime --name a --project web --role lead and flume task template notes --project web are run
- **THEN** each finds the pack's file with exit code 0, and flume guide with no project does not list deploy

#### Scenario: A disabled pack's files are found nowhere  {#s-c36e}
*Verification*: **executable**
- **GIVEN** a running daemon and a pack with enabled false holding guides/old.md, roles/ghost.md and templates/gone.md
- **WHEN** flume guide, flume guide old, flume prime --name a --role ghost and flume task template gone are run
- **THEN** the guide list does not hold old, flume guide old and flume prime --role ghost exit with code 1, and the template output is empty

### Requirement: Checking packs  {#r-f2b7}
When flume check is run, flume SHALL treat as a problem, naming the file: a packs.yaml that cannot be read, or whose entry has no name, a name that is not a plain name, a name listed twice, or an enabled that is neither true nor false; an entry whose pack folder is missing; and a pack folder that packs.yaml does not list. flume SHALL also report the layer errors of the files of enabled packs as it does for the workspace and project files.

#### Scenario: Each pack problem  {#s-e425}
*Verification*: **executable**
- **GIVEN** a workspace with an entry whose folder is missing, a folder that packs.yaml does not list, and an enabled pack whose standard workflow.md has a heading matching nothing below it
- **WHEN** flume check is run
- **THEN** it prints one problem for each, naming the file, and exits with code 1

#### Scenario: Valid packs pass  {#s-e8d1}
*Verification*: **executable**
- **GIVEN** a workspace with one enabled and one disabled pack, each with a folder
- **WHEN** flume check is run
- **THEN** it prints nothing and exits with code 0

### Requirement: Listing packs  {#r-b6d4}
When flume pack list [--project PROJECT] [--json] is run in a workspace, with no daemon, flume SHALL print a list (cli spec, r-cafd) with the columns LAYER, NAME, STATE, SOURCE, VERSION and NOTE, one line per pack, layer by layer (the workspace, then the current project's when there is one (cli spec), or every project's with --all-projects) and in the order of packs.yaml, holding the layer, the name, the word enabled or disabled, the source and the version, and for a pack folder that packs.yaml does not list a line saying so (shown as disabled) and for an entry whose folder is missing a line saying so; with --json it SHALL print one JSON array of objects with layer, name, enabled, status (ok, unlisted or missing) and the entry's source, path, ref, commit and version when it has them. It SHALL exit with code 0, and with code 1 and a message on standard error when there is no workspace; a project that is not a plain name is exit code 2.

#### Scenario: List with a disabled and an unlisted pack  {#s-4e77}
*Verification*: **executable**
- **GIVEN** a workspace with an enabled pack with a source and version, a disabled pack, an unlisted folder and an entry with no folder
- **WHEN** flume pack list and flume pack list --json are run
- **THEN** both show every pack in order, the disabled one marked disabled, the unlisted and missing ones flagged, and the JSON holds status and enabled for each

#### Scenario: List for a project  {#s-9a30}
*Verification*: **executable**
- **GIVEN** a workspace pack and a pack of project web
- **WHEN** flume pack list is run without and with --project web
- **THEN** the first shows only the workspace pack and the second shows it and then the project's pack, with layer project web

#### Scenario: Pack list with no header and empty  {#s-58b8}
*Verification*: **executable**
- **GIVEN** a workspace with no packs
- **WHEN** flume pack list and flume pack list --no-header are run
- **THEN** the first prints the header line LAYER, NAME, STATE, SOURCE, VERSION, NOTE alone, the second prints nothing, and both exit with code 0

### Requirement: Enabling and disabling a pack  {#r-0c8a}
When flume pack enable NAME or flume pack disable NAME [--project PROJECT] is run in a workspace, flume SHALL set the entry NAME of packs.yaml of the workspace layer (or of the current project's, cli spec; --workspace says the workspace's) to enabled or disabled, commit packs.yaml in the tasks repository as one commit, print a line saying so and exit with code 0; it SHALL leave the other entries, their order and the comments of the file as they are, and SHALL NOT need or start the daemon or push. When the pack is already in that state it SHALL change and commit nothing and exit with code 0. For a name that packs.yaml does not list it SHALL change nothing, print a message to standard error and exit with code 1.

#### Scenario: Disable and enable  {#s-d2f5}
*Verification*: **executable**
- **GIVEN** a workspace with an enabled pack and a comment in packs.yaml
- **WHEN** flume pack disable is run for it, then flume pack enable
- **THEN** each makes one commit, pack list shows the state after each, the comment is still in packs.yaml and git status lists nothing

#### Scenario: Already in that state, or unknown  {#s-3b19}
*Verification*: **executable**
- **GIVEN** a workspace with an enabled pack
- **WHEN** flume pack enable is run for it, and flume pack disable is run for a name that is not listed
- **THEN** the first exits with code 0 with no new commit, and the second exits with code 1 with no new commit

#### Scenario: A project's pack  {#s-6e48}
*Verification*: **executable**
- **GIVEN** a pack named alike in the workspace and in project web
- **WHEN** flume pack disable is run for it with --project web
- **THEN** only the entry in projects/web of the flume root is disabled

### Requirement: Listing the packs of a source  {#r-1d01}
When flume pack install SOURCE [--ref REF] is run with no path (or flume pack install --builtin with no pack), flume SHALL print on standard output a list (cli spec, r-cafd) with the columns PATH, NAME, VERSION and DESCRIPTION, one line per pack found in the source at any depth, without looking inside a pack, holding the pack's path in the source, its name, its version (empty when it has none) and its description (for a pack.yaml that cannot be used, the path and the reason in parentheses), print its progress messages on standard error only, change nothing and exit with code 0. A source that cannot be fetched SHALL give exit code 1 and a message on standard error. A --ref with a local folder or with --builtin SHALL be exit code 2. With --json it SHALL print on standard output one JSON array with one object per pack, in the same order, holding the fields path, name, version and description with the same values as the listing's columns (empty strings where the listing is blank), and nothing else on standard output; --no-header SHALL change nothing in it.

#### Scenario: Packs at any depth  {#s-f31a}
*Verification*: **executable**
- **GIVEN** a local folder holding packs cloud/kubeflow and serving/kserve, a folder cloud/kubeflow/inner that holds a pack.yaml inside the pack kubeflow, and a folder with no pack.yaml
- **WHEN** flume pack install with that folder and no path is run
- **THEN** it prints one line each for cloud/kubeflow and serving/kserve with name, version and description, none for the inner folder, exits with code 0 and makes no commit

#### Scenario: Source listing with no header and empty  {#s-9fe9}
*Verification*: **executable**
- **GIVEN** a local folder holding no packs and a local folder holding one pack
- **WHEN** flume pack install with each folder and no path is run, with and without --no-header
- **THEN** for the empty folder standard output is the header line PATH, NAME, VERSION, DESCRIPTION alone, or empty with --no-header, for the other it is the header and one line, or that line alone, and every exit code is 0

#### Scenario: Source listing as JSON  {#s-5823}
*Verification*: **executable**
- **GIVEN** a local folder holding one pack a, and a folder holding no packs
- **WHEN** flume pack install with the folder holding one pack and no path is run with --json, then with the folder holding no packs and --json and --no-header
- **THEN** the first prints one JSON array holding one object with path a, name a, version and description of the pack, the second prints the empty array [], and both exit with code 0

### Requirement: A pack in the old form is reported  {#r-ca2e}
When flume pack install or flume pack update copies a pack that holds a file workflow.md or workflows/NAME.md, the forms flume had before, flume SHALL say for each file that it does not read it and where the source needs it, and SHALL copy the pack as it is.

#### Scenario: Install and update of a pack in the old form  {#s-e0eb}
*Verification*: **executable**
- **GIVEN** a local folder holding a pack with a file workflow.md
- **WHEN** flume pack install is run for it, and then flume pack update with --force
- **THEN** each exits with code 0 and names workflow.md and workflows/standard/workflow.md, and the pack's file is as in the source

### Requirement: Installing a pack  {#r-2e11}
When flume pack install SOURCE PATH [--ref REF] [--project PROJECT] [--force] is run in a workspace, with no daemon, flume SHALL fetch the source (a git URL or bare repository with git, at REF when given, else its default branch; a local folder as it is), print the pack's description and files and what it changes, copy the pack's folder to packs/NAME in the workspace layer (or the current project's, cli spec; --workspace says the workspace's), where NAME is the name in its pack.yaml, add an entry at the end of packs.yaml with name, source, path (the pack's path in the source), ref (when given), commit (the full commit, for a git source) and version (when its pack.yaml has one), commit the packs folder in the tasks repository as one commit, print a line for each step and exit with code 0. It SHALL NOT push, and SHALL NOT touch any file outside the packs folder. flume SHALL need confirmation, which --force gives, when the name is already installed from the same source (the folder is replaced; the entry keeps its place and its enabled value) and when the pack's workflows/standard/workflow.md has a first heading tagged @replace; without it, flume SHALL ask on a terminal, and with no terminal on standard input SHALL change nothing, say on standard error to use --force, and exit with code 1. When the name is already installed from a different source, or packs/NAME exists and packs.yaml does not list it, flume SHALL change nothing, say so on standard error and exit with code 1. When PATH is not a folder of the source holding a valid pack.yaml, it SHALL change nothing and exit with code 1.


#### Scenario: Install from a local folder  {#s-2e12}
*Verification*: **executable**
- **GIVEN** a workspace and a local folder holding the pack cloud/kubeflow with a version and a guide
- **WHEN** flume pack install with that folder and cloud/kubeflow is run
- **THEN** packs/kubeflow holds the pack's files, packs.yaml ends with an entry with name, source (the folder's absolute path), path and version and no ref or commit, one commit was made, the output has a line for fetching, copying and committing, and pack list shows it enabled

#### Scenario: Install from git at a tag  {#s-2e13}
*Verification*: **executable**
- **GIVEN** a bare git repository whose default branch has a newer version of a pack than its tag v1.0.0
- **WHEN** flume pack install with the repository, the pack's path and --ref v1.0.0 is run
- **THEN** the folder holds the tagged files, and the entry records ref v1.0.0 and the full commit of the tag

#### Scenario: Install into a project  {#s-2e14}
*Verification*: **executable**
- **GIVEN** a workspace and a local folder holding a pack
- **WHEN** flume pack install with that folder, the pack's path and --project web is run
- **THEN** the pack is in projects/web/packs and its packs.yaml, and the workspace's packs are unchanged

#### Scenario: Name from another source, or an unlisted folder  {#s-2e15}
*Verification*: **executable**
- **GIVEN** an installed pack kubeflow, a second source holding a pack of the same name, and a folder packs/other that packs.yaml does not list, with a source holding a pack named other
- **WHEN** flume pack install is run for each, with --force
- **THEN** each exits with code 1 with a message on standard error and no new commit

#### Scenario: Confirmation or --force  {#s-2e16}
*Verification*: **executable**
- **GIVEN** an installed pack, and a pack in the same source whose standard workflow.md has a first heading tagged @replace
- **WHEN** flume pack install is run for the installed pack again, and for the replacing pack, each without --force and with no terminal on standard input, then each with --force
- **THEN** the first runs exit with code 1, say to use --force and change nothing, and the runs with --force exit with code 0 and each make one commit

#### Scenario: Not a pack  {#s-2e17}
*Verification*: **executable**
- **GIVEN** a local folder with a folder that holds no pack.yaml and one whose pack.yaml has no description
- **WHEN** flume pack install is run for each, and for a source that is not a folder or a repository
- **THEN** each exits with code 1 with a message on standard error and no new commit

#### Scenario: A built-in pack  {#s-2e18}
*Verification*: **executable**
- **GIVEN** flume ships a built-in pack
- **WHEN** flume pack install --builtin is run with no pack, then with the pack's name
- **THEN** the first lists the pack, and the second installs it with an entry whose source is builtin, whose path is the pack's name and whose version is flume's version, with no ref or commit, and makes one commit

#### Scenario: The vitest built-in pack installs and checks  {#s-4490}
*Verification*: **executable**
- **GIVEN** a workspace made by flume init in a git repository, and flume's built-in packs as shipped
- **WHEN** flume pack install --builtin vitest --force is run, then flume check is run
- **THEN** the install exits with code 0 and packs/vitest holds the guide vitest-worktrees, and flume check prints nothing and exits with code 0

### Requirement: Updating a pack  {#r-3f21}
When flume pack update NAME [--ref REF] [--project PROJECT | --workspace] [--force] is run in a workspace (on the pack of the current project, cli spec), flume SHALL fetch the pack again from the source, path and ref of its entry (for a git source a branch gives its latest commit and a tag what the tag points at; for a built-in pack, flume's own copy; for a local folder, its current files), or from REF to move to another branch or tag, print the installed and the new commit and version, ask for confirmation (which --force gives; with no terminal on standard input and no --force it SHALL change nothing, say to use --force and exit with code 1), overwrite the whole pack folder, record the new commit and version (and REF as the new ref) in the entry while keeping its place and its enabled value, report the problems the layer check finds in the packs of that layer, commit the packs folder as one commit and exit with code 0. For a name packs.yaml does not list it SHALL change nothing and exit with code 1. A REF with a local folder or built-in pack SHALL be exit code 2.

#### Scenario: Update to the latest and to a tag  {#s-3f22}
*Verification*: **executable**
- **GIVEN** a pack installed from a git repository at tag v1.0.0 and a stray file added inside its installed folder, with a newer version on the default branch
- **WHEN** flume pack update is run for it with --ref main and --force
- **THEN** the folder holds exactly the new files (the stray file gone), the entry records ref main, the new commit and version, the output names the old and new commit, and one commit was made

#### Scenario: Update needs confirmation  {#s-3f23}
*Verification*: **executable**
- **GIVEN** an installed pack
- **WHEN** flume pack update is run for it with no terminal on standard input and no --force, and for a name that is not installed
- **THEN** both exit with code 1 and nothing changes

### Requirement: Removing a pack  {#r-4a31}
When flume pack remove NAME [--project PROJECT | --workspace] [--force] is run in a workspace (on the pack of the current project, cli spec), flume SHALL ask for confirmation (which --force gives; with no terminal on standard input and no --force it SHALL change nothing, say to use --force and exit with code 1), delete the pack's folder and its entry in packs.yaml, leaving the other entries, commit as one commit and exit with code 0. For a name packs.yaml does not list it SHALL change nothing and exit with code 1.

#### Scenario: Remove  {#s-4a32}
*Verification*: **executable**
- **GIVEN** two installed packs
- **WHEN** flume pack remove is run for the first with no terminal and no --force, then with --force, then again for the same name
- **THEN** the first changes nothing and exits with code 1, the second deletes the folder and the entry, keeps the other pack and makes one commit, and the third exits with code 1

### Requirement: The coordinator built-in pack  {#r-3460}
flume SHALL ship a built-in pack named coordinator, holding the role documents coordinator and worker, so that after flume pack install --builtin coordinator is run in a workspace, flume prime --role coordinator SHALL print the coordinator role document as the role_instructions element, and flume prime --role worker SHALL print the worker role document in the same way.

#### Scenario: The coordinator pack installs and gives the coordinator role  {#s-9bc0}
*Verification*: **executable**
- **GIVEN** a workspace made by flume init in a git repository, a running daemon, and flume's built-in packs as shipped
- **WHEN** flume pack install --builtin coordinator --force is run, then flume prime --name a --role coordinator is run
- **THEN** the install exits with code 0 and packs/coordinator holds the roles coordinator and worker, and the prime output holds a role_instructions element whose first line is the heading Coordinator, and exits with code 0
