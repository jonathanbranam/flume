# Daemon HTTP API

The daemon is the only writer of task files. It serves JSON over HTTP on the local machine. Ticket: fl-47b8.

Assumptions (recorded on fl-47b8): paths start with /api; requests with a body and all responses are JSON (UTF-8); an error response has the status code and a body {"error": "<message>"}; there is no login for a local request because the daemon listens on 127.0.0.1 only (what else may reach it, through the human's own proxy, only reads, after a login when one is set, and answers a request that waits on the human, only after a login: documents spec) (a work-sandbox rule: localhost works); one daemon serves one task root, the tasks repository whose flume.yaml names the flume root (a git repository in the workspace or a separate task repository); the daemon commits each change there (advisor note on fl-47b8); it also pushes that repository, and only that one, by itself (push spec); installing a pack pushes nothing. A task object has the fields id, title, kind, state (open or resolved), project (null when none), created, resolved (null when open), resolution (done or dropped; null when open), parent (null when none), blocked_by, related, blocked_by_resolved (the blocked_by entries that name a resolved task), assignee (empty when none), owner (empty when none), asked_for (empty when the task is not lent), agent (empty when none), parts (the names of the parts the task has), name (the task folder's name, which a wiki link uses), path (the task folder, relative to the project root), body (body.md as stored), comments (comments.md as stored, empty when none) and fields (task.yaml as stored). A list omits body, comments and fields.

## Requirements

### Requirement: Ask and return are POST requests  {#r-bc93}
When POST /api/tasks/{id}/ask is requested with assignee and for (required), details (optional), document (optional, a part), headings (optional, a list of strings), standalone (optional, true or false) and actor (optional, the agent making the request), and when POST /api/tasks/{id}/return is requested with one of result and consent (a string, as RESULT and --consent TEXT of the command), answer (approved, approved-with-comments or comments, as --answer of the command; with approved both result and consent may be left out) and actor (optional), the daemon SHALL apply the rules of the workflow spec (r-6400 and r-da49), answer 200 with the task object and make the change, the comment and the history lines one commit; a request the rules refuse, or that lacks a required field, has one of another type, has both result and consent, another answer, both document and standalone true, or headings and no document, SHALL answer 400 and change nothing; an unknown task SHALL answer 404. Ticket: fl-jde4, 64pz, ze2a.

#### Scenario: Ask and return over the API  {#s-7531}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout
- **WHEN** POST ask is requested with actor scout, assignee rook and for review, then POST ask with actor rook again, then POST return with actor rook and no result, then with result done, and POST ask for an unknown task
- **THEN** the statuses are 200, 400, 400, 200 and 404, the task ends with assignee scout and no asked_for, and the git history gained exactly two commits

#### Scenario: Ask about a document over the API  {#s-aceb}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout with a design
- **WHEN** POST ask is requested with actor scout, assignee human, for decision and details, and with no document and no standalone, a document that is not a string, headings that are not a list of strings, a standalone that is not true or false, document and standalone together, headings alone, and then with document design and a heading of it
- **THEN** all but the last answer 400 and change nothing, and the last answers 200 with the task object, whose request names the document and the heading

#### Scenario: Return with consent over the API  {#s-baa3}
*Verification*: **executable**
- **GIVEN** a running daemon and a task owned by scout and lent to human for decision
- **WHEN** POST return is requested with actor scout and neither result nor consent, with both, with a consent that is not a string, with a result alone, with a consent alone, and then with a consent and answer approved
- **THEN** the first five answer 400 and change nothing, and the last answers 200 with the task object, whose assignee is scout, and is one commit

### Requirement: The daemon listens on the local machine only  {#r-ac1d}
The daemon SHALL accept connections only on the loopback address 127.0.0.1.

#### Scenario: Not reachable from other addresses  {#s-92a8}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** a connection is made to the machine's non-loopback address on the daemon's port
- **THEN** the connection is refused

