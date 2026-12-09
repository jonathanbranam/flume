# Layers

flume's instructions to agents are made of Markdown documents that are built in to flume and that the tasks repository can change, heading by heading.

Terms: the base layer is the documents flume ships (each of them a base document); the workspace layer is the folder workspace of the flume root; the project layer is the folder projects/PROJECT of the flume root. Where a command finds the flume root and the workspace from any folder (the sibling project repo, the workspace folder or a subfolder of either) is the requirement "The flume root is found the same way from any folder" (r-6728) and "Every command finds the same workspace" (r-dd10) in the cli spec. An overlay is a workspace or project file that changes the same document in the layer below. A layered document is the base document with every overlay applied.

This spec covers the documents, the layers, the merge rule and the check. Where each document is shown is in the agent, workflow and api specs. Built-in named workflows that can be installed as overlays are at the end. Tickets: fl-mv4r, fl-vpvk.

Assumptions (recorded on fl-mv4r): flume enforces the rules below and does not run a Markdown linter; a heading is a line starting with number signs (underlined headings are errors); comment lines above the H1 are allowed and dropped; one blank line separates the parts of a merged document; a guide's front matter is not merged.

## Requirements

### Requirement: The documents and their layers  {#r-8072}
flume SHALL have the base documents orientation.md, workspace.md, project.md, workflow.md, first-prompt.md and templates/PART.md (PART being body, design, spec or plan), and for each of these, for templates/PART.md of any other plain part name and for roles/ROLE.md and guides/NAME.md SHALL merge the files of that name that exist, in this order, each into the result of those before it: the base document, the one in the workspace layer, and the one in the project layer (when a project is known); installed packs are layers too, between those (see the packs spec), and a file only an enabled pack has is found by every command that finds files by layer. With no file in the flume root, flume SHALL use the base document word for word.

#### Scenario: Base documents alone  {#s-0df4}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has no layered files
- **WHEN** the user runs flume prime for project web, flume task template for each built-in part, and flume agent with no prompt
- **THEN** each shows the base documents word for word (placeholders filled), and claude's last argument is the text under the H1 of the built-in first prompt

### Requirement: Replace is the default  {#r-2cff}
When a heading of a layer has no tag, flume SHALL match it against the layers below by its path (the H1, then the H2 under it, and so on), ignoring case and surrounding spaces; its own text (between it and its first sub-heading) SHALL replace the matched section's own text, its sub-headings SHALL be handled one by one by the same rules, and sections below that it does not mention SHALL stay.

#### Scenario: Replace a section's own text  {#s-c78c}
*Verification*: **executable**
- **GIVEN** a lower document with a section One holding text and a sub-section Deep
- **WHEN** a layer holds the heading one with other text
- **THEN** the merged section One holds the new text, Deep is unchanged and so is every other section

#### Scenario: A heading as a path  {#s-3680}
*Verification*: **executable**
- **GIVEN** a lower document with a section One holding text and a sub-section Deep
- **WHEN** a layer holds the heading One with no text and the sub-heading Deep with other text
- **THEN** the text of One stays and the text of Deep is replaced

### Requirement: Tags add, append, remove or replace  {#r-8bd3}
When a heading ends with @add, @append, @remove or @replace, flume SHALL strip the tag from the output and, respectively: add the section with its sub-sections at the end of its parent; add its text after the matched section's text and handle its sub-headings by the usual rules; drop the matched section and all its sub-sections; or put the whole section, sub-sections and all, in place of the matched one.

#### Scenario: Each tag  {#s-f12e}
*Verification*: **executable**
- **GIVEN** a lower document with sections One and Two
- **WHEN** layers add a section, append to a section and to the H1, remove a section and replace a whole section
- **THEN** the merged documents hold exactly those changes and no tag

### Requirement: Replace the whole document  {#r-0325}
When a layer's H1 is tagged @replace, flume SHALL use that file alone and SHALL NOT read the layers below it.

#### Scenario: A file that stands alone  {#s-f3d7}
*Verification*: **executable**
- **GIVEN** a lower file that is not even a valid document
- **WHEN** the layer above it has an H1 tagged @replace
- **THEN** the merged document is that layer's file without the tag, with no error

### Requirement: What cannot be placed is an error  {#r-6192}
flume SHALL treat as an error, naming the file, the line and the heading, and SHALL NOT guess at: a file whose first line other than blank and comment lines is not its H1, or with no H1 or a second one; a heading before the H1, one that skips a level, one repeated under the same parent, one with no words and an underlined heading; an unknown @ word at the end of a heading; an untagged, @append, @remove or @replace heading that matches nothing below; @add of a heading that is there already; an untagged, @append or @replace heading with no text and no sub-headings in a layer that merges into another; @remove with text or sub-headings of its own; an H1 that differs from the H1 below, or is tagged @add or @remove; and any tag on a heading with nothing below it to merge into (a sub-heading of an added or replaced section, or a file with no layer below it, whose H1 may only be tagged @replace). Headings inside fenced code blocks and comments are text.

