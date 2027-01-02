# Task files

A task is a folder holding task.yaml (its fields), body.md (the ask), comments.md (the comments) and, once written, design.md, spec.md and plan.md (see the workflow spec). The folder it sits in is its state. This spec covers the folder layout, the files, the IDs and the check that verifies them. Tickets: fl-47b8, fl-3pfa.

In this spec the flume root is the folder named by the dir key of flume.yaml at the top of the tasks repository (flume, or . for the repository top itself); flume uses flume when there is no flume.yaml. Where a command finds the flume root and the workspace from any folder (the sibling project repo, the workspace folder or a subfolder of either) is the requirement "The flume root is found the same way from any folder" (r-6728) and "Every command finds the same workspace" (r-dd10) in the cli spec. The tasks repository root is called the project root below.

Assumptions (recorded on fl-47b8 and fl-3pfa): the unit is a task; a project's task folders are in projects/PROJECT/tasks (open) and projects/PROJECT/archive/tasks (resolved) of the flume root, and those of no project in tasks and archive/tasks (fl-rpz9); the names of tasks are computed from their fields and never read back, except the ID; every file with fields is flat YAML; a change of the format ships with a migration (see the migrations spec), and the layout before migrations (one Markdown file per task with front matter) is not read; an area is at most 10 characters, a slug 20, and an epic's slug 10; IDs have no project prefix (YAGNI); kinds are feature, bug, chore, docs, research and epic; a task at a step has the fields workflow, step and complete (the workflow spec), which are optional, so they need no migration.

## Requirements

### Requirement: A task is a folder in a state folder  {#r-94ad}
Each task SHALL be one folder, holding the files task.yaml and body.md, and comments.md once a comment exists. The folder SHALL be in projects/PROJECT/tasks of the flume root when the task is open and has a project, projects/PROJECT/archive/tasks when it is resolved and has a project, and tasks or archive/tasks when it has none. Flume SHALL read the tasks in all these places, whatever the projects that flume.yaml lists and whatever the folders are named.

#### Scenario: A new task lands in open  {#s-75e6}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task titled Fix the login redirect is created
- **THEN** exactly one folder exists in flume/tasks, it holds task.yaml and body.md, and none exists in flume/archive/tasks

#### Scenario: Tasks at the top of the repository  {#s-daad}
*Verification*: **executable**
- **GIVEN** a tasks repository whose flume.yaml says dir: .
- **WHEN** a task is created
- **THEN** its folder is in tasks at the top of the repository, and not in a folder named flume

#### Scenario: Each project has its own task folders  {#s-0286}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task with project web and a task with no project are created, and both are resolved
- **THEN** they were in flume/projects/web/tasks and flume/tasks, and are now in flume/projects/web/archive/tasks and flume/archive/tasks, and listing all tasks gives both

#### Scenario: A folder in another place is still read  {#s-f7ff}
*Verification*: **executable**
- **GIVEN** an open task with project web whose folder, named old-name- and its ID, was put in flume/tasks by a merge of an older branch
- **WHEN** all tasks are listed
- **THEN** the task is in the list, with its project

### Requirement: The folder name is the area, the epic, the slug and the ID  {#r-d046}
A task's folder SHALL be named area-slug-id, or area-epic-slug-id when its parent is an epic, where epic is that epic's slug; an epic's folder SHALL be named area-slug-_epic-id. An area SHALL be one word of 1 to 10 lowercase ASCII letters and digits; a slug SHALL be words of lowercase ASCII letters and digits joined by single hyphens, at most 20 characters, and at most 10 for an epic. A given area or slug that breaks this SHALL be refused with the rule in the message, never corrected.

#### Scenario: Names sort by area and epic  {#s-627e}
*Verification*: **executable**
- **GIVEN** an epic with area boxes and slug looks
- **WHEN** a task with slug distinct is created in it, and a task with area boxes and slug go-to-code and no parent
- **THEN** the folders are named boxes-looks-_epic-, boxes-looks-distinct- and boxes-go-to-code-, each followed by the ID

