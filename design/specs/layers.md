# Layers

flume's instructions to agents are made of Markdown documents that are built in to flume and that the tasks repository can change, heading by heading.

Terms: the base layer is the documents flume ships (each of them a base document); the workspace layer is the folder workspace of the flume root; the project layer is the folder projects/PROJECT of the flume root. Where a command finds the flume root and the workspace from any folder (the sibling project repo, the workspace folder or a subfolder of either) is the requirement "The flume root is found the same way from any folder" (r-6728) and "Every command finds the same workspace" (r-dd10) in the cli spec. An overlay is a workspace or project file that changes the same document in the layer below. A layered document is the base document with every overlay applied.

This spec covers the documents, the layers, the merge rule and the check. Where each document is shown is in the agent, workflow and api specs. Named workflows, each a folder, and their steps are at the end. Tickets: fl-mv4r, fl-vpvk, fl-fa59.

Assumptions (recorded on fl-mv4r): flume enforces the rules below and does not run a Markdown linter; a heading is a line starting with number signs (underlined headings are errors); comment lines above the H1 are allowed and dropped; one blank line separates the parts of a merged document; a guide's front matter is not merged.

## Requirements

### Requirement: The documents and their layers  {#r-8072}
flume SHALL have the base documents orientation.md, workspace.md, project.md, workflows/NAME/workflow.md (NAME being standard, light or none), first-prompt.md and templates/PART.md (PART being body, design, spec or plan), and for each of these, for templates/PART.md of any other plain part name, for workflows/NAME/workflow.md, workflows/NAME/instructions/STEP.md, workflows/NAME/templates/PART.md and for roles/ROLE.md and guides/NAME.md SHALL merge the files of that name that exist, in this order, each into the result of those before it: the base document, the one in the workspace layer, and the one in the project layer (when a project is known); installed packs are layers too, between those (see the packs spec), and a file only an enabled pack has is found by every command that finds files by layer. With no file in the flume root, flume SHALL use the base document word for word.

#### Scenario: Base documents alone  {#s-0df4}
*Verification*: **executable**
- **GIVEN** a running daemon whose flume root has no layered files
- **WHEN** the user runs flume prime for project web, claims a task of web, and runs flume task template for each built-in part, and flume agent with no prompt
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
- **GIVEN** a project docs whose standard workflow.md replaces the whole document, and a project web whose standard workflow.md replaces the Guides section and adds a Review section, with its own first-prompt.md
- **WHEN** an agent claims a task of docs and one of web, flume agent is run for web with no prompt, and flume check
- **THEN** the claim in docs prints only its own workflow text, the claim in web prints the built-in workflow with its Guides section and then its Review section, claude's prompt is the project's first prompt with {name} and {project} filled, and check passes

### Requirement: A broken layer stops the command  {#r-fe99}
When a layered file that flume prime, flume agent, flume task template or flume guide needs has an error, flume SHALL print the errors (file, line and heading) to standard error, print nothing on standard output and exit with code 1.

#### Scenario: A broken file stops each command  {#s-2b4e}
*Verification*: **executable**
- **GIVEN** a project whose project.md, body template and a guide each have a heading that matches nothing
- **WHEN** flume prime, flume agent, flume task template body and flume guide are run
- **THEN** each exits with code 1, names its file, line and heading on standard error and prints nothing else, and claude is not started

### Requirement: Check reads every layered file  {#r-ba09}
When flume check is run, it SHALL check every overlay file in the workspace layer and in each project layer of the flume root by the rules above, against the layers below it, and report each error as one problem whose path is the file and whose message holds the line and the heading.

#### Scenario: Errors from every kind of file  {#s-4703}
*Verification*: **executable**
- **GIVEN** errors in a workspace standard workflow.md and role, and a project's project.md, first-prompt.md, plan template and guide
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
flume SHALL have the built-in named workflows standard, light and none, available by name in every workspace with nothing copied into it, so that a project's tasks follow one when flume.yaml names it.