#### Scenario: Each error  {#s-b591}
*Verification*: **executable**
- **GIVEN** a lower document
- **WHEN** layers break each rule in turn
- **THEN** each gives an error naming the layer's file, the line and the heading, and a document with no H1 is also an error

### Requirement: An H1 error explains the rule and the fixes  {#r-4030}
flume SHALL, for each error about a layer's H1, state the rule (every layer file has exactly one H1, the same as the H1 of the layer below, named), the problem in that layer, and both fixes: start the file with the H1 of the layer below and put its sections under it as H2s with the tags needed, or put the replace tag on its H1 to replace the whole document.

#### Scenario: Each H1 error says the rule, the problem and both fixes  {#s-b418}
*Verification*: **executable**
- **GIVEN** a lower document whose H1 is "Doc"
- **WHEN** a layer's file has no H1, has text before its H1, has a heading before its H1, has a second H1, has an H1 named "Other", or has an H1 tagged add
- **THEN** each error's text states that every layer file has exactly one H1, the same as the H1 of the layer below ("Doc"), states the problem in that layer, and gives both fixes: start the file with "Doc" and put sections under it as H2s, or put the replace tag on the H1

### Requirement: A project's workflow replaces and adds  {#r-8323}
When a project's files override the base documents, flume SHALL show the project's agents the merged result.

#### Scenario: A replaced and an extended workflow  {#s-47cb}
*Verification*: **executable**
- **GIVEN** a project docs whose workflow.md replaces the whole document, and a project web whose workflow.md replaces the Guides section and adds a Review section, with its own first-prompt.md
- **WHEN** flume prime is run for docs and for web, flume agent for web with no prompt, and flume check
- **THEN** the docs prime holds only its own workflow text (and the project text), the web prime holds the built-in workflow with its Guides section and then its Review section, claude's prompt is the project's first prompt with {name} and {project} filled, and check passes