#### Scenario: Bad areas and slugs are refused  {#s-48d5}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** tasks are created with the areas Boxes, go-to, abcdefghijk and empty, with the slugs Two, a--b, -a and one of 21 characters, and an epic with a slug of 11 characters
- **THEN** each is refused naming the rule, and no folder is written

### Requirement: A task has an area  {#r-9ecd}
When a task is created with no area and no parent, flume SHALL refuse it and write nothing; the message SHALL be at most two lines and hold the command to run with the title and --area, and the areas in use by the tasks of that project, open or resolved, or say that there are none yet. A task whose parent is an epic SHALL have the epic's area: without a given area it gets that one, and another one SHALL be refused naming the epic.

#### Scenario: No area  {#s-119e}
*Verification*: **executable**
- **GIVEN** a project web with tasks in the areas boxes and ranges, a task in the area other with no project, and an empty project api
- **WHEN** a task titled Fix it is created in web and one in api, both with no area and no parent
- **THEN** both are refused and no folder is written; the first message holds flume task new, Fix it, --area, boxes and ranges and not other, and the second says no areas are in use yet

#### Scenario: The epic gives the area  {#s-a272}
*Verification*: **executable**
- **GIVEN** an epic with the area boxes
- **WHEN** tasks are created in it with no area, with the area boxes and with the area ranges
- **THEN** the first two have area boxes in task.yaml, and the third is refused naming the epic and boxes

### Requirement: The slug comes from the title  {#r-50b9}
When a task is created without a slug, flume SHALL take it from the title: accents taken off letters, apostrophes dropped, lowercase, the words being the runs of ASCII letters and digits; words longer than the limit are skipped, and the first words that fit the limit together are joined by hyphens, never a part of a word; when nothing is left the slug SHALL be task.

#### Scenario: Punctuation and case  {#s-de2d}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task titled  Login page: drops the redirect (SSO)!  is created with the area web
- **THEN** its folder name starts with web-login-page-drops-the- and then a 4 character ID

#### Scenario: A long title is not cut in a word  {#s-e99a}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** tasks are created titled Internationalization of everything, An unreasonably-long-single-word, and an epic titled Authentication overhaul
- **THEN** the slugs are internationalization, an-unreasonably-long and overhaul

#### Scenario: Letters outside ASCII  {#s-7844}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** tasks are created whose titles are Cafe and Uber written with accents, Don't cut, and a title in Japanese letters
- **THEN** the slugs are cafe-uber, dont-cut and task

### Requirement: The ID is four characters from a fixed alphabet  {#r-24f3}
Every task ID SHALL be 4 characters from the alphabet abcdefghjkmnpqrstuvwxyz23456789 (lowercase letters and digits without i, l, o, 0 and 1), and the ID xxxx, and the ID back (which flume task step reads as a command), SHALL never be given to a task.

#### Scenario: A new ID is well formed  {#s-7ceb}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** 50 tasks are created
- **THEN** every ID is 4 characters, each in the alphabet, and none is xxxx or back

### Requirement: A new ID is unique among open and resolved tasks  {#r-d0f5}
When a task is created, flume SHALL give it an ID that no open or resolved task in the project has, and an ID SHALL never change or be reused.

#### Scenario: IDs of resolved tasks stay taken  {#s-96f3}
*Verification*: **executable**
- **GIVEN** 200 tasks created and all resolved
- **WHEN** 200 more tasks are created
- **THEN** all 400 IDs are different

### Requirement: The folder name changes only with the fields it is made of  {#r-a0da}
When a task's title changes or the task is resolved or reopened, flume SHALL keep the folder name unchanged, apart from the place it sits in. When its area, slug, parent or project is set, or its kind changes to or from epic (a started task cannot become one, r-a18f in workflow.md), flume SHALL give the folder the name and the place that its fields give, also when the value is the one it has, adding a missing slug from the title; when an epic's folder is named, flume SHALL do the same for every task whose parent it is, open and resolved, in whatever project, giving them the epic's area. The ID SHALL never change. Setting an area other than the epic's on a task in an epic SHALL be refused, naming the epic; a task that leaves an epic SHALL keep its area.

