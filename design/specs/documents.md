# Reading the workspace's documents

The daemon lets the human read the documents of the workspace's repositories, and lets the host of ui_url do that and nothing else. Ticket: fl-vfyf (part of fl-yatv).

Words used here. The repos are the flume root and each project that the root's flume.yaml names and that is a git repository in the workspace folder; a repo's name is the root's folder name or the project's name. A local request is one whose Host header is 127.0.0.1 or localhost with the daemon's port and that carries no proxy header (Forwarded, or a name starting X-Forwarded- or Tailscale-). A UI-host request is one that is not local and whose Host header names the host of ui_url, with any port or none, where that host does not name this computer. The reading addresses are /, /docs and below, /ui and below, and /api/documents/repos, folder, file and files.

## Requirements

### Requirement: The daemon answers this computer and the host of ui_url only  {#r-c991}

The daemon SHALL answer 403 with an error body, and change nothing, to a request that is neither a local request nor a UI-host request, and to one that does not have exactly one Host header. A change of ui_url SHALL take effect without a restart.

*Intent*: i-5cc2

#### Scenario: With no ui_url a tailnet name is refused  {#s-8a6e}

*Verification*: **executable**

- **GIVEN** a running daemon in a workspace with no ui_url
- **WHEN** /docs is requested with the Host header box.tail1.ts.net
- **THEN** the status is 403

#### Scenario: With ui_url its host gets the page  {#s-336c}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI, in a workspace whose ui_url is https://box.tail1.ts.net
- **WHEN** /docs is requested with the Host header box.tail1.ts.net, with and without a port, and after ui_url is removed
- **THEN** the status is 200 with the UI's page, 200 again, and then 403

#### Scenario: A passed-on request is never local  {#s-a92c}

*Verification*: **executable**

- **GIVEN** a running daemon in a workspace whose ui_url is https://box.tail1.ts.net
- **WHEN** a request with a local Host header and the header X-Forwarded-For, Forwarded or Tailscale-User-Login asks for /api/status, /, /docs, or to create a task
- **THEN** each status is 403 and no task exists

#### Scenario: A ui_url that names this computer opens nothing  {#s-4765}

*Verification*: **executable**

- **GIVEN** a running daemon in a workspace whose ui_url is http://127.0.0.1
- **WHEN** /api/status is requested with a local Host header and the header X-Forwarded-For
- **THEN** the status is 403

#### Scenario: Nothing beyond this computer's address  {#s-48e4}

*Verification*: **executable**

- **GIVEN** a running daemon in a workspace with a ui_url
- **WHEN** a connection is made to the daemon's port on a non-loopback address of the computer
- **THEN** the connection is refused

### Requirement: The host of ui_url can only read  {#r-64d1}

To a UI-host request the daemon SHALL answer GET and HEAD of the reading addresses, and SHALL answer 403 to every other path and every other method. A UI-host request SHALL change nothing: its X-Flume-Agent and X-Flume-Session headers are ignored, and no notice owed to an agent is given to it.

*Intent*: i-5cc2

#### Scenario: Reading addresses answer GET and HEAD  {#s-9dc3}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI and a ui_url
- **WHEN** GET and HEAD of /docs, a file of the built UI and /api/documents/repos are requested with that host
- **THEN** each status is 200

#### Scenario: Everything else is forbidden  {#s-96e5}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url, a task, and a registered agent owed a notice
- **WHEN** that host requests other API paths, POST, PATCH, PUT, DELETE and OPTIONS of the tasks, the documents and /, and /api/stop, with the agent's headers
- **THEN** each status is 403, the tasks repo and the agent's entry are unchanged, the daemon still runs, and the agent's next command gets the notice

#### Scenario: Agent headers are ignored when reading  {#s-f7a7}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url and a registered agent owed a notice
- **WHEN** that host requests /api/documents/repos with the agent's headers
- **THEN** the reply carries no notice and the agent's entry is unchanged

### Requirement: The bare address leads to the documents  {#r-892d}

To GET or HEAD of / the daemon SHALL answer 302 with the Location /docs, for a local or a UI-host request.

#### Scenario: Redirect to /docs  {#s-8f9b}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url
- **WHEN** / is requested locally and with that host
- **THEN** each status is 302 with the Location /docs

### Requirement: Which files can be shown  {#r-52ec}

In each repo flume SHALL show the files git does not ignore (tracked, or new and not yet committed), as they are on disk, and nothing under .git: Markdown (.md), images (.png .jpg .jpeg .gif .webp .svg), and text (common text and code extensions, and files with no extension), where a Markdown or text file holding a NUL byte in its first 8 KB is not shown. A symbolic link SHALL be shown only when it leads to a file of the same repo that can itself be shown. A file SHALL be served only under its exact path: every other path, including one with "." or "..", an encoded slash, a backslash or a NUL, answers 404.

*Intent*: i-5cc2

#### Scenario: Kinds of files listed  {#s-dccc}

*Verification*: **executable**

- **GIVEN** a repo holding a committed Markdown file, a new YAML file, a TypeScript file, a text file with no extension, a PNG, another binary file, a binary file with no extension and an ignored file
- **WHEN** /api/documents/files is requested
- **THEN** it lists the Markdown, YAML, TypeScript and extensionless text files and the PNG with their kinds, and not the others

