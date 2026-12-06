# Packs

A pack is a folder of layer files (workflow.md, project.md, first-prompt.md, roles/, guides/, templates/) that is its own layer. Installed packs sit in the packs folder of the workspace layer or of a project layer, listed in packs.yaml there. This spec covers packs as layers, packs.yaml, the check and the commands pack list, pack enable and pack disable. Installing, updating and removing packs (fetching a pack from a source) is not covered yet. Tickets: fl-j4dn, fl-z6bp.

Terms: the packs folder of a layer is the folder packs inside the workspace folder or inside projects/PROJECT of the flume root; packs.yaml is the file in it named packs.yaml; a pack folder is a folder in the packs folder, named by the pack's local name.

Assumptions (recorded on fl-j4dn): packs.yaml is a set of fields with one list, packs; an entry has name (required, a plain name) and may have source, path, ref, commit, version and enabled (true or false, default true); enabled and disabled packs alike are shown by pack list; a pack folder that packs.yaml does not list is not merged; a missing packs.yaml is an empty list; pack enable and disable change only enabled, leaving other fields and comments in the file; enabling removes the enabled field.

## Requirements

### Requirement: Packs are layers  {#r-3a50}
flume SHALL merge the layered documents (see the layers spec) in this order, each into the result of those before it: the base document, the enabled packs of the workspace layer in the order of packs.yaml, the workspace file, the enabled packs of the project layer (when a project is known) in the order of its packs.yaml, and the project file. A pack whose entry is disabled, whose entry has no pack folder, or whose folder packs.yaml does not list SHALL NOT be read. The same SHALL hold for the guides: a guide is found in, and its list includes, the guides folders of all those layers.

#### Scenario: Packs merge in order  {#s-7d12}
*Verification*: **executable**
- **GIVEN** a workspace with packs one then two in packs.yaml, each with workflow.md replacing the same section, a workspace workflow.md replacing another section, and a project web with a pack of its own
- **WHEN** flume preview workflow is run, and flume preview workflow --project web
- **THEN** the section shows the text of pack two (the later pack), the other section shows the workspace file's text, and the project's output shows the project pack's text over both

#### Scenario: A disabled or unlisted pack is not read  {#s-1b6c}
*Verification*: **executable**
- **GIVEN** a pack with enabled false, a pack folder not listed in packs.yaml, and an entry with no folder, each holding a workflow.md that replaces a section
- **WHEN** flume preview workflow is run
- **THEN** the output holds none of their text and the exit code is 0

#### Scenario: A pack's guide  {#s-a94e}
*Verification*: **executable**
- **GIVEN** an enabled pack holding guides/kubectl.md
- **WHEN** flume preview guide kubectl is run, and the guides available are listed
- **THEN** the guide's text is shown and the guide is in the list

### Requirement: Checking packs  {#r-f2b7}
When flume check is run, flume SHALL treat as a problem, naming the file: a packs.yaml that cannot be read, or whose entry has no name, a name that is not a plain name, a name listed twice, or an enabled that is neither true nor false; an entry whose pack folder is missing; and a pack folder that packs.yaml does not list. flume SHALL also report the layer errors of the files of enabled packs as it does for the workspace and project files.

#### Scenario: Each pack problem  {#s-5c03}
*Verification*: **executable**
- **GIVEN** a workspace with an entry whose folder is missing, a folder that packs.yaml does not list, and an enabled pack whose workflow.md has a heading matching nothing below it
- **WHEN** flume check is run
- **THEN** it prints one problem for each, naming the file, and exits with code 1

#### Scenario: Valid packs pass  {#s-e8d1}
*Verification*: **executable**
- **GIVEN** a workspace with one enabled and one disabled pack, each with a folder
- **WHEN** flume check is run
- **THEN** it prints nothing and exits with code 0

### Requirement: Listing packs  {#r-b6d4}
When flume pack list [--project PROJECT] [--json] is run in a workspace, with no daemon, flume SHALL print one line per pack, layer by layer (the workspace, then the project's when --project is given) and in the order of packs.yaml, holding the layer, the name, the word enabled or disabled, the source and the version, separated by tabs, and for a pack folder that packs.yaml does not list a line saying so (shown as disabled) and for an entry whose folder is missing a line saying so; with --json it SHALL print one JSON array of objects with layer, name, enabled, status (ok, unlisted or missing) and the entry's source, path, ref, commit and version when it has them. It SHALL exit with code 0, and with code 1 and a message on standard error when there is no workspace; a project that is not a plain name is exit code 2.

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

### Requirement: Enabling and disabling a pack  {#r-0c8a}
When flume pack enable NAME or flume pack disable NAME [--project PROJECT] is run in a workspace, flume SHALL set the entry NAME of packs.yaml of the workspace layer (or of the project's with --project) to enabled or disabled, commit packs.yaml in the tasks repository as one commit, print a line saying so and exit with code 0; it SHALL leave the other entries, their order and the comments of the file as they are, and SHALL NOT need or start the daemon or push. When the pack is already in that state it SHALL change and commit nothing and exit with code 0. For a name that packs.yaml does not list it SHALL change nothing, print a message to standard error and exit with code 1.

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