#### Scenario: Each built-in workflow is what a claim prints  {#s-204c}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init and a running daemon
- **WHEN** flume.yaml chooses standard, light and none in turn and an agent claims a new task under each
- **THEN** each claim prints that workflow's text and none of the others', and flume check passes

### Requirement: The light workflow has five steps  {#r-fe06}
The built-in workflow light SHALL declare the steps proposal (writes body), design (needs proposal, writes design), plan (needs design, writes plan), code (needs plan) and land (needs code), each with instructions of its own, and SHALL have its own templates for body, design and plan; its general text SHALL say that a task with steps is ended with flume task step complete and not flume task close. No instructions of a step SHALL name another step. The built-in workflows standard and none SHALL declare no steps. The built-in workflow standard SHALL have its own template for body, the same as light's.

*Intent*: i-891f, i-2d0b, i-b805

#### Scenario: A light task goes through its steps  {#s-cbb1}
*Verification*: **executable**
- **GIVEN** a new workspace whose flume.yaml chooses light, and a task claimed by an agent
- **WHEN** the agent completes proposal, design, plan, code and land with flume task step complete, sending the task back once from land to code with a comment
- **THEN** the claim and each move print that step's instructions and the templates of what it writes, the comment can be read on the task, and after land the task is closed as done

#### Scenario: A new workspace with light passes check  {#s-e736}
*Verification*: **executable**
- **GIVEN** a workspace set up with flume init --workflow light
- **WHEN** flume check is run
- **THEN** it exits with code 0 and reports nothing

#### Scenario: The plan of light is in the plan form  {#s-f7d9}
*Verification*: **executable**
- **GIVEN** a task in a workspace that chooses light
- **WHEN** the plan template as printed is written as the task's plan
- **THEN** flume task write accepts it

#### Scenario: Standard has its own body template  {#s-dd96}
*Verification*: **executable**
- **GIVEN** a workspace with a shared workspace template for body holding SHARED, and a flume.yaml choosing standard
- **WHEN** flume task template body is run
- **THEN** it prints the headings Why, What changes, Not included, Technical considerations, Questions and Ask, and not SHARED

### Requirement: Init can choose a workflow  {#r-00d6}
When flume init --workflow NAME is run, NAME being standard, light or none, flume SHALL write workflows with the default list holding NAME into flume.yaml of the tasks repository, keeping what else it holds, commit it and copy no file; when flume.yaml already says exactly that, it SHALL leave it as it is. When NAME is not a built-in workflow (exit code 2), or flume.yaml already has other workflows or uncommitted changes that would be committed with the choice (exit code 1, naming flume.yaml), flume SHALL set up and change nothing.

#### Scenario: Init chooses a workflow  {#s-637a}
*Verification*: **executable**
- **GIVEN** a git repository
- **WHEN** flume init --workflow light is run in it
- **THEN** flume.yaml chooses light, committed, the flume root holds no workflow file, and git status lists nothing

#### Scenario: Init refuses and sets up nothing  {#s-6ef1}
*Verification*: **executable**
- **GIVEN** a git repository, and another whose flume.yaml already chooses standard
- **WHEN** flume init --workflow bogus is run in the first and flume init --workflow none in the second
- **THEN** they exit with codes 2 and 1, no .flume folder is made, the first has no flume.yaml and the second's is unchanged

### Requirement: A named workflow is a folder  {#r-4e97}
flume SHALL take the folder workflows/NAME of any layer, the base included, that holds a file workflow.md as the workflow NAME or a layer of it, the workflow.md files merged by the rules above. The lowest of those files SHALL start with front matter holding name, equal to the folder's name, and a description; a higher one needs no front matter, and front matter it has SHALL hold both too. flume check SHALL report a file that breaks this.