#### Scenario: Retitle keeps the name  {#s-b4b4}
*Verification*: **executable**
- **GIVEN** an open task with the title Old title
- **WHEN** its title is changed to Brand new title
- **THEN** the folder name is the same as before and the title line in task.yaml reads Brand new title

#### Scenario: Area and slug rename the folder  {#s-95f6}
*Verification*: **executable**
- **GIVEN** an open task with area misc and slug old
- **WHEN** its area is set to boxes, and then its slug to legend
- **THEN** the folder name ends as boxes-legend- and the ID, task.yaml has both values, and there is no other folder

#### Scenario: A task moves between epics and out  {#s-a160}
*Verification*: **executable**
- **GIVEN** the epics looks and speed in the areas boxes and runs, and a task with slug legend in looks
- **WHEN** its parent is set to speed, then its area to boxes, and then its parent is cleared
- **THEN** the folder is named runs-speed-legend-, the area is refused naming the epic speed, and at the end the folder is named runs-legend- with area runs

#### Scenario: An epic renames its tasks  {#s-d469}
*Verification*: **executable**
- **GIVEN** an epic with slug looks and area boxes, with an open task in project web and a resolved one with no project
- **WHEN** its slug is set to view, and then its area to maps
- **THEN** both tasks keep their places and their own slugs, their names start with maps-view-, and their area is maps

#### Scenario: An epic is renamed as a whole or not at all  {#s-2fcf}
*Verification*: **executable**
- **GIVEN** an epic with two tasks, where the new folder name of the second task is taken by another folder
- **WHEN** the epic's slug is changed
- **THEN** it is refused naming the folder in the way, and every file and folder is as before

#### Scenario: A project change moves the folder  {#s-a228}
*Verification*: **executable**
- **GIVEN** a task with project web
- **WHEN** its project is set to api, then cleared, and then set to ../x
- **THEN** the folder is in flume/projects/api/tasks and then in flume/tasks with the same name, and the last is refused

#### Scenario: Kind to and from epic  {#s-4de5}
*Verification*: **executable**
- **GIVEN** a task with slug long-slug-name and a task with slug short
- **WHEN** the kind of each is set to epic, and that of the second then to chore
- **THEN** the first is refused as its slug is over 10 characters, the second is named with short-_epic- and then with short-

### Requirement: Links follow a rename  {#r-bdbf}
When flume renames a task's folder, it SHALL rewrite the links to it in roadmap.md and in the Markdown files of every task, open and resolved, in the same commit: in each wiki link, also an embedded one and also in code, each part of the target between slashes that is the old name becomes the new name, and every other byte of the file, such as a folder before it, a heading or a label after it and the line ends, stays the same. It SHALL NOT change other files or other kinds of links. When roadmap.md or a file of another task needs a rewrite and has uncommitted changes, flume SHALL refuse the rename, name the file, and change nothing.

#### Scenario: Every form of link  {#s-b267}
*Verification*: **executable**
- **GIVEN** a task old-name and an ID, and a roadmap and a resolved task whose body holds links to it alone, with a label, with a heading, with a part after a slash, with a folder before it, embedded, with an escaped bar in a table and in a code fence, plus a Markdown link with the name, the name in plain text, and a link to a name that only starts the same
- **WHEN** the task's slug is changed
- **THEN** each wiki link to the task has the new name and is otherwise the same, and the rest of both files is byte for byte as before, also where it is not UTF-8

#### Scenario: A file with uncommitted changes  {#s-4532}
*Verification*: **executable**
- **GIVEN** a roadmap with a link to a task and an uncommitted line added by hand
- **WHEN** the task's slug is changed, and then again after the roadmap is committed
- **THEN** the first is refused naming roadmap.md and changes nothing, and the second gives the link the new name