### Requirement: Browser requests from other sites are refused  {#r-5e1b}
When a request's Host header is not 127.0.0.1 or localhost with the daemon's port (the host of the workspace's ui_url may read the documents, log in and out and, when logged in, answer a request that waits on the human, and nothing else: documents spec), or a POST, PATCH or DELETE request carries an Origin header other than http://127.0.0.1 or http://localhost with the daemon's port, the daemon SHALL answer 403 with an error body and change nothing. A request with no Origin header (the command line client) SHALL be served as usual, but for an answer from the page (POST /api/waiting/{id}/answer), which needs the Origin of flume's own page on this computer too.

#### Scenario: Foreign Host refused  {#s-7c20}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/status is requested with the Host header evil.example
- **THEN** the status is 403 and the body has an error message

#### Scenario: Foreign Origin on a write refused  {#s-d4a9}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/tasks is requested with the Origin header http://evil.example and a valid title
- **THEN** the status is 403, the body has an error message and no task exists

#### Scenario: Request without Origin accepted  {#s-0b63}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/tasks is requested with no Origin header and a valid title
- **THEN** the status is 201

### Requirement: The login's addresses on this computer  {#r-95aa}

To a local request the daemon SHALL answer GET /api/login and POST /api/logout with 200 and {"logged_in": false}, and change nothing, whatever the login is: this computer has none. Other methods SHALL answer 405. Both addresses SHALL answer also when the files of the tasks repo are not in the form this flume reads. What they answer to the host of ui_url is in the documents spec.

*Intent*: i-af3e

#### Scenario: Asked on this computer  {#s-7852}

*Verification*: **executable**

- **GIVEN** a login, a device that is logged in, and a tasks repo in an older form
- **WHEN** GET /api/login, POST /api/logout and the other method of each are requested on this computer
- **THEN** the first two answer 200 with logged_in false, the others 405, and the device is still logged in

### Requirement: Status reports project and version  {#r-95db}
When GET /api/status is requested, the daemon SHALL answer 200 with the fields version (the Flume release number), commit (the git commit, recorded when the daemon started) and root (the absolute path of the project root). When the daemon serves a workspace, the reply also has push, how pushing the tasks repo stands (push spec).

#### Scenario: Status  {#s-b4ce}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/status is requested
- **THEN** the status is 200 and the body has a non-empty version and commit and the project root as root

### Requirement: Create a task  {#r-4b3f}
When POST /api/tasks is requested with title (required), kind (default feature), project (optional name), area and slug (per the task-files spec: area is required without a parent, slug is optional), parent (optional), blocked_by (optional list of task IDs), related (optional list of task IDs), body (optional), assignee (optional name, which holds the task from the start as POST /api/tasks/{id}/assign leaves it), workflow (optional, the workflow chosen for the task: the workflow spec) and actor (optional, the agent making the request), the daemon SHALL create the task per the task-files spec, with the links in the same task.yaml, and answer 201 with the task object; an assignee SHALL follow the same name rule and, when actor equals the assignee, the same project rule as assign (the workflow spec, r-ee06). For an invalid request, including a blocked_by or related entry that names no task, or an assignee refused by those rules, it SHALL answer 400 and write and commit nothing. A create with an assignee SHALL append a create line and then an assign line to the task's history, in one commit.

#### Scenario: Create  {#s-301e}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/tasks is requested with title Fix redirect and kind bug
- **THEN** the status is 201, the body has a 4 character id, state open, kind bug, and the folder at path exists

#### Scenario: Missing title  {#s-ec04}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/tasks is requested with kind bug and no title
- **THEN** the status is 400, the body has an error message, and no task folder is written

#### Scenario: Unknown kind  {#s-89d3}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/tasks is requested with title X and kind idea
- **THEN** the status is 400 and no task folder is written

#### Scenario: Create held by a name  {#s-ad8d2}
*Verification*: **executable**
- **GIVEN** a running daemon with its git history counted
- **WHEN** POST /api/tasks is requested with title Import and assignee scout
- **THEN** the status is 201, the body has assignee scout and agent scout, the history of the task holds a create line and then an assign line with field assignee, from empty and to scout, and the git history gained exactly one commit

#### Scenario: Create with a bad assignee  {#s-cce9}
*Verification*: **executable**
- **GIVEN** a running daemon with its git history counted
- **WHEN** POST /api/tasks is requested with title Import and assignee two words, then with title Import and assignee 7
- **THEN** both requests answer 400, no task folder is written and the git history gained no commit

### Requirement: Read a task  {#r-0645}
When GET /api/tasks/{id} is requested, the daemon SHALL answer 200 with the task object, which holds area and slug (empty when the task has none) and workflow, step (empty when it has none) and complete (a list), request (what a lent task asks for, null for one that is not lent: the workflow spec) and follows: null where flume task show has no line follows: (cli spec), else an object with workflow, from (task, kind or default), started (true or false) and, when the workflow cannot be worked out, problem, workflow and from then being empty, finding it among the open and resolved tasks of every project and of none, and 404 when no task has that ID.

#### Scenario: Read a resolved task  {#s-34d3}
*Verification*: **executable**
- **GIVEN** a resolved task with ID k7tm
- **WHEN** GET /api/tasks/k7tm is requested
- **THEN** the status is 200 and state is resolved, resolved is a timestamp and resolution is done

#### Scenario: Unknown ID  {#s-063c}
*Verification*: **executable**
- **GIVEN** a running daemon and no task abcd
- **WHEN** GET /api/tasks/abcd is requested
- **THEN** the status is 404 and the body has an error message

#### Scenario: The workflow a task follows, over HTTP  {#s-ec12}
*Verification*: **executable**
- **GIVEN** a task with a chosen workflow and an epic
- **WHEN** each is requested with GET, the task again once it is assigned, and then the list of tasks
- **THEN** follows holds the workflow, from task and started, first false and then true, is null for the epic, and is in no task of the list

### Requirement: List tasks  {#r-b71d}
When GET /api/tasks is requested, the daemon SHALL answer 200 with a list of task objects without the fields body and follows, ordered by created date and then ID, keeping only tasks that match the optional query parameters state (open, resolved or all; default open), kind, area, parent and blocked_by (an ID: the tasks that list it in blocked_by).

#### Scenario: List with filters  {#s-a3ca}
*Verification*: **executable**
- **GIVEN** an epic, two children of it, one other open task and one resolved task
- **WHEN** GET /api/tasks?parent= with the epic's ID is requested, and then GET /api/tasks?state=all
- **THEN** the first list holds exactly the two children and the second holds all five tasks

#### Scenario: Bad state value  {#s-1711}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/tasks?state=sideways is requested
- **THEN** the status is 400

### Requirement: Update a task  {#r-8f5d}
When PATCH /api/tasks/{id} is requested with an object of fields to set (title, kind, area, slug, project, parent, blocked_by, related), the daemon SHALL apply them all or none per the task-files spec and answer 200 with the task object; a null value clears project, parent, blocked_by or related; workflow, with no other field but consent in the request, sets the workflow chosen for the task (null removes the choice) or, once it has started, changes its workflow, consent being the human's words and the agent the one of the X-Flume-Agent header, as the workflow spec says for flume task update; a request that changes nothing SHALL answer 200 and commit nothing; an unknown field or a value that breaks a rule SHALL answer 400, and an unknown task 404, with the files unchanged.

#### Scenario: Retitle  {#s-7abb}
*Verification*: **executable**
- **GIVEN** an open task k7tm
- **WHEN** PATCH /api/tasks/k7tm is requested with title New title
- **THEN** the status is 200, the title is New title, and the path is unchanged

#### Scenario: All or none  {#s-90c8}
*Verification*: **executable**
- **GIVEN** an open task k7tm titled Old
- **WHEN** PATCH /api/tasks/k7tm is requested with title New and kind idea
- **THEN** the status is 400 and the title is still Old

#### Scenario: Area, slug and project  {#s-e912}
*Verification*: **executable**
- **GIVEN** an open task with area misc
- **WHEN** PATCH /api/tasks/{id} is requested with area web, slug login and project backend, and GET /api/tasks?area=web and ?area=misc are then requested
- **THEN** the status is 200, the object has the three values and the new name and path, the first list holds the task and the second is empty

#### Scenario: An update that changes nothing  {#s-fe22}
*Verification*: **executable**
- **GIVEN** an open task titled Same and a clean working tree
- **WHEN** PATCH /api/tasks/{id} is requested with title Same
- **THEN** the status is 200, no new commit exists and the working tree is clean

#### Scenario: Choose and change the workflow  {#s-88b4}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** a task is created with workflow, its choice is changed and removed with PATCH, and, once it is assigned, its workflow is changed with an agent's header, without and with consent
- **THEN** each change is one commit, and the one without consent answers 400, as does workflow together with title, and consent without workflow

### Requirement: Add a comment  {#r-c1a0}
When POST /api/tasks/{id}/comments is requested with text and an optional author, the daemon SHALL add the text as a comment per the task-files spec, with the author given or, when it is missing or empty, the operating system user name of the daemon, and answer 200 with the task object; an empty text SHALL answer 400 and an unknown task 404.

#### Scenario: Comment  {#s-adcc}
*Verification*: **executable**
- **GIVEN** an open task with the default body
- **WHEN** POST /api/tasks/{id}/comments is requested with text Found the cause and author scout
- **THEN** the status is 200 and comments holds a header line ending in ", scout", a blank line and Found the cause

### Requirement: Close and reopen  {#r-17ac}
When POST /api/tasks/{id}/close or POST /api/tasks/{id}/reopen is requested, the daemon SHALL change the state per the task-files spec and answer 200 with the task object; close with a body holding dropped (a non-empty reason, and optionally author) SHALL resolve the task as dropped and add the reason as a comment, and an empty reason SHALL answer 400 with nothing changed; close with a body holding consent (a string, the human's words) SHALL do as flume task close --consent does for the actor of the X-Flume-Agent header (human without it), in one commit, and a consent that is not a string, comes with dropped or is given where none is needed SHALL answer 400 with nothing changed; closing a resolved task or reopening an open one SHALL answer 409 with nothing changed, and an unknown task 404. The reply to a close SHALL also hold blocks (the IDs of the open tasks that still list the closed task in blocked_by) and unblocked; a close with unblock true SHALL remove the closed task from the blocked_by of each such task in the same commit and name them in unblocked, with blocks empty; an unblock that is not true or false SHALL answer 400 with nothing changed.

#### Scenario: Close twice  {#s-3131}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** POST /api/tasks/{id}/close is requested twice
- **THEN** the first status is 200 with state resolved and the second is 409

#### Scenario: Close as dropped  {#s-510a}
*Verification*: **executable**
- **GIVEN** an open task
- **WHEN** POST /api/tasks/{id}/close is requested with dropped Duplicate of abcd
- **THEN** the status is 200, state is resolved, resolution is dropped and comments holds Duplicate of abcd; and a close with an empty dropped answers 400 and leaves the task open

#### Scenario: Close with consent  {#s-6cf9}
*Verification*: **executable**
- **GIVEN** a running daemon, a task with steps left, one that has not started and one whose project does not have its workflow
- **WHEN** POST /api/tasks/{id}/close is requested as scout for the first with no consent, with a number, with a text and dropped, and with a text and an unblock that is not true or false, for the second with a text, for the third with no consent, and then for the first with a text
- **THEN** the first answers 409, the next five 400, all with nothing changed, and the last 200 with state resolved, in one commit, with a comment by scout

#### Scenario: Close with unblock  {#s-07f6}
*Verification*: **executable**
- **GIVEN** an open task A and an open task B with blocked_by A
- **WHEN** GET /api/tasks?blocked_by= with A's ID is requested, then POST /api/tasks/{id}/close for A with unblock true
- **THEN** the list holds exactly B, the close answers 200 with unblocked holding B and blocks empty, and B has an empty blocked_by

### Requirement: An epic with an open child does not close  {#r-d1da}
If POST /api/tasks/{id}/close is requested for an epic that has an open child, then the daemon SHALL answer 409 with nothing changed and an error that names the ID of each open child and says to close each one first.

#### Scenario: Close an epic over the API  {#s-a354}
*Verification*: **executable**
- **GIVEN** an open epic with one open child
- **WHEN** POST /api/tasks/{id}/close is requested for the epic, then for the child, then for the epic again
- **THEN** the first status is 409 with an error naming the child, the epic still open, and the other two are 200

### Requirement: Check  {#r-024a}
When GET /api/check is requested, the daemon SHALL answer 200 with ok (true when there are no problems) and problems (a list of objects with path and message), per the check in the task-files spec.

#### Scenario: Check finds a problem  {#s-9f87}
*Verification*: **executable**
- **GIVEN** a task file whose id differs from its file name
- **WHEN** GET /api/check is requested
- **THEN** the status is 200, ok is false, and problems has an entry with that file's path

### Requirement: Read the roadmap through the daemon  {#r-3bf6}
When GET /api/roadmap is requested, the daemon SHALL answer 200 with sections, a list of objects with heading and entries, where each entry has link (the file name stem), label (the text after the bar, or null), note (the text after the link on the item, or null), and either the task's id, title and state (open or resolved) or state null when no task has that file name; when the roadmap file does not exist it SHALL answer 404 with an error message.

#### Scenario: Entries carry task state  {#s-b25e}
*Verification*: **executable**
- **GIVEN** a roadmap listing an open task, a resolved task and a link to no task
- **WHEN** GET /api/roadmap is requested
- **THEN** the status is 200 and the entries have state open, resolved and null, and the first two have the task's id and title

#### Scenario: No roadmap file  {#s-5c0d}
*Verification*: **executable**
- **GIVEN** a running daemon and no roadmap.md in the flume root
- **WHEN** GET /api/roadmap is requested
- **THEN** the status is 404 and the body has an error message

### Requirement: Prime text from the flume root  {#r-216d}
When GET /api/prime is requested with the optional query parameters project and role, the daemon SHALL answer 200 with an object holding parts, an object with orientation (the merged orientation.md), workspace (the merged workspace.md), project (the merged project.md, "" with no project) and role (the merged roles/ROLE.md, "" with no role), merged as the layers spec says with placeholders left as written, each "" when its document has nothing under its H1; text, the non-empty parts in that order separated by a blank line; and first_prompt, the text under the H1 of the merged first-prompt.md. A role with no file in any layer (base, packs, workspace or project) SHALL answer 404 with the error no role ROLE (flume agent roles lists the roles). A project or role that is not one plain name (letters, digits, dots, hyphens and underscores, starting with a letter or digit) SHALL answer 400 with an error message, and a merge error in one of these documents SHALL answer 422 with an error message holding every such error's file, line and heading.

#### Scenario: Layers in order  {#s-1581}
*Verification*: **executable**
- **GIVEN** a flume root with workspace/workspace.md holding SPACE, projects/web/project.md adding WEB, workspace/roles/worker.md holding ROLE, projects/web/roles/worker.md appending WEBROLE and workspace/workflows/standard/workflow.md adding FLOW
- **WHEN** GET /api/prime is requested with project web and role worker
- **THEN** the status is 200, parts.workspace holds SPACE, parts.project is the built-in project document with WEB added, parts.role holds ROLE then WEBROLE, parts.orientation is the built-in orientation, there is no parts.workflow, text joins the parts in the order orientation, workspace, project, role and does not hold FLOW, and first_prompt is the built-in first prompt

#### Scenario: Missing files are skipped  {#s-3fa0}
*Verification*: **executable**
- **GIVEN** a flume root with no layered files
- **WHEN** GET /api/prime is requested with no role
- **THEN** the status is 200, parts.orientation is the built-in document, parts.workspace, parts.project and parts.role are empty, there is no parts.workflow and text is the orientation

#### Scenario: A role with no file  {#s-6a1d}
*Verification*: **executable**
- **GIVEN** a flume root with no layered files
- **WHEN** GET /api/prime is requested with role worker
- **THEN** the status is 404 and the error is no role worker (flume agent roles lists the roles)

#### Scenario: A broken layer  {#s-0f6e}
*Verification*: **executable**
- **GIVEN** a flume root whose workspace/workspace.md has a heading Nope that matches nothing
- **WHEN** GET /api/prime is requested
- **THEN** the status is 422 and the error names flume/workspace/workspace.md, the line and the heading

#### Scenario: A path-like name is refused  {#s-f8c8}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/prime is requested with role ../x
- **THEN** the status is 400 and the body has an error message

### Requirement: Guides  {#r-eee6}
When GET /api/prime is requested, the daemon SHALL also answer in the object a list guides with one object per guide available to the project (those of workspace/guides and, when project is given, projects/PROJECT/guides, a project's guide taking the place of the workspace one of the same name in the list) holding name and description, ordered by name; a guide whose front matter is missing, unparsable, has a name differing from the file name or no description is left out. When GET /api/guides/NAME is requested with the optional query parameter project, the daemon SHALL answer 200 with an object holding name, description and body (the text after the front matter, the project's guide merged into the workspace one as the layers spec says; the other fields those of the project's guide if its file exists, else the workspace guide); 404 with an error message when neither file exists; 400 with an error message when the guide's front matter is missing or unparsable or when NAME or project is not one plain name; 422 when its text has a merge error.

#### Scenario: Prime lists guides  {#s-000f}
*Verification*: **executable**
- **GIVEN** a flume root with workspace/guides/deploy.md (description Ship it, stage key build), projects/web/guides/deploy.md (description Ship web) and workspace/guides/bad.md with no front matter
- **WHEN** GET /api/prime is requested with project web, then GET /api/prime with no project
- **THEN** the status is 200 and guides holds one guide, deploy, with description Ship web and no stage key; the second answer holds deploy with description Ship it and no stage key

#### Scenario: Read a guide  {#s-e610}
*Verification*: **executable**
- **GIVEN** a flume root with workspace/guides/deploy.md holding front matter and a heading Deploy with STEPS, and no guide for project web
- **WHEN** GET /api/guides/deploy is requested with project web
- **THEN** the status is 200 and body is the heading and STEPS and name is deploy

#### Scenario: Unknown or broken guide  {#s-b6e2}
*Verification*: **executable**
- **GIVEN** a flume root with workspace/guides/bad.md with no front matter
- **WHEN** GET /api/guides/nope and GET /api/guides/bad are requested
- **THEN** the first answers 404 and the second 400, each with an error message


### Requirement: Stop  {#r-23b5}
When POST /api/stop is requested, the daemon SHALL answer 200 and then exit, and a later request to its address SHALL fail to connect.

#### Scenario: Stop  {#s-0e75}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** POST /api/stop is requested, then GET /api/status
- **THEN** the first answers 200 and the second cannot connect

### Requirement: Unknown paths and methods  {#r-6fed}
When a request names a path the daemon does not serve, it SHALL answer 404, and when it uses a method the path does not accept, 405, each with an error body.

#### Scenario: Unknown path  {#s-3377}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/nothing is requested
- **THEN** the status is 404 and the body has an error message

#### Scenario: Wrong method  {#s-5d0e}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** DELETE /api/status is requested
- **THEN** the status is 405 and the body has an error message

### Requirement: Concurrent writes do not lose changes  {#r-89c2}
When several create or update requests arrive at the same time, the daemon SHALL apply every one, and each created task SHALL get a different ID.

#### Scenario: Ten creates at once  {#s-3304}
*Verification*: **executable**
- **GIVEN** a running daemon with no tasks
- **WHEN** ten POST /api/tasks requests are sent at the same time
- **THEN** all ten answer 201 with different IDs and ten folders exist in open

### Requirement: Each change is one commit  {#r-a89d}
When a request creates or changes a task (create, update, comment, assign, write or remove a part, plan done or skip, close, reopen), the daemon SHALL commit the changed files in the git repository of the task root as one commit whose message names the task ID and the change, and SHALL NOT push in the request (push spec). A rename is one commit of the old and new folders and the files whose links changed. When the commit of a rename fails, the error SHALL name every changed path that is not committed; flume does not commit them later.

#### Scenario: A create commits  {#s-1c86}
*Verification*: **executable**
- **GIVEN** a running daemon whose task root is a git repository with a clean working tree
- **WHEN** POST /api/tasks is requested with title Fix redirect
- **THEN** the repository has one new commit that holds only the new task folder, its message contains the task ID, and the working tree is clean

#### Scenario: A create with links is one commit  {#s-fc8d}
*Verification*: **executable**
- **GIVEN** open tasks k7tm and q3rp and a clean working tree
- **WHEN** POST /api/tasks is requested with title Follow up, blocked_by k7tm and related q3rp
- **THEN** exactly one new commit exists, it holds only the new task folder, the task has blocked_by k7tm and related q3rp, and the working tree is clean

#### Scenario: A create with an unknown link writes nothing  {#s-88ac}
*Verification*: **executable**
- **GIVEN** a clean working tree and no task zzzz
- **WHEN** POST /api/tasks is requested with title Follow up and blocked_by zzzz
- **THEN** the status is 400, no new commit exists, and the working tree is clean

#### Scenario: A close commits both paths  {#s-9a4e}
*Verification*: **executable**
- **GIVEN** an open task and a clean working tree
- **WHEN** POST /api/tasks/{id}/close is requested
- **THEN** one new commit exists, it removes the folder from open and adds it to resolved, and the working tree is clean

#### Scenario: A comment and an update commit  {#s-6f12}
*Verification*: **executable**
- **GIVEN** an open task and a clean working tree
- **WHEN** a comment is added and then the title is changed
- **THEN** two new commits exist, each message contains the task ID, each holds only that task folder, and the working tree is clean

#### Scenario: A rename is one commit  {#s-60f4}
*Verification*: **executable**
- **GIVEN** an epic with two tasks, a third task and a roadmap that link to them, an uncommitted file in the third task's folder, and a file that git ignores in the epic's folder
- **WHEN** PATCH /api/tasks/{id} is requested for the epic with a new slug
- **THEN** one new commit exists with the three old and new folders, the roadmap and the third task's body; the uncommitted file is still uncommitted, and the ignored one is in the new folder and not committed

#### Scenario: The commit of a rename fails  {#s-7470}
*Verification*: **executable**
- **GIVEN** a task that the roadmap links to, and a git hook that refuses every commit
- **WHEN** PATCH /api/tasks/{id} is requested with a new slug, and again after the hook is removed
- **THEN** the first answers 500 naming the old folder, the new folder and roadmap.md; the second answers 200 and commits the new folder, and the old folder's removal and the roadmap's new link stay uncommitted

#### Scenario: Closing a task that git never had  {#s-909b}
*Verification*: **executable**
- **GIVEN** a task folder written by hand and not committed
- **WHEN** POST /api/tasks/{id}/close is requested
- **THEN** the status is 200, and one commit holds the folder in archive/tasks

### Requirement: A change to a task is recorded whole, or not at all  {#r-c528}
When a request changes a task and the change cannot be written or committed, the daemon SHALL put back every file and folder it wrote, and git's index for them, as they were before the request, also where they had changes that were not committed then; SHALL notify no agent; and SHALL answer 500 with the error "nothing was changed: " and the reason, in git's words when git gave it. The same request SHALL be taken once the cause is gone. When the commit fails as another git command holds a lock in the repository, or has made a commit or written git's index meanwhile, the daemon SHALL first try again for about a second, and then fail; any other failure of git, such as a hook that refuses, is not tried again. When the commit of another git command has the whole change, the change is recorded: the request succeeds as always, without a commit of its own. What somebody else wrote SHALL never be undone or removed: a file that holds neither what the daemon wrote nor what was there before stays, and so does a folder with somebody's file in it. When something could not be put back, the error SHALL be "the change was not recorded, and these files could not be put back. Mend them by hand:", a line for each path, and the reason; when the folder of a closed or reopened task cannot go back, as its old place is taken, nothing of the change is undone and every path of it is named. A rename follows the requirement "Each change is one commit" instead when its commit fails; one that fails before its commit, and a change of project that moves the folder and leaves its name, are put back. A return of a task that is lent to the human has words of its own (the workflow spec). An agent that was started with a task stays started. Ticket: m2fg.

#### Scenario: A change that cannot be committed leaves nothing behind  {#s-1db6}
*Verification*: **executable**
- **GIVEN** a running daemon, tasks with an open edit in a document and a file that git does not track, agents that hold them, and a git hook that refuses every commit
- **WHEN** a task is created, changed, commented on, assigned, asked for and returned, its workflow is chosen and changed, a document of it is written and removed, a plan item is marked, a step is completed, sent back and put by the human, the last step is completed, and it is closed (also dropped, and with unblock) and reopened, each by a request of its own
- **THEN** each answers 500 with an error that says that nothing was changed and gives the hook's words; and after each every file, the git status, git's index, the commits and the notifications of every agent are as before

#### Scenario: The command can be given again  {#s-fedb}
*Verification*: **executable**
- **GIVEN** one of these requests that failed as the hook refused the commit
- **WHEN** the hook is removed and the same request is sent again
- **THEN** it succeeds, there is one new commit, and each agent that the change concerns has one new notification of it

#### Scenario: Another git command is at work for a moment  {#s-c911}
*Verification*: **executable**
- **GIVEN** a running daemon and a lock on git's index that goes after less than half a second
- **WHEN** flume task comment is run
- **THEN** the exit code is 0, and there is one new commit, with the comment

#### Scenario: Another git command commits the change  {#s-5ad8}
*Verification*: **executable**
- **GIVEN** a running daemon, a task held by an agent, and another git command that, while the daemon commits, makes a commit of all that is staged
- **WHEN** POST /api/tasks/{id}/comments is requested
- **THEN** the status is 200, the comment is in the files and in the one new commit, which is the other command's, git status shows no change, and the agent has one new notification

#### Scenario: Another git command commits something else  {#s-515a}
*Verification*: **executable**
- **GIVEN** a running daemon, a task held by an agent, and another git command that makes a commit without the change while the daemon commits
- **WHEN** POST /api/tasks/{id}/comments is requested
- **THEN** the status is 200, there are two new commits, the last one with the comment, git status shows no change, and the agent has one new notification

#### Scenario: Another git command does not end  {#s-1a98}
*Verification*: **executable**
- **GIVEN** a running daemon and a lock on git's index that stays
- **WHEN** flume task comment is run
- **THEN** it exits with code 1 in less than 5 seconds, standard error says that nothing was changed and names the lock, and every file and the commits are as before

#### Scenario: An edit by hand survives  {#s-13a2}
*Verification*: **executable**
- **GIVEN** a document of a task that somebody edited and did not commit, and a git hook that refuses every commit
- **WHEN** flume task comment is run for the task, and then flume task write for this document
- **THEN** both exit with code 1, the document holds the edit letter for letter, and git still shows it as not committed

#### Scenario: The files cannot be put back  {#s-9860}
*Verification*: **executable**
- **GIVEN** a git hook that refuses the commit and puts a folder in the place of the task's comments
- **WHEN** flume task comment is run
- **THEN** it exits with code 1, standard error says that the change was not recorded, names the file of the comments and no other, and gives the hook's words, and the task's other files are as before

#### Scenario: The old place of a closed task is taken  {#s-1708}
*Verification*: **executable**
- **GIVEN** a git hook that refuses the commit and saves a file where the folder of the closed task was
- **WHEN** POST /api/tasks/{id}/close is requested
- **THEN** the status is 500, the error names the old folder, the new folder and the files that were written in it, and the task is still whole in the new folder

#### Scenario: A change of project that moves the folder  {#s-3bf5}
*Verification*: **executable**
- **GIVEN** a task of no project, and a git hook that refuses every commit
- **WHEN** PATCH /api/tasks/{id} is requested with a project, and again after the hook is removed
- **THEN** the first answers 500 and says that nothing was changed, and the folder is at its old place with every file as before; the second answers 200, and one new commit moves the folder

#### Scenario: A rename that fails before its commit  {#s-631a}
*Verification*: **executable**
- **GIVEN** an epic with a task whose folder cannot be moved
- **WHEN** PATCH /api/tasks/{id} is requested for the epic with a new slug
- **THEN** the status is 500, the error says that nothing was changed, and every folder and file is as before

#### Scenario: An agent is started with a task that cannot be assigned  {#s-15b3}
*Verification*: **executable**
- **GIVEN** a workspace whose agents flume manages, an agent alpha that is not running, a task, and a git hook that refuses every commit
- **WHEN** POST /api/agents/alpha/start is requested with the task
- **THEN** the status is 500, the error says that alpha was started, that the task was not assigned to it, and why; the agent's launch command was typed; and the task, its history, git's index and the commits are as before

### Requirement: Workflow endpoints  {#r-a0d8}
The daemon SHALL answer these and commit each change as one commit naming the task: POST /api/tasks/{id}/assign (JSON assignee, optional actor and force; an actor that takes a task held by someone else without force gets 400 and no change); GET, PUT (JSON text) and DELETE /api/tasks/{id}/parts/{part} (400 for a name that is not plain); GET /api/tasks/{id}/plan/next (answers complete, group, text, opening and guides; opening is the opening text of the plan without its comments, and text is that text, a blank line and the group; opening is "" when the plan has none, and both are "" when it is complete (i-9791)), POST /api/tasks/{id}/plan/done (JSON items) and POST /api/tasks/{id}/plan/skip (JSON items and reason); GET /api/templates/{part} with an optional project query (the merged template of the workflow spec, its text empty when no layer has one; 400 for a name that is not plain; 422 for a merge error or a flume.yaml that chooses no usable workflow); and GET /api/tasks takes an assignee query.

#### Scenario: Assign, parts and plan requests  {#s-1122}
*Verification*: **executable**
- **GIVEN** a running daemon and a task
- **WHEN** it is assigned to scout with actor rook and no force, then with force, a plan is written with PUT and marked with plan/done, and the plan is read with plan/next
- **THEN** the first assign answers 200 (nobody held it), a second assign by actor rook for another holder answers 400, the others answer 200, each change is one commit naming the task, and the plan/next answer is complete

#### Scenario: Plan next gives the opening text  {#s-6013}
*Verification*: **executable**
- **GIVEN** a running daemon, a task whose plan has opening text with a comment in it, and a task whose plan has none
- **WHEN** plan/next is requested for each, and for the first again once its plan is complete
- **THEN** opening is the opening text without the comment and text starts with it, then opening is "" and text is the group only, and then opening and text are both ""

#### Scenario: An agent hands its own task to the human  {#s-105f}
*Verification*: **executable**
- **GIVEN** a task assigned to scout
- **WHEN** scout, as AGENT_NAME, assigns it to human without force
- **THEN** the exit code is 0, the assignee is human, and the agent is still scout

#### Scenario: Templates over HTTP  {#s-223e}
*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/templates/design, GET /api/templates/notes and GET /api/templates/.hidden are requested
- **THEN** the first answers 200 with non-empty text, the second 200 with empty text, and the third 400

### Requirement: Handover note endpoints  {#r-691d}

The daemon SHALL answer these and commit each change as one commit naming the agent: GET /api/agents/{name}/handover (answers note, changes nothing, no commit); PUT /api/agents/{name}/handover (JSON body and optional force; 409 with the refusal text of the agent spec, and no change, for an unread note without force; 400 for an empty body); POST /api/agents/{name}/handover/read (sets read, answers note and previous_read; with unread_only true a note already read is not changed); and POST /api/agents/{name}/handover/mark (JSON read true or false, answers changed and note). Reading (GET, or POST .../read) or marking with no note gets 404, a name that is not an allowed agent name 400, and a note with bad front matter 422. DELETE /api/agents/{name}/handover removes the note and answers 200 with removed true and one commit naming the agent, or, with no note, 200 with removed false and no commit.

#### Scenario: Handover over HTTP  {#s-212d}

*Verification*: **executable**

- **GIVEN** a running daemon and no note for alpha
- **WHEN** a note is read, requested with GET, written, written again, requested with GET, read with unread_only twice, read with GET, sent a PATCH, and a note is requested for the name Bad
- **THEN** the answers are 404, 404, 200, 409, 200 with an empty read and no new commit, 200 with an empty previous_read, 200 with no new commit, a GET answer with a read time, 405, and 400; the GETs add no commit

#### Scenario: Handover note removal over HTTP  {#s-669d}

*Verification*: **executable**

- **GIVEN** a running daemon and a note for alpha
- **WHEN** a DELETE is sent for alpha, and then again
- **THEN** the first answers 200 with removed true and adds one commit, and the note file is gone
- **AND** the second answers 200 with removed false and adds no commit

### Requirement: Agent session endpoints  {#r-5e40}

The daemon SHALL answer POST /api/agents/{name}/start, /stop and /restart (the actions of the agent spec's session management). For an agent known to belong to another workspace (the agent spec's requirement "A workspace's daemon acts only on its own agents") they answer 409 with an error naming that workspace, whether or not management is on, and do nothing. Otherwise, without "agents: managed" in the workspace's config they answer 409 with an error saying session management is not enabled and type nothing; for an agent with no entry 404; for a name that is not an allowed agent name 400; for an agent already running (start) or not running (stop) 409; for a running agent whose pane is gone or unknown 409; for a start or restart that is known not to work (the agent spec's requirement "A restart or start that is known not to work is refused") 409 with an error saying why and, for a running agent, that it is still running; for a start of an agent that is being restarted or just being started 409; for a start or restart of an agent that is being ended, and for a restart of one that has been told to end for another restart, 409; for a restart of an agent that is not running when the limit of the agent spec's requirement "A limit on the agents that run" is reached 409, as for a start; for a start when the process check gives no answer 409; each with nothing typed and nothing opened; and so for a stop when the process check gives no answer, and while the agent is just being started. A start, or the launch of a restart, whose saved pane is gone or in use, or that has none, goes to another pane as the agent spec says, in a new window when the request body holds new_window true. Running means the agent's recorded launcher process is alive (the agent spec). Otherwise they answer 200 at once with name and pane (stop and restart also scheduled; the session is told to end after the end of the agent's current turn; for a stop it is false only when the agent was being restarted and did not run any more, so that only the restart was stopped and no session is told to end), and restart also started and asked (true when the agent had no fresh handover note and was asked for one, so the restart waits for it). The /restart body may hold no_handover true, which skips that request. Any other method gets 405.

#### Scenario: Session endpoints  {#s-5e41}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha with a live launcher and a pane
- **WHEN** POST /api/agents/alpha/stop is requested with management off, and then with management on, and POST /api/agents/Bad/stop and GET /api/agents/alpha/stop are requested
- **THEN** the answers are 409, 200, 400 and 405

### Requirement: Agent start places and caps; done  {#r-f8d1}

The daemon SHALL accept in the POST /api/agents/{name}/start body the optional strings task and epic (not both: 400), the task or epic's reference, and ask_pane, the tmux pane of whoever asked, and SHALL place an agent whose own pane cannot be used, or that has none, as the agent spec's requirement "An agent whose own pane cannot be used gets another" says: 409 for a start that is known not to work (that spec's requirement "A restart or start that is known not to work is refused"), before anything is opened or typed and with the task left as it was; 404 for a task that does not exist, 400 for an epic that is not an epic, each before anything is opened or typed; 409 with an error naming the workspace's limit, the agents that hold its places and how to free one when the limit of the agent spec's requirement "A limit on the agents that run" is reached. The daemon SHALL answer POST /api/agents/{name}/done as that spec's requirement "An agent is done" says: 409 for an agent known to belong to another workspace and without "agents: managed", as the other session endpoints, 404 for an agent with no entry, 400 for a name that is not allowed, 409 when the process check gives no answer, so that flume cannot tell whether the agent is running, 409 while the agent is just being started and when it was launched again in that moment, 400 when handover in the body is not a boolean, 200 at once with name, pane, scheduled (false when the agent was not running and was marked at once) and asked (true when the body holds handover true, the agent is running and it has no fresh handover note, so that it is asked for one and ended once the note is there), 405 for any other method.

#### Scenario: Start and done over HTTP  {#s-f8d2}

*Verification*: **executable**

- **GIVEN** a running daemon, management on, a staged agent alpha and an epic
- **WHEN** POST /api/agents/alpha/start is requested with task nope, with epic naming a task that is not an epic, and with both task and epic; POST /api/agents/alpha/done, the same with handover "yes", and POST /api/agents/Bad/done and GET /api/agents/alpha/done are requested; and POST /api/agents/nobody/done
- **THEN** the answers are 404, 400, 400, 200, 400, 400, 405 and 404

### Requirement: Agent context endpoint  {#r-c0d1}

The daemon SHALL answer POST /api/agents/{name}/context with a JSON body holding tokens (a non-negative integer) and optional session (a string) by recording them in the agent's entry (context_tokens, context_updated) and answering 200 with name and tokens. It answers 404 for an agent with no entry, 409 with a one-line error, recording nothing, for an agent that is not known to belong to the daemon's own workspace (the agent spec's requirement "A workspace's daemon acts only on its own agents"), 400 for a name that is not an allowed agent name or a bad body, and 405 for any other method. A request that carries X-Flume-Agent naming an existing agent and X-Flume-Session with a value of only letters, digits, hyphens and underscores SHALL also save that value in the agent's entry as its Claude session (the agent spec's Context from the session transcript requirement); any other value is ignored. The headers X-Flume-Inbox (the address of the session's inbox, percent-encoded) and X-Flume-Claude-Pid (Claude Code's process) are saved as the agent spec's requirement "Claude Code's inbox wakes an agent when switched on" says.

#### Scenario: Context over HTTP  {#s-c0d2}
*Verification*: **executable**
- **GIVEN** a running daemon and an agent alpha of its workspace
- **WHEN** POST /api/agents/alpha/context is requested with tokens 5, with tokens -1, and for nope with tokens 5, POST /api/agents/Bad/context with tokens 5 and GET /api/agents/alpha/context
- **THEN** the answers are 200, 400, 404, 400 and 405

#### Scenario: Context of an agent of another workspace  {#s-6c18}
*Verification*: **executable**
- **GIVEN** the running daemon of workspace two, agent alpha last launched in workspace one, and agent beta whose workspace is not known
- **WHEN** POST /api/agents/alpha/context and POST /api/agents/beta/context are requested from it with tokens 5 and session s1, and flume statusline is run in two as alpha
- **THEN** both answers are 409 and both entries are unchanged
- **AND** flume statusline prints its line and exits with code 0, and alpha's entry holds no context

#### Scenario: Agent endpoints for an agent of another workspace  {#s-f66f}
*Verification*: **executable**
- **GIVEN** the running daemon of workspace two and agent alpha, last launched in workspace one and not running
- **WHEN** POST /api/agents/alpha/start, /stop, /restart and /done are requested from it with management on and then off, and then POST /api/agents/alpha/stage with a prompt, DELETE /api/agents/alpha and DELETE /api/agents/alpha?force=1
- **THEN** every answer is 409 with an error naming workspace one, and alpha's entry is unchanged

### Requirement: Notification endpoints  {#r-dbf3}

The daemon SHALL answer GET /api/agents/{name}/notifications with 200 and name, notifications (those of the agent spec's requirement "Notifications are kept until they are read" that count, oldest first, each with the fields of the file) and start_wait (whether the agent should start its wait), changing nothing. It SHALL answer POST /api/agents/{name}/notifications/read, with a JSON body holding ids (a list of whole numbers), by marking those of the agent's unread notifications read with the time now, and 200 with read (the ids marked) and start_wait; 403, marking none, unless the header X-Flume-Agent is {name}; and 400 for a bad body. Both answer 404 for an agent with no entry, 400 for a name that is not an allowed agent name, 409 for an agent known to belong to another workspace, and 405 for any other method, and work in every form of the task files.

*Intent*: i-ee3f, i-a34d

#### Scenario: Notifications over HTTP  {#s-04bd}

*Verification*: **executable**

- **GIVEN** an agent alpha with an unread notification, and an agent of another workspace
- **WHEN** GET /api/agents/alpha/notifications is requested, then POST .../read with its id as the agent beta, with ids "x" as alpha, and with its id as alpha; and the GET for an agent with no entry, for Bad and for the other workspace's agent, and DELETE
- **THEN** the codes are 200, 403, 400 and 200, then 404, 400, 409 and 405, and the notification is read only after the last POST

### Requirement: The wait endpoint  {#r-9e19}

The daemon SHALL answer GET /api/agents/{name}/notifications/wait with the query id (letters, digits, hyphens and underscores, at most 64; the same each time one command connects again) and started (when that command began, in ms since 1970) by sending the headers of a 200 at once and holding the answer open, with an empty line every minute. To wake the agent it SHALL send the line of the agent spec's requirement "An idle agent is woken only when there is news" and end the answer; so it does, with a line that says why, when the wait is not needed or another takes its place. When the daemon stops, it ends the answer with no line. It answers 403 unless the header X-Flume-Agent is {name}, 400 for a missing or bad id or started, and otherwise as the other notification endpoints.

*Intent*: i-2c94

#### Scenario: A wait over HTTP  {#s-fd0c}

*Verification*: **executable**

- **GIVEN** an agent alpha
- **WHEN** the wait is requested as beta, with no id, with POST, and as alpha; 2 minutes pass; and the daemon is stopped
- **THEN** the codes are 403, 400, 405 and 200, the last answer has sent two empty lines and is then ended with nothing more, and the daemon stops at once

### Requirement: Agent remove endpoint  {#r-97ef}

The daemon SHALL answer DELETE /api/agents/{name} by deleting the agent's entry and its handover note and answering 200 with removed holding the name. Unless the query has force=1, it answers 409 with a one-line error naming force=1 when the agent is live, when its liveness is unknown (the process check could not run) or when it holds an open task, or has the handover note of an open task (the agent spec's requirement "Remove an agent"), naming that task. With or without force=1, it answers 409 with a one-line error naming the other workspace, deleting nothing, for an agent known to belong to another workspace (the agent spec's requirement "A workspace's daemon acts only on its own agents"). It answers 404 for an agent with no entry, 400 for a name that is not an allowed agent name, 405 for any other method, and 500 with a one-line error naming the path when the entry cannot be deleted. Ticket: fl-6wzr.

#### Scenario: Remove over HTTP  {#s-94bb}

*Verification*: **executable**

- **GIVEN** a running daemon, an idle agent beta and an agent alpha with a live launcher
- **WHEN** DELETE /api/agents/alpha, DELETE /api/agents/nope, DELETE /api/agents/Bad, GET /api/agents/alpha, DELETE /api/agents/alpha?force=1 and DELETE /api/agents/beta are requested
- **THEN** the answers are 409, 404, 400, 405, 200 and 200, and neither entry exists afterwards

### Requirement: Agent stage endpoint  {#r-dba5}

The daemon SHALL answer POST /api/agents/{name}/stage, with a JSON body holding optional project, role and model (strings), optional flexible (a boolean: true makes the agent flexible, false makes it keep its place, and without it the entry stays as it is) and either prompt (a non-empty string) or clear true, by creating the agent's entry when it has none (empty pane, created and last_launch now), setting project, role and model when given (an entry keeps the model it has otherwise), and storing the prompt as the entry's staged prompt or, with clear, removing it, and answering 200 with name, project, role and staged (true when a prompt was stored). An entry that holds no folder (the agent was never launched) also gets the daemon's workspace as its workspace. It answers 409 with a one-line error when the agent is known to belong to another workspace (the agent spec's requirement "A workspace's daemon acts only on its own agents"), when it is live or when its liveness is unknown, 400 for a name that is not an allowed agent name or a bad body (neither prompt nor clear, both, a field of the wrong type, an empty prompt), 405 for any other method, and 500 with a one-line error naming the path when the entry cannot be written. Ticket: fl-dbja.

#### Scenario: Stage over HTTP  {#s-dba6}

*Verification*: **executable**

- **GIVEN** a running daemon and an agent alpha with a live launcher
- **WHEN** POST /api/agents/beta/stage is requested with prompt "p" and project "web", with clear true, with an empty body, and POST /api/agents/alpha/stage with prompt "p", POST /api/agents/Bad/stage with prompt "p" and GET /api/agents/beta/stage are requested
- **THEN** the answers are 200 (staged true), 200 (staged false), 400, 409, 400 and 405, and beta's entry holds project web; a request with prompt "p" and model "opus" for beta, then one with prompt "q" and no model, leaves beta's entry holding model opus, and a model that is not a string answers 400

#### Scenario: Stage a flexible agent over HTTP  {#s-b2c0}

*Verification*: **executable**

- **GIVEN** a running daemon
- **WHEN** POST /api/agents/beta/stage is requested with clear true and flexible true, then with no flexible, then with flexible false, and then with flexible "yes"
- **THEN** the answers are 200, 200, 200 and 400, and beta is flexible after the first and the second, and keeps its place after the third and the fourth

### Requirement: Agent prune endpoint  {#r-55ae}

The daemon SHALL answer POST /api/agents/prune, with an optional JSON body holding project (a string; only that project's agents, all when absent or empty), older_than_ms (a non-negative number; only entries last seen at least that long ago) and dry_run (a boolean), by removing every agent of the daemon's own workspace in scope that is not live, holds no open task and has no handover note of an open task (the agent spec's requirement "Prune agents"), and answering 200 with dry_run, names (the agents removed, or that would be) and skipped_unknown (the agents it left alone because their liveness is unknown). Agents of other workspaces, or of no known one, are in neither list, and a daemon with no workspace prunes nothing. It answers 400 for a bad body field and 405 for any other method. Ticket: fl-6wzr.

*Intent*: i-bac7

#### Scenario: Prune over HTTP  {#s-5718}

*Verification*: **executable**

- **GIVEN** a running daemon, and of its workspace an idle agent beta and an agent alpha with a live launcher
- **WHEN** POST /api/agents/prune is requested with dry_run true, with older_than_ms -1, with an empty body, and GET /api/agents/prune is requested
- **THEN** the answers are 200 with names holding beta only and the entry kept, 400, 200 with names holding beta and the entry gone, and 405

### Requirement: Environment result endpoint  {#r-4462}

The daemon SHALL answer POST /api/environment, with a flume doctor result as its JSON body (kind shell or agent, ran_at, flume, claude_code, node, os and checks, each with id, name, status, reason and loses), by writing it as environment/<UTC timestamp>-<kind>.yaml in the tasks repo, committing that file alone, and answering 200 with file. It answers 400 for a body that is not such a result and 405 for any other method. Ticket: fl-hjfb.

#### Scenario: Environment over HTTP  {#s-b2bd}

*Verification*: **executable**

- **GIVEN** a running daemon
- **WHEN** POST /api/environment is requested with a valid agent result, with a body whose checks have a status other than ok, failed, timed out or unknown, and GET /api/environment is requested
- **THEN** the answers are 200 with file naming an environment file that holds the result and is committed, 400 and 405

### Requirement: Every reply names the daemon's version  {#r-23e4}

The daemon SHALL send the header x-flume-version on every reply, holding "<version> (<commit>)" as flume --version prints it, as recorded when the daemon started.

#### Scenario: Version header  {#s-d8b7}

*Verification*: **executable**
- **GIVEN** a running daemon
- **WHEN** GET /api/status is requested
- **THEN** the reply has an x-flume-version header equal to the body's version followed by the commit in parentheses

### Requirement: Step endpoints  {#r-2c19}
When GET /api/tasks/{id}/step, or POST /api/tasks/{id}/step/complete (JSON optional comment and next), /step/back (JSON step and optional comment) or /step/go (JSON step and optional consent, a string) is requested, the daemon SHALL do as flume task step does for the actor of the X-Flume-Agent header (human without it), commit each change as one commit naming the task, and answer 200 with id, state, workflow, step, complete, instructions and documents (each part and template), the GET also with workflow_text (the workflow's merged text for the task's project) and, when the task has no current step or is at one its workflow no longer has, problem (the message; step, instructions and documents are then empty), a POST with neither of these but with ended (the step left) and blocks (the open tasks that list a task it closed in blocked_by), /step/back also with holder (the sentence on who has the task now that the comment holds, empty when that did not change); a refused request, also a /step/go by an actor other than human with no consent or a blank one, SHALL answer 400 and change nothing, an unknown task 404, and POST /api/tasks/{id}/close with no dropped and no consent, or a blank one, by an actor other than human on a task with a step left to do 409.

*Intent*: i-891f, i-2d0b, i-b805, i-4223, i-1453, i-3abe

#### Scenario: Steps over HTTP  {#s-9ec0}
*Verification*: **executable**
- **GIVEN** a running daemon and a task assigned over the API with a workflow that has steps
- **WHEN** the step is read, completed by scout with no comment and then with one, sent back, moved by scout and then with no actor header, and the task closed by scout, and the step of a task reopened after its last step is read
- **THEN** the read answers 200 with the instructions and the workflow's text, which no POST reply holds, the completion with no comment answers 400, with one 200 with ended and the next step in one commit, the move answers 400 for scout and 200 without the header, the close answers 409, and the last read answers 200 with the workflow's text and the problem

#### Scenario: The reply names the new holder  {#s-1cca}
*Verification*: **executable**
- **GIVEN** a running daemon and two tasks held by scout, each with a complete step
- **WHEN** POST /api/tasks/{id}/step/back is requested for one by rook and for the other by scout, and rook then completes the step of the first and scout sends it back with flume task step back --json
- **THEN** holder is Held by rook, no longer by scout. for the first, empty for the second, and Held by scout, no longer by rook. in the JSON the command prints; and the reply to the completion has no holder

#### Scenario: A move with consent over HTTP  {#s-05d6}
*Verification*: **executable**
- **GIVEN** a running daemon and a task at its first step
- **WHEN** POST /api/tasks/{id}/step/go is requested as scout with no consent, with one that is a number, and with a text
- **THEN** the first two answer 400 and change nothing, and the last answers 200 with the new step, in one commit