#### Scenario: What cannot be shown is 404  {#s-02c5}

*Verification*: **executable**

- **GIVEN** a repo with an ignored file, a binary file, a link to a file outside the repo, a link to an ignored file and a link into .git
- **WHEN** each of them, .git/config, and paths holding "..", encoded and double-encoded forms of it, an encoded slash, a NUL or a backslash are requested locally and from the host of ui_url, under /docs and /api/documents
- **THEN** each status is 404 and no reply holds the file's content

#### Scenario: Links inside the repo  {#s-0403}

*Verification*: **executable**

- **GIVEN** a repo with a link to a Markdown file of the repo, and a folder replaced by a link to a folder outside it
- **WHEN** the files are listed and requested
- **THEN** the link is shown with the content of its target, and nothing through the folder is shown

### Requirement: The documents API  {#r-4808}

The daemon SHALL answer, with JSON and to GET and HEAD only: /api/documents/repos with a list of {name, kind: root or project}, the root first, only those on disk; /api/documents/folder?repo=R&path=P with {repo, path, folders: [{name}], files: [{name, path, kind, changed, size}]}, each by name, an empty path being the top, leaving out a folder with nothing to show under it; /api/documents/file?repo=R&path=P with {repo, path, kind, changed, size, truncated, text}, with no text for an image; and /api/documents/files, optionally ?repo=R, with a list of {repo, path, kind, changed} of every file that can be shown. kind is markdown, text or image; path is relative to the repo with / separators; changed is ISO 8601 UTC. What cannot be shown answers 404 with {error}. A local request with another method answers 405.

*Intent*: i-5cc2

#### Scenario: Repos  {#s-81cf}

*Verification*: **executable**

- **GIVEN** a workspace with a flume root, two projects on disk and one listed project that is not
- **WHEN** /api/documents/repos is requested
- **THEN** it lists the root first and then the two projects, each with its kind

#### Scenario: A folder  {#s-eebf}

*Verification*: **executable**

- **GIVEN** a repo with files at the top and in a folder, and a folder holding only ignored files
- **WHEN** the top folder and the folder are requested
- **THEN** each lists its sub-folders and its files by name with kind, changed and size, and the folder with only ignored files is not listed and answers 404

#### Scenario: A file's text  {#s-7f93}

*Verification*: **executable**

- **GIVEN** a Markdown file with front matter and script tags, an HTML file and a PNG
- **WHEN** each is requested from /api/documents/file
- **THEN** the text files are sent unchanged as a string in JSON, the PNG has no text, and truncated is false

#### Scenario: A long text file is cut  {#s-9f72}

*Verification*: **executable**

- **GIVEN** a text file over 1 MB whose byte at the 1 MB mark is inside a character
- **WHEN** it is requested from /api/documents/file
- **THEN** truncated is true, size is the file's, and the text is its start with no broken character

#### Scenario: Only GET and HEAD  {#s-4e64}

*Verification*: **executable**

- **GIVEN** a running daemon
- **WHEN** POST /api/documents/repos is requested locally
- **THEN** the status is 405

### Requirement: The pages  {#r-00b8}

GET and HEAD of /docs and of /docs/REPO/PATH, each segment percent-encoded, SHALL answer with the built UI's page; the address of an image that can be shown answers with the image itself; and an address that cannot be shown gets the same page with status 404. GET and HEAD of /ui/FILE SHALL answer with that file of the built UI. When the built UI is missing or older than its source, flume serve SHALL still start and the API SHALL work, and the pages SHALL answer 503 (404 for an address that cannot be shown) with a page naming the commands npm install and npm run build.

#### Scenario: Pages for repos, folders and files  {#s-c349}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI and a project with a folder, a Markdown file and a file with a space in its name
- **WHEN** /docs, the project, its folder with and without a trailing slash, its files and a missing file are requested
- **THEN** each answers the UI's page, with status 404 for the missing file only

#### Scenario: Built files  {#s-1a94}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI
- **WHEN** a file of the build is requested under /ui/, and then a missing one and one outside the build
- **THEN** the first is sent with its type, and the others answer 404

#### Scenario: UI not built or out of date  {#s-3cb2}

*Verification*: **executable**

- **GIVEN** a running daemon whose UI has no build, and later one older than its source
- **WHEN** /docs and /api/documents/repos are requested
- **THEN** /docs answers 503 naming npm install and npm run build, and the API answers 200

### Requirement: Nothing from a document runs  {#r-e41a}

Every reply of a reading address that holds a page, a file, data or a 404 SHALL carry X-Content-Type-Options nosniff, and a Content-Security-Policy that allows only the daemon's own scripts and styles and nothing from another site. An SVG SHALL be sent with a Content-Security-Policy that runs no script. A document's own text SHALL reach a browser only as a string in JSON.

#### Scenario: Headers of pages and images  {#s-fec6}

*Verification*: **executable**

- **GIVEN** a repo with an SVG holding a script and an HTML file
- **WHEN** their addresses under /docs are requested
- **THEN** the SVG is sent as image/svg+xml with a policy of default-src 'none' and sandbox, and the HTML file's address answers the UI's page, not its content, with a policy of default-src 'self'