### Requirement: task.yaml holds the task's fields  {#r-770c}
A task folder's task.yaml SHALL be a flat YAML mapping with these fields: id, title, kind, area, slug, created (a date, YYYY-MM-DD, UTC), and optionally owner, assignee, asked_for, asked_by, asked_at (a UTC timestamp), asked_question, asked_document, asked_headings (a list) and asked_sha256 (the request of a lent task: the workflow spec, r-6400), agent, chosen_workflow (only before the task starts), workflow, workflow_from (task or kind; absent when the workflow is the default), step and complete (see the workflow spec), project (the name of the project the task belongs to), parent, blocked_by (a list of IDs), related (a list of IDs) resolved (a UTC timestamp, YYYY-MM-DDTHH:MM:SSZ) and resolution (done or dropped), where resolved and resolution are present only on a resolved task (a field flume does not use is ignored: the workflow spec); the state of a task is the folder it sits in and is not a field. flume SHALL write every task ID in it (in id, parent, blocked_by and related) in double quotes, and any other text that YAML 1.2 (its core schema) would read as a number, true, false or null in quotes too; an ID without quotes, such as one typed by hand, SHALL be read as the same ID.

#### Scenario: A new task has only the minimal fields  {#s-3f1d}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task titled Add a roadmap with kind feature and area docs is created on 2026-11-20 UTC
- **THEN** its task.yaml has id equal to the ID in the folder name, title Add a roadmap, kind feature, area docs, slug add-a-roadmap, no phase and no resolution and created 2026-11-20
- **THEN** its task.yaml has no resolved field

#### Scenario: IDs in front matter are bare  {#s-9e99}
*Verification*: **executable**
- **GIVEN** an open epic with ID q3rp
- **WHEN** a task is created with parent q3rp
- **THEN** its task.yaml has parent "q3rp", in double quotes, not a link and not a path

#### Scenario: Every ID is in double quotes  {#s-9611}
*Verification*: **executable**
- **GIVEN** an open epic with ID 3e45 and two open tasks with IDs 6646 and k7tm
- **WHEN** a task is created with parent 3e45, blocked by 6646 and 3e45 and related to k7tm
- **THEN** each ID in its id, parent, blocked_by and related is in double quotes, and a reader of YAML 1.2 that knows nothing of flume reads each as text

#### Scenario: Titles that YAML would misread  {#s-94d2}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** tasks are created with the titles 3.10, 1e3, true, null, yes and Add a roadmap
- **THEN** the titles 3.10, 1e3, true and null are in quotes in task.yaml, the titles yes and Add a roadmap and every created date are not, and a reader of YAML 1.2 that knows nothing of flume reads each title as text

#### Scenario: An ID typed without quotes  {#s-e2a2}
*Verification*: **executable**
- **GIVEN** a task.yaml with comments whose id 3e45 and whose blocked_by ID 6646 were typed without quotes
- **WHEN** the task is read, and then its title is changed
- **THEN** it is read with the IDs 3e45 and 6646, and after the change both are in double quotes and the other fields and the comments are as before

#### Scenario: A task with a project  {#s-ed18}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task is created with project backend
- **THEN** its task.yaml has project backend, and a task created with no project has no project field

### Requirement: The kind is one of a fixed list  {#r-673b}
A task's kind SHALL be one of feature, bug, chore, docs, research or epic.

#### Scenario: An unknown kind is refused  {#s-ad67}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task is created with kind idea
- **THEN** the task is refused naming the allowed kinds and no file is written

### Requirement: Resolving moves the folder and stamps the time  {#r-c30e}
When a task is resolved, flume SHALL move its folder from tasks to archive/tasks of the same project (or of none), set resolution to done (or dropped when it is resolved as dropped) and set resolved to the current UTC time in task.yaml; when a task is reopened, flume SHALL move it back and remove the resolved and resolution fields; flume SHALL write only task.yaml (never body.md or comments.md) and SHALL move every other file in the folder along with it unchanged.

#### Scenario: Resolve then reopen  {#s-8719}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** it is resolved, and then reopened
- **THEN** after the first step the folder is in archive/tasks with resolution done and a resolved timestamp, and after the second it is in tasks with no resolved and no resolution field

### Requirement: A parent is an epic and an epic has no parent  {#r-d671}
A task's parent, when present, SHALL be the ID of an epic, and a task of kind epic SHALL have no parent.

#### Scenario: A parent must be an epic  {#s-a614}
*Verification*: **executable**
- **GIVEN** an open task of kind feature with ID k7tm
- **WHEN** a task is created with parent k7tm
- **THEN** the task is refused saying the parent is not an epic