### Requirement: An old Using flume overlay still applies  {#r-61bd}
The built-in section Using flume moved from workflow.md to orientation.md in version 0.14.0. When a layer's workflow.md whose H1 is not tagged replace has a section Using flume, tagged append, replace, remove or not at all, and the workflow below it has no such section of its own, flume SHALL merge that section into orientation.md instead, as if the same layer's orientation.md held it (its heading as the H1, its sub-headings one level up, before that layer's own orientation.md), SHALL leave it out of the workflow, and flume check SHALL report, once for each such file, the file followed by: ## Using flume moved to orientation.md in 0.14.0; move this section there.

#### Scenario: An old overlay is read as orientation  {#s-7e82}
*Verification*: **executable**
- **GIVEN** a workspace workflow.md that holds only the section Using flume appending FILEBUGS, and a project web whose workflow.md replaces the whole workflow
- **WHEN** flume prime is run for web and for no project, and flume check
- **THEN** both primes hold FILEBUGS in the flume_orientation element after the built-in text and not in the workflow element, and check names the workspace workflow.md once with the moved message and exits with code 1

#### Scenario: A workflow with its own section keeps it  {#s-922b}
*Verification*: **executable**
- **GIVEN** a workspace workflow.md that replaces the whole workflow and has a section Using flume, and a project workflow.md appending MORE to that section
- **WHEN** flume prime is run for the project, and flume check
- **THEN** the workflow element holds the section and MORE, the flume_orientation element holds neither, and check passes

### Requirement: A broken layer stops the command  {#r-fe99}
When a layered file that flume prime, flume agent, flume task template or flume guide needs has an error, flume SHALL print the errors (file, line and heading) to standard error, print nothing on standard output and exit with code 1.

#### Scenario: A broken file stops each command  {#s-2b4e}
*Verification*: **executable**
- **GIVEN** a project whose workflow.md, body template and a guide each have a heading that matches nothing
- **WHEN** flume prime, flume agent, flume task template body and flume guide are run
- **THEN** each exits with code 1, names its file, line and heading on standard error and prints nothing else, and claude is not started

### Requirement: Check reads every layered file  {#r-ba09}
When flume check is run, it SHALL check every overlay file in the workspace layer and in each project layer of the flume root by the rules above, against the layers below it, and report each error as one problem whose path is the file and whose message holds the line and the heading.

#### Scenario: Errors from every kind of file  {#s-4703}
*Verification*: **executable**
- **GIVEN** errors in a workspace workflow.md and role, and a project's project.md, first-prompt.md, plan template and guide
- **WHEN** flume check --json and flume check are run
- **THEN** each file is reported with its line, and the text form names the heading

### Requirement: Guides merge by heading  {#r-873d}
When a guide is in both the workspace layer and a project layer, flume SHALL merge the project guide's text into the workspace guide's by these rules and use the project guide's front matter.

#### Scenario: A project adds to a guide  {#s-cac1}
*Verification*: **executable**
- **GIVEN** a workspace guide with a section A and a project guide of the same name adding a section B
- **WHEN** flume guide is run for the guide and for the list, with the project
- **THEN** the guide holds A and then B, and the list shows the project's description

### Requirement: Built-in named workflows  {#r-2ee0}
flume SHALL have the built-in named workflows standard, light and none, available by name in every workspace with nothing copied into it; flume workflow install SHALL write light or none as a workflow.md whose first heading is tagged @replace, so that, once installed, the layers below it are not read.

#### Scenario: Each installed workflow is what prime shows  {#s-322f}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init and a running daemon
- **WHEN** the none workflow is installed and flume prime is run, then light is installed with --force and flume prime is run
- **THEN** each prime holds the installed workflow text and none of the standard text, no tag is shown, and flume check passes

### Requirement: Listing the built-in workflows  {#r-cbe7}
When flume workflow install --list is run, in any folder and with no daemon, flume SHALL print a list (cli spec, r-cafd) with the columns NAME and DESCRIPTION, one line per built-in workflow, and with --json one JSON array of objects with name and description; it SHALL exit with code 2 when --list is given with a name, --project, --workspace or --force.

#### Scenario: List as text and JSON  {#s-b84a}
*Verification*: **executable**
- **GIVEN** a folder that is no workspace
- **WHEN** flume workflow install --list and flume workflow install --list --json are run
- **THEN** both name none and light with a description each and exit with code 0

#### Scenario: Workflow list with no header  {#s-be6a}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume workflow install --list and flume workflow install --list --no-header are run
- **THEN** the first starts with the header line NAME, DESCRIPTION, the second prints exactly the first's output without that line, and both exit with code 0

### Requirement: Installing a built-in workflow  {#r-4433}
When flume workflow install NAME [--project PROJECT | --workspace] is run in a workspace, flume SHALL write the text of the built-in workflow NAME (none or light), without its front matter and with @replace on its H1, as workflow.md into projects/PROJECT of the flume root, where PROJECT is the current project (cli spec) when not given, or into workspace of the flume root when there is none, commit them in the tasks repository as one commit, and print the files (with --json, one object holding workflow and files, the paths relative to the tasks repository); it SHALL NOT need or start the daemon and SHALL NOT push. When any of those files exists, flume SHALL change nothing, name it on standard error and exit with code 1, unless --force is given, in which case it SHALL overwrite the workflow's files, leaving other files as they are. When flume.yaml chooses a workflow other than standard for that place, flume SHALL install and also say on standard error that the installed workflow.md is not used. With no name, an unknown name or a project that is not a plain name it SHALL change nothing and exit with code 2.

#### Scenario: Install light into the workspace  {#s-c080}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init and no daemon running
- **WHEN** flume workflow install light is run
- **THEN** workspace of the flume root holds workflow.md with the built-in text, the task repository has one new commit and nothing uncommitted

#### Scenario: Install for a project  {#s-cf59}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init
- **WHEN** flume workflow install none --project web --json is run
- **THEN** projects/web of the flume root holds workflow.md, workspace holds none, and the output names the workflow and the file

#### Scenario: A file already there is kept unless forced  {#s-4319}
*Verification*: **executable**
- **GIVEN** a workspace whose workspace/workflow.md of the flume root was written by the human
- **WHEN** flume workflow install light is run, then again with --force
- **THEN** the first exits with code 1, names workflow.md and changes nothing, and the second overwrites it with the built-in text and commits

#### Scenario: A name that cannot be installed  {#s-2bce}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init
- **WHEN** flume workflow install is run with no name, with the name standard, and with --project a/b
- **THEN** each exits with code 2 and the task repository has no new commit

### Requirement: Init can install a workflow  {#r-00d6}
When flume init --workflow NAME is run, flume SHALL also install the built-in workflow NAME into workspace of the flume root as flume workflow install NAME does. When NAME is not a built-in workflow (exit code 2) or one of its files already exists (exit code 1, naming it), flume SHALL set up and change nothing.

#### Scenario: Init installs a workflow  {#s-637a}
*Verification*: **executable**
- **GIVEN** a git repository
- **WHEN** flume init --workflow light is run in it
- **THEN** flume/workspace holds light's file, committed, and git status lists nothing

#### Scenario: Init refuses and sets up nothing  {#s-6ef1}
*Verification*: **executable**
- **GIVEN** a git repository, and another whose flume/workspace/workflow.md exists
- **WHEN** flume init --workflow bogus is run in the first and flume init --workflow none in the second
- **THEN** they exit with codes 2 and 1, no .flume folder or flume.yaml is made, and the existing file is unchanged

### Requirement: A named workflow is a layered file  {#r-4e97}
flume SHALL treat a file workflows/NAME.md of any layer, built-in ones included, as a layer of the workflow NAME, merged by the rules above; the file SHALL start with front matter holding name, equal to the file name without .md, and a description, and flume check SHALL report a file whose front matter does not.

#### Scenario: A workspace changes a built-in workflow and adds its own  {#s-3ab6}
*Verification*: **executable**
- **GIVEN** a workspace layer with workflows/light.md appending EXTRA to a section of light, workflows/review.md with its own text, and a flume.yaml choosing light for project web and review for project docs
- **WHEN** flume prime is run for web and for docs, and flume check
- **THEN** web's workflow element holds light's text and EXTRA, docs holds the review text, and check passes

#### Scenario: Bad front matter  {#s-9650}
*Verification*: **executable**
- **GIVEN** a workspace workflows/review.md whose front matter name is other, and flume.yaml choosing review
- **WHEN** flume check and flume prime are run
- **THEN** both exit with code 1 naming the file and the name

### Requirement: flume.yaml chooses the workflow  {#r-13ce}
flume SHALL read from flume.yaml the key workflows of the workspace and the key workflows of each project of projects, each holding lists of workflow names under the key default; a project's key replaces the workspace's for that key. The workflow element of flume prime (also with --layers) SHALL hold the workflow named first in the default list that applies, or standard when none is configured.

#### Scenario: A project primes with light  {#s-3343}
*Verification*: **executable**
- **GIVEN** a workspace with orientation and workspace text, and a flume.yaml whose project web has workflows default light
- **WHEN** flume prime is run for web and for no project
- **THEN** web's workflow element holds light's text and none of standard's, both primes hold the orientation and workspace text, and the other holds standard's text

#### Scenario: The workspace's choice, replaced by a project  {#s-a0b4}
*Verification*: **executable**
- **GIVEN** a flume.yaml choosing none for the workspace and standard then light for project web
- **WHEN** flume prime is run for no project and for web
- **THEN** the first holds none's text and the second standard's

### Requirement: workflow.md belongs to the standard workflow  {#r-03df}
flume SHALL merge each layer's workflow.md into the standard workflow, before that layer's workflows/standard.md, and into no other workflow.

#### Scenario: Existing overlays with and without a choice  {#s-1be5}
*Verification*: **executable**
- **GIVEN** a workspace workflow.md that replaces the whole workflow with OLDTEXT, and a project workflows/standard.md appending NEWTEXT to it
- **WHEN** flume prime is run for the project with no choice configured, then with light chosen
- **THEN** the first workflow element holds OLDTEXT and NEWTEXT, and the second light's text and neither

### Requirement: A bad choice is reported  {#r-e91c}
When a name in a workflows list of flume.yaml is not a workflow of that workspace or project, or the entry is not lists under known keys, flume check SHALL report flume.yaml with the entry; when this applies to the entry's default (an unknown first name, or an unreadable entry), flume prime SHALL print it on standard error, print nothing on standard output and exit with code 1.

#### Scenario: Check flags an unknown name  {#s-34e2}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace default is standard then bogus, and whose project web has the default nothing
- **WHEN** flume check is run, then flume prime for no project and for web
- **THEN** check exits with code 1 naming bogus and nothing, the first prime succeeds, and the second exits with code 1 naming nothing and prints nothing else

#### Scenario: A malformed entry  {#s-50ee}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workflows default is a single name, not a list
- **WHEN** flume check and flume prime are run
- **THEN** both exit with code 1 and name flume.yaml and workflows.default

### Requirement: Showing the workflows  {#r-4fa0}
When flume workflow (or flume workflow show) is run in a workspace, with or without the daemon, flume SHALL print for the current project (cli spec) a list (cli spec, r-cafd) with the columns NAME, CHOICE and DESCRIPTION of every available workflow, CHOICE being default for the first name of the default list, listed for its other names and empty otherwise; with --json it SHALL print one object holding project (null for the workspace), workflows (the lists that apply) and available (name and description of each).

#### Scenario: The choice and the available workflows  {#s-4d4c}
*Verification*: **executable**
- **GIVEN** a workspace with its own workflows/review.md and a flume.yaml choosing light then review for project web
- **WHEN** flume workflow --project web, the same with --json, and flume workflow with no project are run
- **THEN** web marks light default and review listed, the JSON names project web, that default list and standard, light, none and review as available, and the last marks standard default