#### Scenario: A workspace changes a built-in workflow and adds its own  {#s-3ab6}
*Verification*: **executable**
- **GIVEN** a workspace layer with workflows/light/workflow.md appending EXTRA to a section of light, workflows/review/workflow.md with its own text, and a flume.yaml choosing light for project web and review for project docs
- **WHEN** an agent claims a task of web and one of docs, and flume check is run
- **THEN** the claim in web prints light's text and EXTRA, the claim in docs the review text, and check passes

#### Scenario: A project changes one section of a workflow  {#s-0207}
*Verification*: **executable**
- **GIVEN** a project web whose workflows/light/workflow.md, with no front matter, replaces one section of light, and a flume.yaml choosing light
- **WHEN** an agent claims a task of web and one of another project, and flume check is run
- **THEN** the claim in web prints the workflow with the changed section, the other with the shipped one, and check passes

#### Scenario: Bad front matter  {#s-9650}
*Verification*: **executable**
- **GIVEN** a workspace workflows/review/workflow.md whose front matter name is other, and flume.yaml choosing review
- **WHEN** flume check and flume prime are run, and an agent claims a task
- **THEN** check exits with code 1 naming the file and the name, flume prime prints its text and exits with code 0, and the claim takes the task and names the file and the name in a warning

### Requirement: A workflow folder with no workflow.md is reported  {#r-e445}
When a folder workflows/NAME of the workspace layer, a project layer or an enabled pack of either belongs to no workflow, no file workflows/NAME/workflow.md being in the base, in the workspace layer or its enabled packs, or in a project layer or its enabled packs (the folder's own project for a folder of a project, any project for a folder of the workspace), flume check SHALL report the folder once, naming it and saying that a workflow needs a workflow.md.

#### Scenario: A folder that is no workflow  {#s-3191}
*Verification*: **executable**
- **GIVEN** a workspace workflows/review holding only workflow.yaml, a project web whose pack holds only workflows/audit/instructions/plan.md, and a project docs with workflows/audit/workflow.md
- **WHEN** flume check is run
- **THEN** it exits with code 1, naming the folder review and the folder in web's pack once each and saying a workflow needs a workflow.md, and reports nothing about docs

#### Scenario: A folder that overlays part of a workflow is not reported  {#s-98e6}
*Verification*: **executable**
- **GIVEN** a project web whose workflows/light folder holds only a template, and a workspace workflows/review holding only instructions for the step draft, whose workflow.md and workflow.yaml are in the project web
- **WHEN** flume check is run
- **THEN** it exits with code 0 and reports nothing

### Requirement: The old workflow files are reported  {#r-e382}
When a layer folder or pack folder of the flume root holds a file workflow.md or workflows/NAME.md, the forms flume had before, flume SHALL NOT read it, and flume check SHALL report it, naming where it belongs.

#### Scenario: A file in the old form  {#s-4115}
*Verification*: **executable**
- **GIVEN** a workspace workflow.md and a project pack's workflows/light.md
- **WHEN** flume check is run and an agent claims a task
- **THEN** the claim prints neither file's text, and check exits with code 1 naming both and their new paths

### Requirement: flume.yaml chooses the workflow  {#r-13ce}
flume SHALL read from flume.yaml the key workflows of the workspace and the key workflows of each project of projects, each holding a list of workflow names under the key default and a map from a kind (feature, bug, chore, docs or research) to one workflow name under the key kinds; a project's default list replaces the workspace's, and a project's entry in kinds replaces the workspace's for that kind only. A task that gets its workflow (workflow spec, r-fbea) SHALL get the first there is of: the workflow chosen for the task (workflow spec), the workflow kinds names for its kind (its project's, else the workspace's), the first name of the default list that applies to its project, and standard.

*Intent*: i-0818, i-6c44, i-c1be

#### Scenario: A project follows light  {#s-3343}
*Verification*: **executable**
- **GIVEN** a workspace with orientation and workspace text, and a flume.yaml whose project web has workflows default light
- **WHEN** flume prime is run for web and for no project, and an agent claims a task of web and one of no project
- **THEN** the claim in web prints light's text and none of standard's, the other claim prints standard's text, and both primes hold the orientation and workspace text

#### Scenario: The workspace's choice, replaced by a project  {#s-a0b4}
*Verification*: **executable**
- **GIVEN** a flume.yaml choosing none for the workspace and standard then light for project web
- **WHEN** an agent claims a task of no project and one of web
- **THEN** the first claim prints none's text and the second standard's

#### Scenario: Another workflow by configuration alone  {#s-d868}
*Verification*: **executable**
- **GIVEN** a project with a default workflow, and two new tasks, one of them claimed
- **WHEN** only flume.yaml is changed, to another shipped workflow, and the other task is claimed
- **THEN** the other task follows the new default and the first keeps its workflow

#### Scenario: A workflow for one kind  {#s-2d91}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose project web has the default standard and, in kinds, light for bug, with no workflow file in the flume root
- **WHEN** an agent claims a docs task and a bug of web
- **THEN** the docs task follows standard, the bug follows light, and flume check reports nothing

#### Scenario: The workspace's kind before the project's default  {#s-4b6e}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace names none for research, and whose project web names only the default light
- **WHEN** an agent claims a research task and a feature of web
- **THEN** the research task follows none and the feature light

#### Scenario: The project's kind before the workspace's  {#s-6618}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace names none for research and light for bug, and whose project web names light for research
- **WHEN** an agent claims a research task and a bug of web, and a research task of project docs
- **THEN** the research task of web follows light, the bug of web light (the workspace's), and the research task of docs none

#### Scenario: No workflow named for a kind  {#s-fd1b}
*Verification*: **executable**
- **GIVEN** a flume.yaml with the default light and no kinds
- **WHEN** an agent claims a task of each of the five kinds
- **THEN** every one follows light

### Requirement: A bad choice is reported  {#r-e91c}
When a name in the default list or in kinds of a workflows entry of flume.yaml is not a workflow of that workspace or project, kinds names a kind that does not exist or epic (which has no workflow), or the entry is not of the form of r-13ce, flume check SHALL report flume.yaml with the entry, for a kind that does not exist also naming the kinds there are. Claiming or assigning a task that has no workflow yet, and none chosen for it, SHALL be refused with that message on standard error, nothing on standard output and exit code 1, the task staying as it is, when the name it would follow is no workflow, or when an entry that applies to its project has a wrong kind or is not of the form; a name it would not follow SHALL NOT stop it. flume prime and flume agent SHALL work as without the mistake.

*Intent*: i-6c44, i-0818

#### Scenario: Check flags an unknown name  {#s-34e2}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace default is standard then bogus, and whose project web has the default nothing
- **WHEN** flume check is run, flume prime for web, and an agent claims a task of no project and one of web
- **THEN** check exits with code 1 naming bogus and nothing, prime exits with code 0, the first claim succeeds, and the second exits with code 1 naming nothing, prints nothing on standard output and leaves the task with no holder

#### Scenario: A malformed entry  {#s-50ee}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workflows default is a single name, not a list
- **WHEN** flume check and flume prime are run, and an agent claims a task
- **THEN** check and the claim exit with code 1 and name flume.yaml and workflows.default, and prime exits with code 0

#### Scenario: Wrong kinds and names are reported  {#s-d4f1}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace names light for bugs and for epic and nothing for docs, and whose project web names x for bug
- **WHEN** flume check is run
- **THEN** it exits with code 1 and reports workflows.kinds.bugs and workflows.kinds.epic, the first with the five kinds, workflows.kinds.docs, and projects.web.workflows.kinds.bug

#### Scenario: A wrong name stops only its own kind  {#s-ffc6}
*Verification*: **executable**
- **GIVEN** a flume.yaml that names x, which is no workflow, for bug
- **WHEN** an agent claims a bug and a feature
- **THEN** the first exits with code 1 naming x, prints nothing on standard output and leaves the bug with no holder, and the second succeeds

#### Scenario: A wrong kind stops every task the entry applies to  {#s-bb8a}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose project web names light for bugs, whose project docs has a list as its kinds, and whose project api has no workflows
- **WHEN** an agent claims a feature of each
- **THEN** the first two exit with code 1 naming the entry and the third succeeds

#### Scenario: A chosen workflow needs no kinds  {#s-b500}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose kinds is a list, and a task for which the workflow light is chosen
- **WHEN** an agent claims the task
- **THEN** it follows light

### Requirement: Showing the workflows  {#r-4fa0}
When flume workflow (or flume workflow show with no NAME) is run in a workspace, with or without the daemon, flume SHALL print for the current project (cli spec) a list (cli spec, r-cafd) with the columns NAME, CHOICE and DESCRIPTION of every available workflow, CHOICE being default for the first name of the default list, listed for its other names and empty otherwise, and, only when kinds names a workflow for some kind, a column KINDS after CHOICE with the kinds each workflow is named for, separated by a comma and a space; a name in the default list or in kinds that is no workflow SHALL have a row that says so; with --json it SHALL print one object holding project (null for the workspace), workflows (the default list and the kinds that apply, kinds being empty when there are none) and available (name and description of each).

#### Scenario: The choice and the available workflows  {#s-4d4c}
*Verification*: **executable**
- **GIVEN** a workspace with its own workflows/review/workflow.md and a flume.yaml choosing light then review for project web
- **WHEN** flume workflow --project web, the same with --json, and flume workflow with no project are run
- **THEN** web marks light default and review listed, the JSON names project web, that default list, no kinds, and standard, light, none and review as available, the last marks standard default, and neither list has a column KINDS

#### Scenario: The workflow of each kind  {#s-0501}
*Verification*: **executable**
- **GIVEN** a flume.yaml whose workspace names light for bug and none for research, and whose project web names light for docs and x, which is no workflow, for chore
- **WHEN** flume workflow --project web is run, also with --json
- **THEN** the column KINDS has bug, docs for light and research for none, x has a row saying that there is no such workflow, and the JSON has the four kinds with their workflows

### Requirement: Showing one workflow's text  {#r-bc5c}
When flume workflow show NAME is run in a workspace, with or without the daemon, flume SHALL print the text of the workflow NAME merged for the current project (cli spec), whether or not the project follows it, each section preceded by the file it came from as --layers prints a document; with --json it SHALL print the sections as flume guide NAME --layers --json does. The help of the command and flume help layers SHALL say that it is for writing and checking workflows and that an agent gets its workflow with its task.

*Intent*: i-2c86, i-6c44, i-4223

#### Scenario: A changed workflow that is not the default  {#s-bf22}
*Verification*: **executable**
- **GIVEN** a project web that replaces one section of light, a flume.yaml that chooses standard, and no daemon
- **WHEN** flume workflow show light is run with --project web, also with --json, and with no project
- **THEN** the first prints light's text with the changed section, each section after the file it came from, the JSON holds the same sections with the same files, and the last prints the shipped section

#### Scenario: What the command is for  {#s-2bd8}
*Verification*: **executable**
- **GIVEN** any folder
- **WHEN** flume workflow show --help and flume help layers are run
- **THEN** each says that the command is for writing and checking workflows and that an agent gets its workflow with its task

### Requirement: Showing one step or one template of a workflow  {#r-f5d4}
When flume workflow show NAME is run with --step STEP, flume SHALL print only the instructions of that step, and with --template PART only the template the workflow NAME uses for that part (its own when a layer has one, else the shared one), merged and marked with their files as the workflow's text is, also with --json. If NAME is not a workflow of the project (the message names those there are), STEP is not a step of it (the message names its steps) or has no instructions, no layer has a template for PART, both options are given, or either is given without NAME, then flume SHALL print nothing on standard output, say which on standard error and exit with code 1.

*Intent*: i-2c86, i-891f

#### Scenario: Only one step  {#s-a11e}
*Verification*: **executable**
- **GIVEN** a project web that adds to the instructions of the step code of light, and a flume.yaml that chooses standard
- **WHEN** flume workflow show light --step code is run for web, also with --json
- **THEN** it prints the merged instructions of that step with the file of each section, and neither the workflow's text nor another step's

#### Scenario: Only one template  {#s-85db}
*Verification*: **executable**
- **GIVEN** a flume.yaml that chooses standard, and shared workspace templates for body and notes
- **WHEN** flume workflow show light --template body and then --template notes are run
- **THEN** the first prints light's own template and the second the shared one, each with the file it came from

#### Scenario: Refused requests to show a workflow  {#s-981d}
*Verification*: **executable**
- **GIVEN** a workflow review with a step draft that has instructions and a step ship that has none
- **WHEN** flume workflow show is run for a name that is no workflow, a step review does not have, the step ship, a part with no template, with both options, and with each option but no name
- **THEN** each exits with code 1 and prints nothing on standard output, the first naming the workflows there are and the second the steps of review

### Requirement: A workflow declares its steps  {#r-f3ed}
flume SHALL read the steps of the workflow NAME from the files workflows/NAME/workflow.yaml of the layers, which hold the key steps: a map from step name (a plain name) to the step's needs (a list of the steps immediately before it) and writes (a list of the parts it writes), each empty when left out. The files SHALL layer key by key, so the steps of a higher layer replace the whole map of the layers below. A workflow with no steps is text only. flume check SHALL report a workflow.yaml that is not of this form, naming the file.

*Intent*: i-891f, i-91b1, i-2c86

#### Scenario: A workflow of its own, with steps and a branch  {#s-f22a}
*Verification*: **executable**
- **GIVEN** a workspace workflow review whose workflow.yaml declares steps flume does not ship, two of them needing the same earlier step and one needing both, each with instructions
- **WHEN** flume check is run
- **THEN** it exits with code 0 and reports nothing

#### Scenario: A project replaces the steps  {#s-d5d4}
*Verification*: **executable**
- **GIVEN** a workspace workflow with the steps draft and ship and instructions for both, and a project web whose workflow.yaml for it declares only the step ship
- **WHEN** flume check is run
- **THEN** it exits with code 0, the instructions for draft being no mistake

#### Scenario: A workflow.yaml not in the form  {#s-1663}
*Verification*: **executable**
- **GIVEN** workflow.yaml files that are not YAML, have an unknown key, have steps that are a list, have a step with an unknown key and have needs that is not a list
- **WHEN** flume check is run
- **THEN** it exits with code 1 and names each file with what is wrong

### Requirement: Check reports mistakes in the steps  {#r-ef56}
When flume check is run, it SHALL report, for every workflow of the workspace and of each project: a step in needs that the workflow does not have; steps that need each other in a circle; a step with no instructions/STEP.md in any layer of the workflow's folder; and a file instructions/STEP.md for a step the workflow does not have. It SHALL NOT report an instructions file of a layer below the one whose steps replaced the map.

*Intent*: i-891f, i-91b1

#### Scenario: A step that needs one that is not there, and a circle  {#s-72c9}
*Verification*: **executable**
- **GIVEN** a workflow where a step needs nothing by a name that is no step, and two steps need each other
- **WHEN** flume check is run
- **THEN** it exits with code 1, naming the missing step and both steps of the circle

#### Scenario: Instructions missing and instructions for no step  {#s-c3dc}
*Verification*: **executable**
- **GIVEN** a workflow with a step that has no instructions file, and an instructions file for a step it does not have
- **WHEN** flume check is run
- **THEN** it exits with code 1, naming the step with no instructions and the file of no step

#### Scenario: Instructions and workflow templates layer by heading  {#s-446d}
*Verification*: **executable**
- **GIVEN** a workspace workflow with instructions and a template, and a project's instructions and template for it that each have a heading matching nothing below
- **WHEN** flume check is run
- **THEN** it exits with code 1, naming both project files and their lines