### Requirement: The body is free text  {#r-0aca}
body.md SHALL hold the ask as free Markdown with no front matter, that flume keeps as written apart from the title heading of the requirement on retitling; a new task's body.md SHALL be the line "# <title>", an empty line and then the text given at creation, or the heading "## The ask" followed by an empty line when none or a blank one is given; a given text that already starts with an H1 heading SHALL be written as it is, with nothing added.

#### Scenario: Default body  {#s-3437}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task is created with no body
- **THEN** body.md is the line # followed by the title, a blank line, the line ## The ask and a blank line

#### Scenario: A given body gets the title heading  {#s-6e1c}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task titled Fix it is created with the body Details here
- **THEN** body.md is the line # Fix it, a blank line and Details here

#### Scenario: A given body with its own H1  {#s-336d}
*Verification*: **executable**
- **GIVEN** a project with no tasks
- **WHEN** a task titled Fix it is created with a body starting with the line # My heading
- **THEN** body.md is that body as given, and # Fix it is not in it

### Requirement: Retitling follows the body's heading  {#r-0621}
When a task's title is changed and body.md starts with an H1 heading that is the old title, flume SHALL change that heading to the new title and nothing else in body.md; otherwise flume SHALL leave body.md unchanged.

#### Scenario: The heading is the title  {#s-6ff2}
*Verification*: **executable**
- **GIVEN** an open task titled Old title with the default body
- **WHEN** its title is changed to New title
- **THEN** body.md starts with the line # New title and the rest is unchanged

#### Scenario: The heading is something else  {#s-36db}
*Verification*: **executable**
- **GIVEN** an open task whose body.md starts with the line # My heading
- **WHEN** its title is changed to New title
- **THEN** body.md is unchanged

### Requirement: Comments go in comments.md  {#r-7090}
When a comment is added to a task, flume SHALL append it to comments.md in the task folder (creating the file when missing), newest last, a new comments.md starting with the line "# Comments" and a blank line, each comment being a line "## <time>, <author>", a blank line and the text as given, separated from the one before by a blank line (comments written as "### <time>, <author>" lines remain valid and are kept as they are), where time is the local time with its UTC offset to the minute (as in 2026-11-17 14:05 -05:00), and flume SHALL NOT change task.yaml or body.md.

#### Scenario: First and second comment  {#s-1c69}
*Verification*: **executable**
- **GIVEN** an open task with the default body
- **WHEN** a comment First by scout and then a comment Second by remus are added
- **THEN** comments.md starts with the line # Comments and a blank line, and holds a header line starting with ## and ending in ", scout" and First, then a header line ending in ", remus" and Second, and the header time matches the form 2026-11-17 14:05 -05:00
- **THEN** body.md is unchanged

#### Scenario: An older comments.md  {#s-de7ce}
*Verification*: **executable**
- **GIVEN** an open task whose comments.md holds one comment under a ### header line and no H1
- **WHEN** a comment is added
- **THEN** the old text is unchanged at the start of the file, followed by a blank line and the new comment under a ## header line

#### Scenario: Other files stay and travel  {#s-b2c3}
*Verification*: **executable**
- **GIVEN** an open task whose folder also holds a file notes.csv that flume did not write
- **WHEN** a comment is added and the task is resolved
- **THEN** notes.csv is unchanged and is in the folder under resolved, with body.md unchanged

### Requirement: A task link names the file stem  {#r-c5a3}
When a task body links to another task, the link SHALL be a wiki link by the task folder name without any path, as in [[web-login-redirect-k7tm]] or with a label after a vertical bar.

#### Scenario: Link stays valid after a move  {#s-fa81}
*Verification*: **executable**
- **GIVEN** task A whose body links to task B by file stem, and flume check passing
- **WHEN** task B is resolved
- **THEN** flume check still passes

### Requirement: Wiki links in task files are not checked  {#r-a3f0}
flume SHALL NOT check what a wiki link in any file of a task folder names, so such a link is never a problem and never makes flume refuse a change. Links in roadmap.md are checked as the roadmap spec says.

#### Scenario: A new task with a related task and a link to no task  {#s-182b}
*Verification*: **executable**
- **GIVEN** an open task and a body file linking to [[some-other-page]]
- **WHEN** flume task new is run with that body file and --related naming the task
- **THEN** it exits with code 0 and the new task holds the link as written

#### Scenario: A new blocked task with a link to no task  {#s-b875}
*Verification*: **executable**
- **GIVEN** an open task and a body file linking to [[some-other-page]]
- **WHEN** flume task new is run with that body file and --blocked-by naming the task
- **THEN** it exits with code 0 and the new task holds the link as written

#### Scenario: Check with links to no task  {#s-3fc3}
*Verification*: **executable**
- **GIVEN** an open task whose body.md, comments.md and another Markdown file link to [[some-other-page]], in plain text and in a code span
- **WHEN** flume check runs
- **THEN** it prints no problems and exits with code 0

### Requirement: Check reports every problem in the task files  {#r-9fcb}
When flume check runs, it SHALL examine every task folder, of every project and of none, and report each problem as a line holding the folder path and a message, covering: task.yaml or body.md missing or task.yaml not parsable; a required field (id, title, kind, created) missing; an ID not well formed; an ID in task.yaml that differs from the ID in the folder name; an area or slug that is missing or breaks the rules; an area other than the epic's; a folder whose name or place is not what its fields give (for these the message holds the flume task update command that corrects it); a project that is not a plain folder name; two folders with the same ID; a kind not in the list; a resolved or resolution field on an open task; a resolved task with no resolved field or no resolution field; a resolution other than done or dropped; a parent, blocked_by or related ID that names no task; a parent that is not an epic; an ID in id, parent, blocked_by or related that is not in double quotes (one problem for each of these fields, naming it); and a task with an assignee, no owner and no asked_for (an older form, such as one a merge of an older branch brought in; the message says to add the owner).

#### Scenario: A clean project  {#s-5496}
*Verification*: **executable**
- **GIVEN** three tasks made by flume, one resolved
- **WHEN** flume check runs
- **THEN** it prints no problems and exits with code 0

#### Scenario: A hand edit breaks the ID  {#s-d5a6}
*Verification*: **executable**
- **GIVEN** an open task whose task.yaml id is changed by hand to zzzz
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints a line with that folder path saying the id differs from the folder name

#### Scenario: Duplicate IDs  {#s-b0d8}
*Verification*: **executable**
- **GIVEN** a folder in open and a folder in resolved whose names end in the same 4 character ID
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints a problem for both folders

#### Scenario: A broken reference  {#s-b427}
*Verification*: **executable**
- **GIVEN** an open task with blocked_by naming an ID that no task has and a body linking to [[no-such-task-abcd]]
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints one problem, for the blocked_by ID, and none for the link

#### Scenario: Wrong folder  {#s-a4c6}
*Verification*: **executable**
- **GIVEN** a folder in tasks whose task.yaml has a resolved field
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints a problem for that folder

#### Scenario: Resolution disagrees with the folder  {#s-da82}
*Verification*: **executable**
- **GIVEN** an open task whose task.yaml has resolution done added by hand, a resolved task with no resolution, and a resolved task with resolution maybe
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints one problem for each of the three folders naming the resolution

#### Scenario: IDs without double quotes  {#s-8749}
*Verification*: **executable**
- **GIVEN** a task whose task.yaml has its id and two IDs in blocked_by without quotes, and another task
- **WHEN** flume check and flume task show of the first are run, and the title of the other task is changed
- **THEN** flume check exits with code 1 and prints two problems for the first folder, one naming id and one naming blocked_by, and the other two commands succeed

#### Scenario: A task in an older form  {#s-a7b8}
*Verification*: **executable**
- **GIVEN** a tasks repository in the current form and a task whose task.yaml has assignee scout and neither owner nor asked_for
- **WHEN** flume check and flume task show --json are run
- **THEN** flume check exits with code 1 and prints one problem for that folder saying it has no owner, and the JSON has an empty owner

#### Scenario: A folder from an older branch  {#s-bc70}
*Verification*: **executable**
- **GIVEN** a task with project web, no area and no slug in flume/tasks under the name an-old-long-name- and its ID, and a task in the right form whose folder was renamed by hand
- **WHEN** flume check runs, the command that each problem names is run with the area web, and flume check runs again
- **THEN** the first check prints one problem for each of the two folders, and after the commands the second prints none, with the first folder in flume/projects/web/tasks

### Requirement: Check also reports file names and dependency cycles  {#r-43e7}
When flume check runs, it SHALL report a folder name that does not end in a hyphen and a well formed 4 character ID, and each task that is blocked, directly or through other tasks, by itself.

#### Scenario: A bad file name  {#s-cb3b}
*Verification*: **executable**
- **GIVEN** an open task folder named Bad Name
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints a problem for that folder

#### Scenario: A dependency cycle  {#s-258c}
*Verification*: **executable**
- **GIVEN** two open tasks that each name the other in blocked_by
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints a problem for each of the two folders

### Requirement: Check reports bad headings in task files  {#r-f68f}
Every Markdown file flume composes SHALL have exactly one H1 heading, at the top (after any front matter), and no heading more than one level deeper than the one before it. When flume check runs, it SHALL report, as a line holding the folder path, the file name and a message, each body.md and comments.md that has no H1, has more than one, or skips a heading level (a file with no H1 is reported only for that); lines in code fences and HTML comments are not headings; flume SHALL NOT rewrite the file, and SHALL NOT refuse another change because of these problems.

#### Scenario: Bad headings  {#s-ab87}
*Verification*: **executable**
- **GIVEN** a task whose body.md has no H1, one whose body.md has two H1s, and one whose comments.md has an H1 followed by a ### heading
- **WHEN** flume check runs
- **THEN** it exits with code 1 and prints one line for each, naming the file and saying no H1, more than one H1 or skips a heading level, and the files are unchanged

#### Scenario: Headings in code are text  {#s-5503}
*Verification*: **executable**
- **GIVEN** a task whose body.md has one H1 and a code fence holding the line # not a heading
- **WHEN** flume check runs
- **THEN** it prints no problems and exits with code 0

#### Scenario: A bad body does not block a link  {#s-f9b0}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** a task is created with the body ### Deep that is related to the first
- **THEN** the task is created

#### Scenario: Files shipped with flume  {#s-b1b9}
*Verification*: **executable**
- **GIVEN** the built-in layer files, workflows and packs
- **WHEN** their headings are examined
- **THEN** each has exactly one H1 at the top and no skipped level

### Requirement: flume.yaml lists the projects  {#r-686f}
flume.yaml MAY hold projects, mapping each project's name (its folder in the workspace) to a set of fields: url (the git URL; optional, a project without one is set up by hand) and branch (optional; without it the repository's own default branch). The check SHALL report, as a problem naming flume.yaml, each project name that is not a valid folder name; it SHALL NOT report a project for having no url.

#### Scenario: A project without a url  {#s-a386}
*Verification*: **executable**
- **GIVEN** a tasks repository whose flume.yaml lists a project backend with only a branch
- **WHEN** flume check is run
- **THEN** it prints no problem for backend and the exit code is 0

#### Scenario: A bad project name  {#s-7873}
*Verification*: **executable**
- **GIVEN** a tasks repository whose flume.yaml lists a project named a/b with a url
- **WHEN** flume check is run
- **THEN** one problem line names flume.yaml and a/b and the exit code is 1

### Requirement: Check reports bad handover notes  {#r-900c}

When flume check runs, it SHALL report, naming the file, each handover note (agents/<agent>/handover.md of the flume root) whose front matter is missing or unparsable, whose agent differs from the folder name, whose written is not an ISO 8601 UTC time, which has no machine, or whose read is neither empty nor an ISO 8601 UTC time.

#### Scenario: Bad front matter  {#s-61f0}

*Verification*: **executable**

- **GIVEN** a note for alpha with no front matter, a note for beta whose read is soon, and a good note for gamma
- **WHEN** flume check runs
- **THEN** problems name the files of alpha and beta and none names gamma
