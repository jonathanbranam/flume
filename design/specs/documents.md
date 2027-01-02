# Reading the workspace's documents

The daemon lets the human read the documents of the workspace's repositories, and lets the host of ui_url do that, after a login when the workspace has one, and answer a request that waits on the human, only after a login, and nothing else; the pages show them in a browser. Tickets: fl-vfyf and fl-hpcm (parts of fl-yatv), htdj (the login), and ze2a (the answer).

Words used here. The repos are the flume root and each project that the root's flume.yaml names and that is a git repository in the workspace folder; a repo's name is the root's folder name or the project's name. A local request is one whose Host header is 127.0.0.1 or localhost with the daemon's port and that carries no proxy header (Forwarded, or a name starting X-Forwarded- or Tailscale-). A UI-host request is one that is not local and whose Host header names the host of ui_url, with any port or none, where that host does not name this computer. The reading addresses are /, /docs and below, /waiting, /ui and below, /api/documents/repos, folder, file, lookup, recent and files, /api/changes and /api/waiting; the page addresses among them are /, /docs and below, and /waiting.

The login is what the file .flume/.env of the workspace folder says of the web UI: FLUME_UI_USERNAME, a username, and FLUME_UI_PASSWORD_HASH, a hash that flume ui hash-password made. No login is set when there is no such file, or no name in it starts with FLUME_UI_. When a name is there more than once, its last line counts. It is set when both are there and can be read. Else it is wrong: one is missing or empty, another name starts with FLUME_UI_, the hash is not one, or the file cannot be read. A UI-host request is logged in when a login is set and the request carries the cookie of a session that counts (below). A request is from its own page when its Origin header names the same host and port as its Host header.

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

#### Scenario: Many headers do not hide a proxy's  {#s-daee}

*Verification*: **executable**

- **GIVEN** a running daemon in a workspace with a ui_url and a login
- **WHEN** a request with a local Host header, 1100 other short headers and then the header X-Forwarded-For asks for a document, or to create a task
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

### Requirement: The host of ui_url can only read, and answer a request  {#r-64d1}

With no login set, and to a request that is logged in, the daemon SHALL answer a UI-host request's GET and HEAD of the reading addresses; and, logged in or not, it SHALL answer 403 to every other path and every other method but those of logging in and out and of answering a request (below). But for such an answer, a UI-host request SHALL change nothing in the tasks repo and nothing of an agent: its headers that name an agent, a session, an inbox or a process (X-Flume-Agent and the others) are ignored, and no notification is given to it or marked read.

*Intent*: i-5cc2

#### Scenario: Reading addresses answer GET and HEAD  {#s-9dc3}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI and a ui_url, with no login set, and then with one and a device that is logged in
- **WHEN** GET and HEAD of /docs, /waiting, a file of the built UI, /api/documents/repos, /api/changes and /api/waiting are requested with that host
- **THEN** each status is 200

#### Scenario: Everything else is forbidden  {#s-96e5}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url, a task, and a registered agent with an unread notification; with no login set, with one and a device that has not logged in, and with that device logged in
- **WHEN** that host requests other API paths, paths that only begin like a reading address, other methods at the address of an answer and paths near it, POST, PATCH, PUT, DELETE and OPTIONS of the tasks, the documents and /, and /api/stop, with the agent's headers
- **THEN** each status is 403, the tasks repo and the agent's entry are unchanged, the daemon still runs, and the agent's notification is still unread

#### Scenario: Agent headers are ignored when reading  {#s-f7a7}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url and a registered agent with an unread notification, with no login set, and with one and a device that is logged in
- **WHEN** that host requests /api/documents/repos with the agent's headers
- **THEN** the reply does not speak of the notification, which is still unread, and the agent's entry is unchanged

### Requirement: Nothing is shown before logging in  {#r-4903}

While a login is set, the daemon SHALL answer a UI-host request for a reading address that is not logged in with 401 and the same reply whether or not anything is there: the login page at the page addresses, and a JSON error at the others. A change of .flume/.env SHALL take effect without a restart, and the same names in the daemon's own environment SHALL count for nothing. A local request SHALL need no login, whatever the file says.

*Intent*: i-5cc2, i-af3e

#### Scenario: Nothing is shown  {#s-bbf8}

*Verification*: **executable**

- **GIVEN** a login, and a device that has not logged in
- **WHEN** it asks with GET and HEAD for a document, a folder, an image and a missing file under /docs, for /waiting, and for a built file, the list of files, a file's text, a missing file, the requests that wait on the human and their number
- **THEN** each status is 401, each reply is the login page under /docs and at /waiting and a JSON error elsewhere, and the reply is the same for what is there and what is not

#### Scenario: With no login set, reading is as before  {#s-761a}

*Verification*: **executable**

- **GIVEN** a ui_url and no .flume/.env; then one with only other names, and one whose login lines are commented out, while the login's names are set in the daemon's environment
- **WHEN** the host of ui_url asks for /docs and posts to it
- **THEN** the page is shown with status 200, and the post answers 403

#### Scenario: A change takes effect at once  {#s-9b95}

*Verification*: **executable**

- **GIVEN** a running daemon with no login set
- **WHEN** a login is written into .flume/.env, and later the file is removed
- **THEN** the host of ui_url gets 401 after the first and the page after the second

#### Scenario: This computer needs no login  {#s-7ced}

*Verification*: **executable**

- **GIVEN** a login that is set, and then one that is wrong
- **WHEN** /docs, the API and a command of flume are used on this computer
- **THEN** each works as with no login

### Requirement: A login that is wrong lets no one in  {#r-c7a2}

While the login is wrong, the daemon SHALL answer a UI-host request for a reading address, or one that logs in, with 503: a page saying only that the login is not set up correctly at the page addresses, a JSON error at the others. The reply SHALL hold no name and no value of the file.

*Intent*: i-af3e

#### Scenario: Each way to be wrong  {#s-c738}

*Verification*: **executable**

- **GIVEN** a .flume/.env with only the username; only the hash; an empty value; another name that starts with FLUME_UI_; a name with no = after it; a hash that is not one; text that is not in an encoding flume reads; and a folder in its place
- **WHEN** the host of ui_url asks for the reading addresses, tries to log in, and asks for /api/tasks
- **THEN** the first two answer 503 with nothing of the file in the reply, the last 403

### Requirement: Logging in  {#r-4534}

The login page SHALL be one page with no script and nothing of the built UI, whose form posts username and password to the address it is shown at. When such a post from its own page comes from the host of ui_url to a page address with the login's username and password, the daemon SHALL answer 303 to that same address, its query included, with a cookie that logs the device in; with any other username or password it SHALL answer 401 with the login page and one message, the same for both. A post that is not from its own page SHALL answer 403 and give no cookie. The cookie SHALL last 30 days, be for the whole site, be kept from scripts (HttpOnly), be sent when a link is followed but not with another site's post (SameSite=Lax), and be Secure exactly when ui_url is https.

*Intent*: i-af3e, i-0c6d

#### Scenario: Logging in leads to the page asked for  {#s-41d4}

*Verification*: **executable**

- **GIVEN** a login, and a device that has not logged in
- **WHEN** it opens a file's address with a query, or /waiting, and posts the right username and password there
- **THEN** the answer is 303 to that address with a cookie, and with the cookie the address shows its page

#### Scenario: A wrong username or password  {#s-ff70}

*Verification*: **executable**

- **GIVEN** a login
- **WHEN** a wrong username, a wrong password, both, and neither field are posted
- **THEN** each answer is 401 with the same page, which holds a message and nothing that was posted, and no cookie

#### Scenario: The lines of hash-password work  {#s-62f1}

*Verification*: **executable**

- **GIVEN** the lines that flume ui hash-password printed, in .flume/.env
- **WHEN** the password is posted with that username
- **THEN** the device is logged in

#### Scenario: The page and its cookie  {#s-43d0}

*Verification*: **executable**

- **GIVEN** a login and a ui_url that is https, then http
- **WHEN** the login page is opened and the login posted
- **THEN** the page has no script, names no other address, and is sent with a policy that allows no script; the cookie has its name, lifetime, path, HttpOnly and SameSite=Lax, and Secure only for https

#### Scenario: A post from elsewhere  {#s-1831}

*Verification*: **executable**

- **GIVEN** a login
- **WHEN** the right login is posted with the Origin of another site, of another port, null, and with none
- **THEN** each answer is 403 with no cookie

### Requirement: A device stays logged in while it is used  {#r-8abd}

A session SHALL count until 30 days after its last use, over restarts of the daemon too, and only while the username and the hash in .flume/.env are those it was made under. When a session is used a day or more after its last written use, the daemon SHALL write the use down and send the cookie again with its full lifetime. The sessions SHALL be kept in .flume/ui-sessions.json, which only its owner can read and which holds no cookie's value, no username and no password; when it cannot be read, no session counts and logging in makes it anew. The cookie's name SHALL differ from one workspace folder to another, as browsers share cookies between the ports of a host.

*Intent*: i-af3e

#### Scenario: A restart  {#s-cf5e}

*Verification*: **executable**

- **GIVEN** a device that is logged in
- **WHEN** the daemon is stopped and started again, and the device opens a document
- **THEN** it is shown

#### Scenario: A changed login  {#s-96bd}

*Verification*: **executable**

- **GIVEN** two devices that are logged in
- **WHEN** the password's hash in the file changes, and another time only the username
- **THEN** both get the login page, the old login no longer works and the new one does

#### Scenario: New lines after the old ones  {#s-9de9}

*Verification*: **executable**

- **GIVEN** a login, and a device that is logged in
- **WHEN** the two lines of a new login are added after the old ones, and then the old ones are removed
- **THEN** after each of the two changes that device and one that never logged in get the login page, and the old login no longer works; the new login works after the first, and a device logged in with it stays so after the second

#### Scenario: Two workspaces on one computer  {#s-4032}

*Verification*: **executable**

- **GIVEN** two workspaces with a login each, on one host name
- **WHEN** a device logs in to the one and then to the other
- **THEN** it is logged in to both

#### Scenario: Unused for 30 days  {#s-8e1b}

*Verification*: **executable**

- **GIVEN** sessions last used 31 days, 2 days and an hour ago
- **WHEN** each opens a document
- **THEN** the first gets the login page; the second is shown it, its cookie is sent again with 30 days and its use is written down; the third is shown it, with no cookie sent and nothing written

#### Scenario: What the sessions file holds  {#s-2b8b}

*Verification*: **executable**

- **GIVEN** a device that logged in
- **WHEN** the sessions file is read
- **THEN** it holds neither the cookie's value nor the username nor the password nor the hash, and only its owner may read or write it

#### Scenario: A sessions file that cannot be read  {#s-46ca}

*Verification*: **executable**

- **GIVEN** a device that is logged in, and a sessions file that is then damaged
- **WHEN** the device opens a document, and logs in again
- **THEN** it gets the login page, and then is logged in

### Requirement: Logging out  {#r-eaac}

To a UI-host request the daemon SHALL answer GET /api/login with {"logged_in": true} when it is logged in and {"logged_in": false} when no login is set; otherwise as the reading addresses that are not pages: 401 before logging in and 503 while the login is wrong. To POST /api/logout from its own page by a UI-host request that is logged in, the daemon SHALL end that session, answer 200 with {"logged_in": false} and clear the cookie; the session's cookie SHALL log no one in from then on, and the other sessions SHALL go on. Any other UI-host request to /api/logout SHALL answer 403 and end nothing.

*Intent*: i-af3e

#### Scenario: Logging out on one device  {#s-ff52}

*Verification*: **executable**

- **GIVEN** two devices that are logged in
- **WHEN** one posts to /api/logout from its own page
- **THEN** its cookie is cleared, it gets the login page, also when it sends the old cookie again, and the other device still reads

#### Scenario: Whether a device is logged in  {#s-e9bd}

*Verification*: **executable**

- **GIVEN** a device that is logged in, one that is not, a workspace with no login set, and a login that is wrong
- **WHEN** each asks for /api/login
- **THEN** the answers are 200 with logged_in true, 401, 200 with logged_in false, and 503

#### Scenario: A log out from elsewhere  {#s-a4c8}

*Verification*: **executable**

- **GIVEN** a device that is logged in
- **WHEN** its cookie comes to /api/logout with the Origin of another site, null and none, or with GET, and a device that is not logged in posts there from its own page
- **THEN** each answer is 403 and the device is still logged in

### Requirement: Guessing is slowed  {#r-8b2f}

The daemon SHALL check one posted password at a time, and after a wrong one SHALL wait 1 second before it checks the next. At most 5 SHALL wait; one more SHALL be answered at once with 429 and the login page with a message to try again. Nothing else waits: a device that is logged in reads as always. A wrong username SHALL take the same work as a wrong password.

*Intent*: i-af3e

#### Scenario: Two guesses  {#s-6b10}

*Verification*: **executable**

- **GIVEN** a login
- **WHEN** two wrong passwords are posted at the same time
- **THEN** the second answer comes at least the wait after the first

#### Scenario: Too many at once  {#s-7124}

*Verification*: **executable**

- **GIVEN** a login and a device that is logged in
- **WHEN** 7 wrong passwords are posted at the same time, and the device opens a document
- **THEN** one answer is 429 with the login page and a message to try again, the document is shown before the others are answered, and after them the right password logs in

### Requirement: An answer is taken from the page  {#r-193e}
To POST /api/waiting/{id}/answer, a JSON object with answer (approved, approved-with-comments, comments, or "" where no approval is asked), comments, and the key and sha256 that /api/waiting gave for the request, the daemon SHALL return the task for the human as flume task return does (workflow spec, r-da49), with the record of an answer given in the web UI. It SHALL check in this order, the first two before anything of the tasks is read:

1. The request is from its own page, on this computer too, else 403; and its content type is application/json, else 415.
2. A UI-host request is logged in, else 401; with no login set 403, and with a wrong one 503. A local request needs no login. Headers that name an agent are ignored.
3. The body has the form above, else 400.
4. The task still waits with this key, else 409 with reason "gone" and answered: by, at, answer and via of the return that ended the request (since, which the body may hold, is when it was asked, and serves only to find that), or null when the request was taken back.
5. The document has this sha256 now, else 409 with reason "changed".
6. The answer fits, else 400: one of the three exactly where approval is asked; comments that are not blank, but with approved none; and no approval of a document that is gone or cannot be shown.

Nothing SHALL change between these checks and the commit. Then it SHALL answer 200 with answer and told (who hears of it: agent spec, "How it stands with an agent"). When the answer cannot be recorded it SHALL answer 500 with the message of an answer taken whole or not at all (workflow spec), which names no folder above the tasks repo. Every other reply SHALL leave the task, its comments and its history as they were.

*Intent*: i-87c8, i-68ce, i-5cc2, i-af3e, i-5f01

#### Scenario: Approve  {#s-1050}

*Verification*: **executable**

- **GIVEN** a task of scout with a design, lent to the human for decision about its heading Risks
- **WHEN** the page answers with approved and no comments
- **THEN** the status is 200; the last comment is "Approved. Returned to scout, by the human in the web UI. It was lent to the human for decision, about design: "Risks"."; the history has one return, by human, with the answer, the document, the heading and via ui; it is one commit; scout has the task; and neither /api/waiting nor flume task requests has the request

#### Scenario: Approve with comments  {#s-ee25}

*Verification*: **executable**

- **GIVEN** the same request, whose design has changed since it was asked
- **WHEN** the page, which shows the new text, answers with approved-with-comments and comments
- **THEN** the comment begins with "Approved with comments. ", its first line ends with "The document had changed since it was asked; the human was shown the new text.", and then the comments follow

#### Scenario: Comments only  {#s-e8b1}

*Verification*: **executable**

- **GIVEN** the same request
- **WHEN** the page answers with comments and comments, and scout then asks again
- **THEN** the comment begins with "Not approved, comments only. ", the request is gone, and the new one appears with another key

#### Scenario: The text changed  {#s-a201}

*Verification*: **executable**

- **GIVEN** a request, as the page has it, whose document is then changed
- **WHEN** the page answers with the sha256 it has, and then with the new one
- **THEN** the first is answered 409 with reason changed, and nothing changed; the second is taken

#### Scenario: Answered already  {#s-10c3}

*Verification*: **executable**

- **GIVEN** three requests, as the page has them, of which scout then records the answer of one, one is taken back by scout, and one is answered and asked anew
- **WHEN** the page answers each
- **THEN** each is answered 409 with reason gone; the first and the third say by whom, when and which answer it was, the second that there is none; and no recorded answer changes

#### Scenario: An answer that does not fit  {#s-4327}

*Verification*: **executable**

- **GIVEN** a request for a decision about a document, one for input, and one for a decision about a document that is gone
- **WHEN** the page sends each answer that does not fit: a blank comment, or none, with approved-with-comments and with comments; comments with approved; "" and an unknown word where approval is asked; approved where it is not; a blank answer there; an approval of the document that is gone; and a body that is not of the form
- **THEN** each is answered 400 and no task file, history line or commit changes; and comments on the document that is gone are taken

#### Scenario: A question that only looks  {#s-15fa}

*Verification*: **executable**

- **GIVEN** a request for a decision and one for input, both waiting
- **WHEN** the page sends comments for the first and "" for the second, each with empty and with blank comments, as it does to ask what became of a request
- **THEN** each is answered 400, both still wait, and the tasks, their comments and their histories are as they were

#### Scenario: An answer that cannot be recorded  {#s-468a}

*Verification*: **executable**

- **GIVEN** a request in a tasks repo whose commits a hook refuses
- **WHEN** the page answers, and again when the hook is gone
- **THEN** the first is answered 500 with git's reason and no folder of the computer, the task still waits with the same key, its files are as they were and scout is told nothing; the second is taken

#### Scenario: From another device  {#s-80ba}

*Verification*: **executable**

- **GIVEN** a request and a ui_url, with no login set, with a wrong one, and with one
- **WHEN** that host answers from its own page, in the last case before and after logging in, with an agent's headers
- **THEN** the statuses are 403, 503, 401 and 200; can_answer of /api/waiting is false with no login and true once logged in; only the last changes the task, its record is the human's, and the agent's entry is unchanged

#### Scenario: From another web site  {#s-4874}

*Verification*: **executable**

- **GIVEN** a request, a device that is logged in, and this computer
- **WHEN** an answer comes from each with the Origin of another site, of another port of the same host, null and none, and from its own page with the content type of a form or of plain text
- **THEN** each is answered 403, or 415 for the content type, and the task is unchanged

### Requirement: A request from elsewhere is small  {#r-90ed}

The daemon SHALL answer 413 to a UI-host request whose body is over 8 KB, or over 64 KB for the answer to a request (POST /api/waiting/{id}/answer), as soon as its length or what has arrived shows it, without waiting for the rest. A local request's body has no such limit.

*Intent*: i-5cc2

#### Scenario: A body over 8 KB  {#s-888a}

*Verification*: **executable**

- **GIVEN** a ui_url and a login
- **WHEN** the host of ui_url posts a body over 8 KB and does not finish it, once with its length given and once without
- **THEN** each answer is 413

#### Scenario: A long comment from elsewhere  {#s-2144}

*Verification*: **executable**

- **GIVEN** a login, a device that is logged in, and a request that waits
- **WHEN** it answers with comments that make a body over 64 KB, and then with one of 60 KB
- **THEN** the first is answered 413 and changes nothing, and the second is taken with every word

#### Scenario: A long comment on this computer  {#s-ae1c}

*Verification*: **executable**

- **GIVEN** a task
- **WHEN** a comment of 100 KB is posted to it locally
- **THEN** it is stored whole

### Requirement: The bare address leads to the documents  {#r-892d}

To GET or HEAD of / the daemon SHALL answer 302 with the Location /docs, for a local request and for a UI-host request that may read.

#### Scenario: Redirect to /docs  {#s-8f9b}

*Verification*: **executable**

- **GIVEN** a running daemon with a ui_url
- **WHEN** / is requested locally and with that host
- **THEN** each status is 302 with the Location /docs

### Requirement: Which files can be shown  {#r-52ec}

In each repo flume SHALL show the files git does not ignore (tracked, or new and not yet committed), as they are on disk, and nothing under .git: Markdown (.md), images (.png .jpg .jpeg .gif .webp .svg), and text (common text and code extensions, and files with no extension), where a Markdown or text file holding a NUL byte in its first 8 KB is not shown. A symbolic link SHALL be shown only when it leads to a file of the same repo that can itself be shown. A file or folder is hidden when its name, or the name of a folder it is in, starts with a dot; a hidden file that can be shown SHALL still be shown by its address, and so SHALL a hidden folder. A file SHALL be served only under its exact path: every other path, including one with "." or "..", an encoded slash, a backslash or a NUL, answers 404.

*Intent*: i-5cc2

#### Scenario: Kinds of files listed  {#s-dccc}

*Verification*: **executable**

- **GIVEN** a repo holding a committed Markdown file, a file whose name starts with a dot, a new YAML file, a TypeScript file, a text file with no extension, a PNG, another binary file, a binary file with no extension and an ignored file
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

The daemon SHALL answer, with JSON and to GET and HEAD only: /api/documents/repos with a list of {name, kind: root or project}, the root first, only those on disk; /api/documents/folder?repo=R&path=P with {repo, path, folders: [{name}], files: [{name, path, kind, changed, size}], version, names_version}, each by name, an empty path being the top, leaving out a folder with nothing to show under it, each file and folder in P whose own name starts with a dot, and a folder with only hidden files under it, while a P that itself has only hidden files under it answers with two empty lists; /api/documents/file?repo=R&path=P with {repo, path, kind, changed, size, truncated, text, version}, with no text for an image; /api/documents/lookup?repo=R with any number of path=P and name=N, with {files: [{path, kind}], folders: [path]}: each P that is a file that can be shown or a folder with something to show under it, and every Markdown file named N, with or without its .md and in any case of letters, hidden ones too, each once; /api/documents/recent, optionally ?repo=R, with a list of {repo, path, kind, changed} of the 10 files changed last that can be shown and are not hidden, newest first; and /api/documents/files, optionally ?repo=R, with such a list of every file that can be shown and is not hidden. kind is markdown, text or image; path is relative to the repo with / separators; changed is ISO 8601 UTC; version and names_version are explained under Whether something changed. What cannot be shown answers 404 with {error}. A local request with another method answers 405.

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
- **THEN** each lists its sub-folders and its files by name with kind, changed and size, without the files whose name starts with a dot, and the folder with only ignored files is not listed and answers 404

#### Scenario: A hidden folder and a hidden file by address  {#s-3b92}

*Verification*: **executable**

- **GIVEN** a repo with a hidden folder that holds a file, a file whose name starts with a dot, and a sub-folder with a file
- **WHEN** the top folder, the hidden folder, and the files in it are requested, under /docs and /api/documents
- **THEN** the top folder does not list the hidden folder, the hidden folder answers 200 and lists what is in it except the name that starts with a dot, and each file answers 200 with its text

#### Scenario: A folder with only hidden files  {#s-b709}

*Verification*: **executable**

- **GIVEN** a repo with a folder that holds only a file whose name starts with a dot, and a folder that holds such a file and one that is not hidden
- **WHEN** the top folder and the first folder are requested
- **THEN** the top folder lists only the second of them, and the first answers 200 with no folders and no files

#### Scenario: Looking up where links lead  {#s-cc82}

*Verification*: **executable**

- **GIVEN** a repo with Markdown files in folders, one of them hidden, two files with one name in different cases of letters, a name with letters that are not English, an ignored file, a folder with only ignored files, and a link to a file of the repo
- **WHEN** /api/documents/lookup is requested with paths and names of these, with a path that is not there, one that leads out of the repo and an empty one, with neither path nor name, and for a repo that is not there
- **THEN** the files and folders that can be shown are in the reply with the kind of each file, both files of the one name are, and nothing else is; with neither path nor name it is empty; and the repo that is not there answers 404

#### Scenario: What changed last  {#s-9ae2}

*Verification*: **executable**

- **GIVEN** two repos with more than 10 files between them, each changed at a known time, among them hidden, ignored and binary files changed after all others
- **WHEN** /api/documents/recent is requested for one repo, for all, and for a repo that is not there
- **THEN** the first two list the 10 files of that repo, or of all, that changed last and can be shown, newest first, with no hidden one, and the last answers 404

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
- **WHEN** POST of /api/documents/repos, /api/changes, /api/waiting or /waiting is requested locally
- **THEN** the status is 405

### Requirement: Whether something changed  {#r-3817}

To GET and HEAD of /api/changes the daemon SHALL answer, with JSON, versions of what is on disk: for ?repo=R&file=P with {file, names}, and for ?repo=R&folder=P with {folder}. With waiting=1 the answer SHALL also have waiting, how many requests wait on the human, and waiting_version, the version that /api/waiting would give now (What waits on the human); waiting=1 without a repo SHALL be answered with these two alone. A version is a short text that stays the same while nothing changed, and differs when something did: file when the file's text, size or time on disk changed or another file took its place; names when a name of a file that is not hidden came to P's folder or left it; folder when a file or sub-folder that is not hidden came to P or left it, when a file in P changed, or when files came to a sub-folder or left it. The reply of /api/documents/file SHALL give the version that file had, and that of /api/documents/folder the versions that folder and names had, just before what it holds was read, so that a change during the reading is seen at the next question. Versions SHALL count only until the daemon is started again.

What is not there, is outside the repo, is under .git or is ignored SHALL have a version like any other, with status 200, so that one answer does not tell whether anything is there or whether git ignores it. Several answers do tell something: who asks again and again about a path they guessed sees when a file there comes, changes or goes, though never its text, size or name. A repo that is not there SHALL answer 404, and so SHALL a question with neither file nor folder, unless it asks for the number alone. A question SHALL start no process and open no file of the repo, but for flume.yaml of the flume root, which names the repos. A question for the number SHALL also open, in the flume root only, the record of the files' form, the task.yaml of each open task and the documents that requests name; its result SHALL be used again for 1 second. Flume SHALL keep nothing else between two questions.

When the files of the flume root are in an older or newer form than this flume reads, a question for the number alone SHALL answer 409 with an error that names no folder, and one that also names a file or folder SHALL be answered for that, without waiting and waiting_version.

*Intent*: i-6644, i-7145, i-0c53, i-5cc2

#### Scenario: Each change gives another version  {#s-5246}

*Verification*: **executable**

- **GIVEN** a repo with a file, a folder, and a sub-folder in it
- **WHEN** the file gets another text, another time, and is replaced by another file of the same size and time; a file is added to the folder, changed and removed; and a file is added to the sub-folder that had none
- **THEN** each time the version concerned differs from the one before, names changes only when a name comes or goes, without a change each stays the same, and each is the one that the file's or folder's reply gives

#### Scenario: What cannot be shown has a version too  {#s-6329}

*Verification*: **executable**

- **GIVEN** a repo with an ignored file, a link that leads out of it, and a path that is not there
- **WHEN** these, a path with "..", one under .git and another one that is not there are asked about, as a file and as a folder, and a repo that is not there
- **THEN** each but the last answers 200 with versions of the same form, no two paths have the same file or folder, a file outside the repo or under .git that changes does not change its version, and the last answers 404

#### Scenario: What a question costs  {#s-991f}

*Verification*: **executable**

- **GIVEN** a repo with files and folders
- **WHEN** it is asked whether a file, a folder and the top folder of a project have changed
- **THEN** flume starts no process and opens no file of the project

### Requirement: What waits on the human  {#r-ca47}

To GET and HEAD of /api/waiting the daemon SHALL answer, with JSON, {version, can_answer, requests, untold}. can_answer is whether whoever asks may answer a request: true for a local request and one that is logged in, false when no login is set. requests is every open task of the flume root, of any project or none, that is lent to the human, worked out from the tasks at each request. The one that has waited longest SHALL be first; a request with no recorded time, from before these were recorded, before all others; equal times by the task's ID. A task lent to an agent, and one whose task.yaml cannot be read, SHALL be left out; one whose document cannot be read SHALL not. Each request SHALL have:

| Key | Holds |
|---|---|
| key | a text that tells this request from every other, also from a later one on the same task; a change of the document does not change it |
| id, title, project | the task; project is "" for a task of the workspace |
| request | the request as the task object of the API has it (design/specs/workflow.md), without url |
| folder, address | the task's folder, and the document at the first named heading that is still there, or the folder when there is no document; both are addresses of the pages from /docs on, with no host |
| repo, path | the flume root's name, and the document's path in it; path is "" when the request names no document |
| text, truncated | the document's text as /api/documents/file gives it; no text when there is no document, or when it is gone or cannot be shown |
| sections | a list of {from_line, to_line}: the lines of each named heading that is in the text, the first line being 1, up to the line before the next heading of its level or above. One that lies in another is left out. An empty list stands for the whole document |
| sha256 | the SHA-256 of the document's file, "" when there is no text |

untold is every open task whose assignee has not read the notification of the human's answer (agent spec, kind answered), one for each task, the oldest answer first, each with id, title, folder (as above), agent, at (when the answer was given), answer (approved, approved-with-comments, comments, or "" for a request that asked for no approval) and state, which says how it stands with the agent (agent spec): with "not running" and "no way" it SHALL be there at once, with "can be woken" only once the notification is overdue (notification_overdue_minutes). It SHALL go when the agent has read the notification, when the notification was taken back, when the task goes to somebody else and when it is closed. It SHALL be worked out from the files at each look, so that a restart of the daemon changes nothing, and no process SHALL be started for it, and no file of notifications parsed that has none of an answer.

The version SHALL differ from the one before when a request came, went or changed, when the document of one changed, by whatever means, when untold changed, and between one who can answer and one who cannot, and SHALL stay the same otherwise; it SHALL count only until the daemon is started again. Git SHALL be asked once for all the documents together. When the files are in an older or newer form than this flume reads, the answer SHALL be 409 with an error that says to restart flume serve and names no folder.

*Intent*: i-7145, i-5f01, i-0c53

#### Scenario: Every request of the workspace  {#s-2a10}

*Verification*: **executable**

- **GIVEN** tasks of two projects and one of no project that are lent to the human at different times, two at the same time, one with no recorded time, a task lent to an agent, a task that was lent and then resolved, and a task.yaml that cannot be read
- **WHEN** /api/waiting is requested
- **THEN** it lists the tasks lent to the human and no others: first the one with no time, then the others, the longest waiting first and equal times by ID, each with its task, its request without url, and its addresses

#### Scenario: The lines of a heading  {#s-3fa1}

*Verification*: **executable**

- **GIVEN** a document with front matter, headings of several levels and a line that starts with ## in a block of code, and requests that name one heading, a heading and another inside it, two apart, and one that is gone by now
- **WHEN** /api/waiting is requested
- **THEN** each part starts at its heading and ends before the next heading of its level or above, the one inside another is left out, the line in the code ends no part, and the request whose heading is gone has an empty list

#### Scenario: A document that cannot be shown  {#s-fa0c}

*Verification*: **executable**

- **GIVEN** requests about a document that is deleted, one that git ignores, one that cannot be read, and one over 1 MB with a named heading beyond its first 1 MB
- **WHEN** /api/waiting is requested
- **THEN** the first three have no text and no sha256, only the first says that the document was removed, and the last has the first 1 MB, says that it is truncated, and has no lines for that heading

#### Scenario: When the version changes  {#s-e405}

*Verification*: **executable**

- **GIVEN** a request that waits
- **WHEN** another comes, one goes, one is asked anew, and a document of one is changed by hand
- **THEN** each time the version differs from the one before, without a change it stays the same, and /api/changes gives the same version and the number of requests

#### Scenario: The agent cannot be told yet  {#s-6291}

*Verification*: **executable**

- **GIVEN** an agent that does not run, one that runs and that flume cannot wake, and one with an open wait, each owning a task whose request the human answers on the page, and one more task of the first whose request is answered and then taken by another agent
- **WHEN** /api/waiting is requested, again after the daemon was started anew, after the wait was woken and 20 minutes have passed, after the first agent has read, after the second has asked the human again, and after the task of the third was closed
- **THEN** untold lists at first the first two with their states and which answer it was, and the same after the restart; then the third too, as "can be woken"; and each goes at its own change, each time with another version; the task that was taken by another agent is never in it for the first

#### Scenario: What a look at the requests costs  {#s-a0dc}

*Verification*: **executable**

- **GIVEN** 1 request that waits, and then 20, each about a document, among other open tasks
- **WHEN** the number is asked for, 20 times at once, and then /api/waiting is requested
- **THEN** the number starts no process and each open task.yaml is opened once for the 20 questions, and /api/waiting starts git once, with 1 request and with 20; with 3 agents that have unread notifications, one of an answer, no process more is started, and each file of theirs is opened once

#### Scenario: Files in another form  {#s-013d}

*Verification*: **executable**

- **GIVEN** a request that waits, and files that are then in an older form, and in a newer one
- **WHEN** /api/waiting, the number alone, and the number together with a file are asked for
- **THEN** the first two answer 409 with an error that names no folder, and the third answers 200 with the file's versions and without the number

### Requirement: What reading costs  {#r-dc0e}

A request for a file, a folder or a lookup SHALL make flume look only at what was asked for: it starts one git process for a file, and one for a folder or a lookup, with one more for all symbolic links together that lead out of what was asked for, and none for a path that is not on disk. The top folder of a repo is asked about in the same way, never by listing the whole repo: git is asked once about the top's own files and one file of each sub-folder, and once more about the sub-folders where that file is missing or cannot be shown, with one more process for links. Paths that do not fit on one command line SHALL be asked about in several calls. What flume answers SHALL be the same as if the whole repo had been listed, as it is on disk at that time. The requests that list whole repos SHALL hold up no other request, and SHALL share their work: for each repo and kind of request, at most one run goes on and one waits, and a request that arrives during a run gets the one that starts after it. After a page is shown it SHALL only ask its regular question (An open page follows the disk, The number of waiting requests), which starts no process, except for the one request for a task's title on coming to a task (The title of a page).

*Intent*: i-0c53, i-5cc2

#### Scenario: The same files are shown  {#s-64e2}

*Verification*: **executable**

- **GIVEN** a repo with ignored files, files that are tracked and ignored, a repository inside it, symbolic links to files and folders in and out of it, files under .git, and names with *, [, a leading colon and letters that are not English; and a repo whose sub-folders hold an ignored file before one that is not, more than 200 names of which only the last can be shown, only ignored files, only hidden files, only a link to a file elsewhere in the repo, or first a file that is binary in spite of its name
- **WHEN** each path is asked for by itself, as a file, as a folder and in a lookup, the top folder too, and then one file is added to the ignored ones
- **THEN** each answer is the one that the list of the whole repo gives, and the file that is now ignored answers 404 at once

#### Scenario: Processes for a file and a folder  {#s-4a74}

*Verification*: **executable**

- **GIVEN** a repo with a file, a folder, and a folder with several links that lead out of it to files of the repo
- **WHEN** each is requested from the API and under /docs, and a path that is not on disk, and the top folder from the API, also when it has a folder that git ignores, and when its own files do not fit on one command line
- **THEN** git is started once for the file, once for the folder, twice for the folder with links, and not at all for the path that is not there; for the top folder once, twice with the ignored folder, once more for a folder whose links lead to files not yet asked about, and in several calls when the files do not fit, and no call is for the whole repo

#### Scenario: A large repository  {#s-fdd5}

*Verification*: **executable**

- **GIVEN** the same two documents, one in a folder of its repo and one at its top, each with links to its files, in a repo of 100 files and in one of 10,000
- **WHEN** their addresses are opened afresh in each
- **THEN** flume starts the same number of processes in both, at most 4 for the one in a folder and 5 for the one at the top, and opens the same files

#### Scenario: A page that is gone  {#s-b346}

*Verification*: **executable**

- **GIVEN** a running daemon
- **WHEN** the list of every file is requested 20 times at once and the connections are cut
- **THEN** the repo is listed at most twice, and then nothing more is started

#### Scenario: Answers during a long list  {#s-8734}

*Verification*: **executable**

- **GIVEN** a request for the list of every file that is still running
- **WHEN** a file is requested
- **THEN** it is answered before the list is

#### Scenario: Only the newest are opened  {#s-52cc}

*Verification*: **executable**

- **GIVEN** a repo with 300 text files
- **WHEN** what changed last is requested
- **THEN** flume opens the 10 it lists, and no other file of the repo

#### Scenario: Many files at once  {#s-403b}

*Verification*: **executable**

- **GIVEN** a document open in a browser, and then the folder in which the files will be
- **WHEN** 1000 files are created in another folder of the document's repo and deleted again, while the page asks several times
- **THEN** the document's page sends no more than without these files and flume starts no process; the folder's page loads the folder at most once for each question, and no more once the files are still

#### Scenario: Nothing sets itself off  {#s-f5fe}

*Verification*: **executable**

- **GIVEN** a document open in a browser, and then /waiting with two requests
- **WHEN** the document is changed once, and then another file of its folder; and on /waiting one request is changed once
- **THEN** the page loads the document once, and /waiting the requests once; after that, until the next change, it only asks its regular question, every 5 seconds and every 30 with the number, which starts no process and makes it load nothing, and the other file causes nothing more

### Requirement: The pages  {#r-00b8}

GET and HEAD of /docs, of /docs/REPO/PATH, each segment percent-encoded, and of /waiting SHALL answer with the built UI's page; the address of an image that can be shown answers with the image itself; and an address that cannot be shown gets the same page with status 404. GET and HEAD of /ui/FILE SHALL answer with that file of the built UI. When the built UI is missing or older than its source, flume serve SHALL still start and the API SHALL work, and the pages SHALL answer 503 (404 for an address that cannot be shown) with a page naming the commands npm ci --omit=dev and npm run build.

#### Scenario: Pages for repos, folders and files  {#s-c349}

*Verification*: **executable**

- **GIVEN** a running daemon with a built UI and a project with a folder, a Markdown file and a file with a space in its name
- **WHEN** /docs, /waiting, the project, its folder with and without a trailing slash, its files and a missing file are requested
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
- **THEN** /docs answers 503 naming npm ci --omit=dev and npm run build, and the API answers 200

### Requirement: Nothing from a document runs  {#r-e41a}

Every reply of a reading address that holds a page, a file, data or a 404 SHALL carry X-Content-Type-Options nosniff, and a Content-Security-Policy that allows only the daemon's own scripts and styles and nothing from another site. An SVG SHALL be sent with a Content-Security-Policy that runs no script. A document's own text SHALL reach a browser only as a string in JSON.

#### Scenario: Headers of pages and images  {#s-fec6}

*Verification*: **executable**

- **GIVEN** a repo with an SVG holding a script and an HTML file
- **WHEN** their addresses under /docs are requested
- **THEN** the SVG is sent as image/svg+xml with a policy of default-src 'none' and sandbox, and the HTML file's address answers the UI's page, not its content, with a policy of default-src 'self'

### Requirement: The project picker  {#r-e193}

The pages SHALL offer a picker of the flume root, each project and All projects, remembered on the device, starting on the flume root on a new device. /docs SHALL show the top folder of the picked project, or with All projects the list of the flume root first and then each project. An address of a project's folder or file opened afresh SHALL pick that project.

*Intent*: i-68ce

#### Scenario: A new device starts on the flume root  {#s-057c}

*Verification*: **executable**

- **GIVEN** a device that has opened no page
- **WHEN** /docs is opened
- **THEN** the top folder of the flume root is shown and the picker names the root

#### Scenario: All projects  {#s-c21b}

*Verification*: **executable**

- **GIVEN** a workspace with a flume root and a project
- **WHEN** All projects is picked and the project, a folder and a Markdown file are followed
- **THEN** the root and the project are listed, the file is shown rendered and the picker still says All projects

#### Scenario: The choice is remembered  {#s-39fe}

*Verification*: **executable**

- **GIVEN** a device on which a project was picked
- **WHEN** /docs is opened again
- **THEN** the top folder of that project is shown

#### Scenario: A deep link picks its project  {#s-67b5}

*Verification*: **executable**

- **GIVEN** a device on which All projects was picked
- **WHEN** the address of a file of a project is opened afresh, and the address of a folder without its last slash
- **THEN** the picker names the project, and the folder is shown at its address ending in a slash

### Requirement: Folders  {#r-69e0}

A folder's page SHALL show a path line linking back to each level, its sub-folders and then its files by name, each file with when it last changed on disk. The top folder of a project and the list of projects SHALL also show the files changed most recently, newest first. Neither a folder's page nor the files changed most recently SHALL hold what is hidden; a hidden folder's own page SHALL show what is in it, except names that start with a dot. An address with nothing to show SHALL say that nothing is there.

*Intent*: i-68ce

#### Scenario: When files changed  {#s-f3c8}

*Verification*: **executable**

- **GIVEN** a project with files changed at different times
- **WHEN** its top folder is opened
- **THEN** each file shows when it changed, and the recently changed files are listed newest first

#### Scenario: Hidden files are not listed  {#s-1ce7}

*Verification*: **executable**

- **GIVEN** a project whose newest file is in a hidden folder
- **WHEN** its top folder is opened, and then the list of all projects
- **THEN** the folder is not listed, and the file is not among the recently changed files of either

#### Scenario: Nothing at an address  {#s-cbb4}

*Verification*: **executable**

- **GIVEN** a project with no file nowhere.md
- **WHEN** its address is opened
- **THEN** the page says Not found

### Requirement: A task's parts  {#r-4435}

A task's folder is one that holds task.yaml and body.md. Its own page, and the page of each file directly in it, SHALL have a header that links to the task's parts: every Markdown file directly in the folder that is not hidden, named without .md, with body first, comments last and the others by name between them. The part being read SHALL be marked. The header SHALL be one line that scrolls sideways when the parts do not fit, SHALL stay at the top while the page scrolls, and SHALL cover no heading that is jumped to. Going through its links with the keyboard SHALL NOT scroll the page, and SHALL show the whole of the link reached. No other page SHALL have it, and when the folder cannot be read the file SHALL be shown without it.

*Intent*: i-68ce, i-1b83

#### Scenario: The parts in their order  {#s-f6da}

*Verification*: **executable**

- **GIVEN** an open and a closed task, each with body, comments, design and plan, and a document that no workflow names
- **WHEN** each part is opened from the header, and then the task's folder
- **THEN** every page has the same header, with body first, comments last and the others by name, the part being read is marked, and none is marked on the folder's page

#### Scenario: Files that are not parts  {#s-023c}

*Verification*: **executable**

- **GIVEN** a task
- **WHEN** its task.yaml and its history.jsonl are opened
- **THEN** each page has the header, which names neither of them and marks no part

#### Scenario: No header elsewhere  {#s-e194}

*Verification*: **executable**

- **GIVEN** a folder with neither task.yaml nor body.md, and one with task.yaml but no body.md
- **WHEN** each folder and a file in it are opened
- **THEN** none of the pages has the header

#### Scenario: The header stays and covers no heading  {#s-9b33}

*Verification*: **executable**

- **GIVEN** the built UI
- **WHEN** its styles are read
- **THEN** the header stays at the top of the window, and a jump to a heading stops below it by the header's height; going through the header's links with the keyboard does not scroll the page

#### Scenario: A link cut off at the side is reached with the keyboard  {#s-8116}

*Verification*: **executable**

- **GIVEN** a header whose parts do not fit, with a link partly out of view at the left or the right
- **WHEN** that link is reached with the keyboard
- **THEN** the header scrolls sideways until the whole link is in view; it does not scroll for a link already in view, nor for one that is clicked

### Requirement: The previous and next file  {#r-5d08}

A file's page SHALL link to the file before and the file after it in its folder, in the order the folder's page lists them: `< Prev` on the left and `Next >` on the right, in a line above the text and again below it, which scroll with the page. Each link SHALL give the name of the file it leads to as its tooltip. Images, which open with no page around them, SHALL be passed over, and so SHALL what the folder's page does not list. Where there is no file on one side, that link SHALL be left out, and with none on either side the whole line.

*Intent*: i-68ce, i-0c6d

#### Scenario: Through a folder  {#s-259f}

*Verification*: **executable**

- **GIVEN** a folder of documents with an image between two of them and a hidden file
- **WHEN** its first file is opened, and Next is followed until there is none
- **THEN** the files come in the order of the folder's page, without the image and the hidden file; each page has the same links above and below the text, each with a tooltip naming its file; the first has no Prev and the last no Next

#### Scenario: No neighbours  {#s-c904}

*Verification*: **executable**

- **GIVEN** a folder with a single file, and a hidden file in a folder with others
- **WHEN** each file's address is opened
- **THEN** neither page has Prev or Next

#### Scenario: Back after Next  {#s-e4cb}

*Verification*: **executable**

- **GIVEN** a file that was scrolled down and left by Next
- **WHEN** back is pressed
- **THEN** the file is shown again where it was left

### Requirement: An open page follows the disk  {#r-2a64}

The page of a file or a folder SHALL show by itself what is on disk, within a few seconds of a change, whoever made it. For that it SHALL ask whether what it shows has changed (Whether something changed), 5 seconds after the last answer or load, one question at a time, and load again only what differs: the file, and where its links lead when its text is another one; the folder of the file, for the parts of a task and for Prev and Next; or the open folder. What did not change SHALL not be drawn again. The page stays the same entry of the browser's history, and back and forward SHALL show the newest text that was seen.

The page SHALL ask at once when it is shown again, when the device is back on the network, and when it is reached by back or forward. A page that is hidden SHALL ask nothing. A question without an answer SHALL end after 10 seconds, and a load after 30, and count as a failure. After each failure in a row the pause SHALL double, up to 30 seconds; a load that fails SHALL change nothing and be tried again. After a load the pause SHALL be at least ten times as long as the load took, up to 30 seconds. What comes for a page that the reader has left SHALL be dropped.

When the open file or folder is no longer there, or git now ignores it, what was shown SHALL stay, under a line that says that it is gone. Prev and Next SHALL go with the file, which has no place in its folder any more, and the parts of the task when the folder is gone too. When something can be shown there again, the page SHALL show it, without the line.

These are not followed: the files changed most recently, the list of all projects, and an address that had nothing to show when it was opened. They SHALL stay as they were shown, while the number in the header goes on (The number of waiting requests).

*Intent*: i-6644, i-0c53

#### Scenario: An open file changes  {#s-6c50}

*Verification*: **executable**

- **GIVEN** an open document
- **WHEN** an agent changes it with a flume command, then an editor changes it, and then git does
- **THEN** each time the page shows the new text after its next question, with nothing done on it and no new history entry, and Contents has the new headings

#### Scenario: An open folder changes  {#s-7a81}

*Verification*: **executable**

- **GIVEN** an open folder, also one opened without the last slash of its address
- **WHEN** a file is added, one is changed and one is deleted, a sub-folder with a document is added, and an ignored file is added
- **THEN** after the next question the page lists what is there, with the time of each file, and not the ignored file

#### Scenario: A new part of a task  {#s-a682}

*Verification*: **executable**

- **GIVEN** an open part of a task, and then a file at the top of a project
- **WHEN** a part is added to the task, and a file to the top of the project
- **THEN** after the next question the part is in the header, and Prev and Next lead to each new file; the task's title is not asked for again, and the whole repo is never listed

#### Scenario: The file is gone  {#s-42fc}

*Verification*: **executable**

- **GIVEN** an open document, and a part of a task
- **WHEN** the document is deleted and later put back with another text, and the task's folder is moved away
- **THEN** the document's text stays under a line that says that the file is gone, until the page shows the other text without that line; the part's text stays under the same line, without the header, Prev and Next

#### Scenario: Now ignored  {#s-dbe2}

*Verification*: **executable**

- **GIVEN** an open document
- **WHEN** git is told to ignore it and its text is changed
- **THEN** the page keeps the old text, says that the file is gone, without Prev and Next, and never holds the new text

#### Scenario: Nothing changes  {#s-5dc7}

*Verification*: **executable**

- **GIVEN** an open document, and an open folder
- **WHEN** nothing changes for several questions
- **THEN** the page sends nothing but these questions, flume starts no process, and nothing on the page is drawn again

#### Scenario: A page nobody sees  {#s-ce35}

*Verification*: **executable**

- **GIVEN** an open document
- **WHEN** its page is hidden, the document changes, and the page is shown again; when the daemon does not answer for a while; and when only the request for a new text gets no answer
- **THEN** the hidden page sends nothing and shows the new text at once when it is shown again; without answers it asks less and less often, and at once when the device is back on the network; the request for the text is given up, and a later one brings it

### Requirement: The reader is not disturbed  {#r-ca4c}

When a page follows the disk, what the reader is reading SHALL stay where it is on the screen: the first paragraph, heading, list item, table row or line of code that is wholly in view, or in a folder the first file or sub-folder, also when text, a header or a line above it comes or goes, and also at the very top of the page. When that itself is gone, the nearest one before it that is still there SHALL stay. While text of the page is selected, the page SHALL ask nothing about the file or folder and draw nothing of it; it SHALL ask at once when the selection ends. The number in the header goes on. A new text SHALL be drawn only when the page has not scrolled for 200 ms.

*Intent*: i-6644, i-0c6d

#### Scenario: The place is kept  {#s-1d16}

*Verification*: **executable**

- **GIVEN** a long document, a long text file and a long folder, each scrolled to its middle, and the document also at its very top
- **WHEN** lines or files are added above and below what is in view
- **THEN** the paragraph, line or file that stood first in view is at the same height on the screen as before

#### Scenario: A selection is kept  {#s-e2d3}

*Verification*: **executable**

- **GIVEN** an open document with selected text
- **WHEN** the document changes, and later the selection is given up
- **THEN** while there is a selection the page asks nothing about the document and the selected text stays; then it asks at once and shows the new text

### Requirement: The number of waiting requests  {#r-b19b}

The header of every page SHALL have the link Waiting, which leads to /waiting, with the number of requests that wait on the human beside it when that is not 0; its name for screen readers SHALL be "Waiting on you", with the number. A page that cannot be shown, the list of all projects and a page that still loads SHALL have it too.

A visible page SHALL ask for the number at once when it is opened, also by a link inside the UI or by back and forward, when it is shown again and when the device is back on the network, and then every 30 seconds, on /waiting every 5. It SHALL ask in one question with the file or folder that it shows when both are due, and SHALL wait up to 5 seconds for that question, so that the two go together; there is never more than one question under way. A hidden page SHALL ask nothing. Selected text SHALL not hold the number up. A failure SHALL count for the whole page as under An open page follows the disk, and SHALL never make a pause of 30 seconds longer.

The last number SHALL stay in the header from page to page, after a failure and after an answer without a number, until another one is there. A page that never had a number SHALL show none.

*Intent*: i-7145, i-0c53

#### Scenario: A new request and an open document  {#s-9312}

*Verification*: **executable**

- **GIVEN** an open document, and a request that waits
- **WHEN** an agent asks the human for something else, and later the request is answered; and another time while the page is hidden
- **THEN** the number in the header is one more, and then one less, after at most about 30 seconds, and at once when the hidden page is shown again

#### Scenario: No page shows a number when nothing waits  {#s-c3ac}

*Verification*: **executable**

- **GIVEN** a workspace in which nothing waits on the human
- **WHEN** a document, a folder, the list of all projects and an address with nothing to show are opened
- **THEN** each has the link Waiting, and none shows a number

#### Scenario: The pace of the number  {#s-d5be}

*Verification*: **executable**

- **GIVEN** a document, the list of all projects and an address with nothing to show, each open
- **WHEN** time passes, the page is hidden and shown again, text is selected, and the daemon does not answer for a while
- **THEN** each asks for the number when it is opened and every 30 seconds, and not in between; the document asks for it together with the file; the hidden page asks nothing, and at once when it is shown; with text selected only the number is asked for; and without answers the pause is never longer than 30 seconds

#### Scenario: The number stays from page to page  {#s-94fd}

*Verification*: **executable**

- **GIVEN** a page that shows a number
- **WHEN** a link is followed while the daemon has not answered yet, and when the answer has no number or there is none
- **THEN** the number stays as it was, and a page opened afresh without an answer shows none

### Requirement: Waiting on you  {#r-5e26}

The page /waiting SHALL show every request of /api/waiting, in its order. Each SHALL have, in this order:

1. the task's title, which links to the task's folder, and its project;
2. who asks, what for, and since when, as in "ui-advisor asks for decision, since Jan 1, 2:02 PM";
3. the question, rendered as Markdown; a request with no recorded question SHALL say that the question is in the task's comments, with a link there;
4. a line for each of these that applies: the text changed after the agent asked; the document is gone; it cannot be shown; a named heading is no longer in it, with that heading; only its first 1 MB is read;
5. the text of the named headings and no other part, or the whole document when none is named or none is left; and a link that opens the full document at the address the request gives;
6. the box and the buttons for its answer (The human answers on the page).

The text SHALL be rendered as on the document's own page (Markdown is rendered, Nothing from a document runs), with link definitions and footnotes that stand elsewhere in the document. Its links SHALL lead where they lead there, those of the question as from the task's folder; a link to a heading SHALL open the full document at that heading, and be plain text when there is no document; a footnote SHALL stay on the page, and lead to its own request's note. A text taller than 80% of the window SHALL be cut off there, with a button Show all that opens it in place; it SHALL open by itself when the keyboard or a jump moves into the part that is cut off, and SHALL stay open while the page is open and when the reader comes back to it by back or forward.

The page SHALL follow by itself: 5 seconds after each answer it asks for the number and the version, and when the version is another one it loads the requests, and where the links of those lead that are new or changed. A request that did not change SHALL not be drawn again, and the header SHALL have the number of the newest answer. The pauses, a hidden page, failures and the place of what is being read SHALL be as under An open page follows the disk and The reader is not disturbed, but for a selection: it stops neither the questions nor the drawing. While text is selected, only the requests that the selection touches SHALL stay as they are shown, also when they changed or are gone, and each SHALL be brought up to date as soon as the selection no longer touches it, because it ended or moved. A request that was answered here or has text in its box keeps its place when it is gone (The human answers on the page). What stays where it is on the screen SHALL be, when a line of selected text is in view, that line; else the first line in view that is still there; and only when none in view is, the nearest one before. When the daemon does not answer, the page SHALL keep what it shows and say that it may be out of date, until the next answer. When the requests could not be loaded as the page was opened, it SHALL say so and ask on at the same pauses, load them at the next question that is answered, and ask at once when it is shown again, when the network is back, and when it is reached by back or forward.

With nothing waiting, the page SHALL say "Nothing is waiting on you." It picks no project, fits a phone, and is reached from a link of the UI, by back and by forward as the other pages are.

*Intent*: i-7145, i-5f01, i-68ce

#### Scenario: Everything that waits  {#s-8bb7}

*Verification*: **executable**

- **GIVEN** a request of a project's task, one of a task of the workspace, and a task lent to an agent
- **WHEN** the link Waiting is tapped, a request's title is tapped, and back is pressed
- **THEN** the page lists the two requests and not the third, the longest waiting first, each with its title, project, who asks, what for, since when and the question rendered; the title opens the task's folder; and back shows the page again

#### Scenario: The text is there  {#s-aec6}

*Verification*: **executable**

- **GIVEN** a request that names a heading of a document, whose text has a table, a script written as HTML, a footnote and a link defined elsewhere in the document
- **WHEN** the page is opened
- **THEN** it shows all under that heading, rendered, with its footnote and link, and no other part; the script is text; and the link to the full document opens it at that heading

#### Scenario: A long text is folded  {#s-580d}

*Verification*: **executable**

- **GIVEN** two requests, one with a text taller than 80% of the window
- **WHEN** the page is opened, Show all is pressed, the page is left and back is pressed; and another time the keyboard moves to a link in the part that is cut off
- **THEN** only the long text has the button, both ways open it in place, and it is still open after back

#### Scenario: The text changed  {#s-8968}

*Verification*: **executable**

- **GIVEN** requests whose document was changed, lost the named heading, and was deleted
- **WHEN** the page is opened
- **THEN** the first shows the new text and says that it changed after the agent asked; the second also names the heading that is gone, and shows the whole document; the third says that the document is gone, and has no link to it

#### Scenario: A question that stands by itself  {#s-3992}

*Verification*: **executable**

- **GIVEN** a request that names no document, and one from before requests had a question
- **WHEN** the page is opened
- **THEN** the first shows its question and the way to its task, and no text; the second says that the question is in the task's comments, and links there

#### Scenario: Nothing waits  {#s-ceec}

*Verification*: **executable**

- **GIVEN** a workspace in which no task waits on the human
- **WHEN** the page is opened
- **THEN** it says "Nothing is waiting on you." and shows no number

#### Scenario: Links of a request  {#s-cb54}

*Verification*: **executable**

- **GIVEN** a request with a relative link, a link to a heading, a link to a missing file and a footnote in its text, and a relative link and a link to a heading in its question, and another request with a footnote of the same name
- **WHEN** the page is opened
- **THEN** the relative links lead to the files they name, the links to a heading to the full document, the missing one is text, and each footnote leads to the note of its own request; where there is no document, a link to a heading is text

#### Scenario: An answer given elsewhere  {#s-af4a}

*Verification*: **executable**

- **GIVEN** the page open with two requests
- **WHEN** an agent records the human's answer to one, and the human returns the other with their own command
- **THEN** each time the request is gone after the next question, unless the reader has selected text in it, and the number in the header is one less, with nothing done on the page; then the page says that nothing waits

#### Scenario: A new request and an open page  {#s-da78}

*Verification*: **executable**

- **GIVEN** the page open, with a long text that was opened
- **WHEN** an agent asks the human for something, and the document of the first request changes
- **THEN** after the next question the new request is there and the number is one more; the new text is shown with the line that it changed, and is still open; a request that did not change keeps its elements, and its links are not looked up again

#### Scenario: Reading on while requests come and go  {#s-d448}

*Verification*: **executable**

- **GIVEN** the page scrolled to the middle of its second request of three
- **WHEN** the first request goes; text in the second and third is selected, and another comes, the second goes and the third changes; and the selection ends
- **THEN** what is read stays where it is on the screen; while text is selected the new request is there, and the second and third stay as they were with the selected text, though the number tells how the tasks stand; and when the selection ends they are brought up to date, with no new question

#### Scenario: The request above the one being read goes  {#s-bffd}

*Verification*: **executable**

- **GIVEN** the page scrolled so that the last lines of its second request of three are at the top of the window and the third is being read below them; or so that the end of the first, a short second one and the start of the third are in view
- **WHEN** the second request goes, with no text selected, or with text selected in the third
- **THEN** in the first case the third stays where it is on the screen, with a selection or without; in the other case the selected text stays where it is, and without a selection the end of the first does

#### Scenario: A selection that moves to another request  {#s-9866}

*Verification*: **executable**

- **GIVEN** the page open with two requests and text selected in the first, which was answered meanwhile and stays
- **WHEN** the selection moves into the second, with no moment without one
- **THEN** the first is gone, with no new question, and the text in the second stays selected

#### Scenario: The requests cannot be loaded at first  {#s-e882}

*Verification*: **executable**

- **GIVEN** the page opened while the daemon does not answer, or answers the requests with an error, and a request that waits, or none
- **WHEN** the daemon answers again and nothing is done on the page; the network comes back; or another page is opened and back is pressed
- **THEN** the page says that it cannot show this, and then shows what waits: after the next question, at once, and at once

#### Scenario: The daemon does not answer  {#s-f23e}

*Verification*: **executable**

- **GIVEN** the page open with a request
- **WHEN** the daemon does not answer, and then answers again
- **THEN** the request stays, under a line that the page may be out of date, and the line goes with the answer

#### Scenario: The page on another device  {#s-4b5a}

*Verification*: **executable**

- **GIVEN** a device that logs in at /waiting
- **WHEN** the page is opened after the login, and another time the login has ended meanwhile
- **THEN** it shows the requests and the "Log out" button, and the page is loaded again with no error shown

### Requirement: The human answers on the page  {#r-eb9a}
Under its text, each request on /waiting SHALL have a box and buttons for its answer: where approval is asked a box "Comments" with the buttons "Approve", "Approve with these comments" and "Submit comments", else a box "Answer" with the button "Send answer". Approve SHALL be off while the box has text, every other button while it is empty or blank, both that approve while the document that is named cannot be shown, and all while an answer is sent; a line under the buttons SHALL say why one is off. Every button SHALL be at least 44 px high. Where /api/waiting says that whoever asks cannot answer, there SHALL be no box and no button, but a line that answering needs a login, with "flume help web". No other page SHALL have any of this.

A press SHALL send the answer with the hash of the text that was shown first, or that the human agreed to. When the document is another one than that, seen by the page itself or from the daemon's refusal, the page SHALL show the new text and "This text changed while you had it open.", after a press also "Your answer was not sent."; a selection SHALL not hold the old text then; and the buttons SHALL be off until "Go on with the new text" is pressed. What is in the box SHALL stay.

In place of a request that was answered here, its title and one line SHALL stand until the page is left, where the buttons were, and the next request SHALL stay where it is on the screen, so that a second tap meets nothing: which answer it was, and who hears of it:

| How it stands with the agent | The line says |
|---|---|
| can be woken | Flume notifies scout. |
| not running | scout is not running. It gets the answer when it is started. |
| no way | scout runs, but flume cannot wake it. It gets the answer with its next flume command. To tell it now, give it this line: flume agent notifications read |
| not notified | Flume could not notify scout. Tell it yourself: flume task show ID comments |
| no agent | There is no agent scout any more, so nobody is told. Give the task to another agent. |
| nobody | The task belongs to no agent, so nobody is told. |

A line to give to an agent SHALL have a button that copies it, where the browser lets the page do that.

When a request waits no more and was not answered by this press, be it that the press is refused for that or that the request goes while its box has text, a note SHALL stand in its place until the page is left: "Answered already", by whom, when and which answer it was, or that it was taken back; a link to the task's comments; and what was typed, with "Discard". Over what was typed the note SHALL say that it was not recorded only where that is certain: where somebody else recorded the answer, it was recorded by command, or the request was taken back. Where the human answered in the web UI, it SHALL say that this answer may already hold it, as the reply to a press can be lost. The page SHALL learn who answered without sending anything that could be taken for an answer.

When the daemon refuses an answer otherwise, or cannot record it, the page SHALL show its message. When no reply comes in 30 seconds, or none at all, or an error of 500 or more that is not the daemon's own, such as a proxy's, it SHALL first ask what became of the request, and then say that the daemon did not answer. Both times what was typed and the buttons SHALL stay. After each answer the page SHALL ask the daemon at once.

What is typed SHALL be kept in the browser's tab at each change, for its request alone, so that it is there again after a reload and after the login that an ended login leads to. It SHALL go when the answer is taken, with Discard and with Log out. When the request waits no more as the page is opened, it SHALL stand at the top, in such a note. In a browser that keeps nothing, the page SHALL work and remember nothing.

Typing SHALL hold nothing back: a selection in a box is none of the page's, and no drawing SHALL take away the focus or the caret. What stays where it is on the screen SHALL be the buttons or the line in their place when an answer was pressed, else the box that has the focus, when it is in view, and then what Waiting on you says.

*Intent*: i-87c8, i-68ce, i-5f01, i-6644

#### Scenario: Pressing Approve  {#s-27ea}

*Verification*: **executable**

- **GIVEN** the page open with a request for a decision about a document, whose owner does not run, and another request
- **WHEN** Approve is pressed
- **THEN** the task has the answer, approved; in place of the request stand its title and "Approved. scout is not running. It gets the answer when it is started.", also after the next question; the number is one less at once; and when the page is opened anew, the line is gone

#### Scenario: The buttons and the box  {#s-67e9}

*Verification*: **executable**

- **GIVEN** the page open with a request for a decision
- **WHEN** the box is empty, holds only spaces, and holds text; and "Approve with these comments" is pressed, and for another request "Submit comments"
- **THEN** with no text only Approve is on, with text the other two, each time with a line that says why; the tasks' comments hold the words as they were typed, one approved with comments and one not approved

#### Scenario: A request that asks for no approval  {#s-a730}

*Verification*: **executable**

- **GIVEN** the page open with a request for input
- **WHEN** an answer is typed and "Send answer" is pressed
- **THEN** there was no button to approve; the answer is on the task; and the line begins with "Answer sent."

#### Scenario: The text changes while the page is open  {#s-2a7e}

*Verification*: **executable**

- **GIVEN** the page open with a request about a document, comments in its box, and its text selected
- **WHEN** the document changes and a button is pressed before the page has seen it; and another time the page sees it first, with no press
- **THEN** both times the new text is shown with "This text changed while you had it open.", and only the first time with "Your answer was not sent."; the comments are still in the box, the buttons are off, and nothing is on the task; after "Go on with the new text" the answer is taken

#### Scenario: A request that was answered already  {#s-5174}

*Verification*: **executable**

- **GIVEN** the page open with four requests, two of them with text in their boxes
- **WHEN** an agent records the answer to one with text, takes back the other with text, and records the answers of the third, without text, whose button is pressed before the page knows, and of the fourth, which is left alone
- **THEN** in place of the first three stand a note who answered, when and which answer it was, or that it was taken back, and a link to the comments; what was typed stands there until Discard is pressed; the fourth is gone; and no answer changed

#### Scenario: An answer that was not recorded  {#s-5a3b}

*Verification*: **executable**

- **GIVEN** the page open with a request and text in its box
- **WHEN** the daemon answers 500 with a reason; no reply comes and the answer was not taken; and no reply comes, or a proxy's 502, though the answer was taken
- **THEN** the first two times the page shows the reason, or that the daemon did not answer, and the text and the buttons are there; after that it says "Answered already, by you", and that this answer may already hold what was typed, never that it was not recorded

#### Scenario: Who hears of an answer  {#s-7f3b}

*Verification*: **executable**

- **GIVEN** the page, and a daemon that says of an agent each of the states
- **WHEN** an answer is given
- **THEN** the line says what the table above says for each, and the line to give to an agent has a button that copies it, or none where the browser has no way to copy

#### Scenario: No text to show  {#s-5614}

*Verification*: **executable**

- **GIVEN** the page with a request about a document that is gone
- **WHEN** the box is empty, and when it has comments
- **THEN** neither button that approves is on, and the line says why; the comments can be sent

#### Scenario: No login on another device  {#s-87d0}

*Verification*: **executable**

- **GIVEN** a daemon that says that whoever asks cannot answer
- **WHEN** the page is opened
- **THEN** the request is shown, with no box and no button, and a line that names flume help web

#### Scenario: What was typed stays  {#s-ed71}

*Verification*: **executable**

- **GIVEN** the page with text in the boxes of two requests
- **WHEN** the page is loaded again; an answer meets a login that has ended and the page is opened after it; one request is answered meanwhile, by an agent, and another time by the human's own press whose reply never came; Discard is pressed; and Log out is pressed
- **THEN** the text is there again each time; for the request that was answered it stands at the top, in a note who answered, which says that the text was not recorded, and for the human's own press that this answer may already hold it; and after Discard and Log out nothing of it is left in the browser

#### Scenario: Only requests can be answered  {#s-8796}

*Verification*: **executable**

- **GIVEN** a task that waits on the human, with a document
- **WHEN** the document, the task's folder and the list of projects are opened
- **THEN** none has a box or a button to answer

#### Scenario: Typing while requests come and go  {#s-16d0}

*Verification*: **executable**

- **GIVEN** the page with the focus in the box of its second request of three, and text selected in that box
- **WHEN** the first request goes and the third changes
- **THEN** the first is gone and the third shows its new text; the box stays where it is on the screen, with the focus and the selection

### Requirement: Agents that do not know yet  {#r-fa15}
Above the requests, /waiting SHALL show a section "Agents that do not know yet" when untold of /api/waiting has any, and only then: for each the task's title, which links to its folder; which answer waits, and since when; and the words of the table above for "not running" and "no way", and for "can be woken" "Flume tried to wake scout, and it has not read the answer yet. To tell it now, give it this line: flume agent notifications read". It SHALL follow as the requests do.

*Intent*: i-5cc2, i-87c8

#### Scenario: Who does not know an answer  {#s-4aa2}

*Verification*: **executable**

- **GIVEN** the page, and agents that have not read an answer, one in each state
- **WHEN** it is open, and then one of them reads
- **THEN** the section lists each with its task, which answer, since when and the words of its state; the one that read goes after the next question; and with none left there is no section

### Requirement: The title of a page  {#r-6a7f}

A page's title SHALL be short, and SHALL begin with what sets the page apart, as a browser tab cuts off the end. It SHALL be:

| Page | Title |
|---|---|
| A file in a task's folder | its name, without `.md`, and the task's title: `intent - Show the title - flume` |
| A task's folder | the task's title: `Show the title - flume` |
| Any other file | its name and its folder's: `documents.md - specs - flume` |
| A file at the top of a project | its name and the project's: `README.md - web - flume` |
| Any other folder | its name and the project's: `specs/ - web - flume` |
| The top of a project | `web - flume` |
| All projects | `flume` |
| What waits on the human | `Waiting on you - flume` |

A page that cannot be shown SHALL have the title its address gives. The task's title is the one in its `task.yaml`. Until it is there, and where it cannot be read, the name of the task's folder SHALL stand in its place. The page SHALL NOT wait for it. It SHALL be asked for once on coming to a task, and not again until the reader has left the task.

*Intent*: i-68ce, i-0c6d, i-0c53

#### Scenario: A task's pages  {#s-13ab}

*Verification*: **executable**

- **GIVEN** a task whose title has a colon and is quoted and wrapped over two lines in task.yaml
- **WHEN** a part, task.yaml and the task's folder are opened, the folder also without its last slash
- **THEN** the titles are the part's name without .md and the task's title, task.yaml and the task's title, and the task's title alone, each followed by flume

#### Scenario: A task whose title cannot be read  {#s-0a6a}

*Verification*: **executable**

- **GIVEN** tasks whose task.yaml cannot be fetched, is not valid YAML, or has no title, an empty one or a number for one
- **WHEN** a part of each is opened
- **THEN** the part is shown, and its title has the name of the task's folder in place of the task's title

#### Scenario: The titles of other files and folders  {#s-7976}

*Verification*: **executable**

- **GIVEN** a project with a file in a folder and a file at its top
- **WHEN** each file, the folder with and without its last slash, the top of the project, All projects and /waiting are opened
- **THEN** each has the title of the table, and the folder has the same one both times

#### Scenario: Moving between the parts of a task  {#s-4e2c}

*Verification*: **executable**

- **GIVEN** a part of a task, open with its title
- **WHEN** another part is opened from the header, and then back and forward are pressed
- **THEN** each part has its own title with the task's, at once, before the part's text has arrived

#### Scenario: What a title costs  {#s-08c3}

*Verification*: **executable**

- **GIVEN** a task with several parts, and a folder with a task.yaml that is not a task's
- **WHEN** a part is opened, then others and back, then a page outside the task, then the task again, then files and folders outside any task
- **THEN** the task's task.yaml is asked for once on coming to the task and once more on coming back to it, and nothing is asked for a title anywhere else

### Requirement: Markdown is rendered  {#r-6e57}

A Markdown file's page SHALL render the whole text at once, with GitHub's additions: headings, tables with a header row, block quotes, nested and numbered lists, fenced code and task boxes each in its form. A table, code block or line too wide for the screen SHALL scroll in its own box, not the page. Raw HTML SHALL be shown as text and never run.

*Intent*: i-68ce

#### Scenario: Each element in its form  {#s-36c6}

*Verification*: **executable**

- **GIVEN** a document with a table, a block quote, a nested numbered list, a fenced code block and a task list
- **WHEN** it is opened
- **THEN** the table has a header row and no pipes, the quote and the nested list keep their form, the code is unchanged and the task boxes are checked and unchecked

#### Scenario: Raw HTML is text  {#s-5b18}

*Verification*: **executable**

- **GIVEN** a document with a script element and a bold element written as HTML
- **WHEN** it is opened
- **THEN** both are shown as the text they are and the script does not run

### Requirement: Front matter  {#r-ac50}

A leading block between --- lines of a Markdown or text file, other than a YAML file, SHALL be shown above the body as a Details line, folded, that opens a table of its keys and values.

*Intent*: i-68ce

#### Scenario: Details  {#s-03fb}

*Verification*: **executable**

- **GIVEN** a document with front matter
- **WHEN** it is opened
- **THEN** a folded Details line holds a table of the keys and values and the body does not repeat them

### Requirement: Links and images  {#r-c06a}

A relative link, a path from the repo's top and a wiki link that lead to a file or folder of the same repo SHALL open its page; a wiki link of a bare name SHALL do so when exactly one Markdown file has that name. A link to a hidden file SHALL open its page too. A URL SHALL open as a link. A link to what cannot be shown SHALL be shown as text. An image of the same repo SHALL be shown in place, and an image of another site as a link to it.

*Intent*: i-68ce

#### Scenario: Links of a document  {#s-5e6b}

*Verification*: **executable**

- **GIVEN** a document with a relative link, wiki links with and without a label, a URL, links to missing files, an image of the repo and an image of another site
- **WHEN** it is opened and a wiki link is followed
- **THEN** the links to files of the repo lead to their pages, the missing ones are text, the repo's image is shown, the other image is a link, and the link's page opens

#### Scenario: Links to a hidden file  {#s-694f}

*Verification*: **executable**

- **GIVEN** a document with a relative link and a wiki link to a file in a hidden folder
- **WHEN** it is opened and the relative link is followed
- **THEN** both are links to the file's address, and the file is shown

### Requirement: Other files  {#r-5768}

A text file's page SHALL show its text unchanged in a fixed width font, long lines scrolling in their own box, and SHALL say when only the first 1 MB is shown. An image in a folder SHALL open by itself.

*Intent*: i-68ce

#### Scenario: Plain text  {#s-6289}

*Verification*: **executable**

- **GIVEN** a YAML file and a TypeScript file
- **WHEN** each is opened
- **THEN** its text is shown unchanged

#### Scenario: A cut file  {#s-c87a}

*Verification*: **executable**

- **GIVEN** a text file over 1 MB
- **WHEN** it is opened
- **THEN** the page says how large it is and that only the first 1 MB is shown

#### Scenario: An image opens by itself  {#s-657b}

*Verification*: **executable**

- **GIVEN** a folder holding an image
- **WHEN** the image is tapped
- **THEN** the browser opens the image itself

### Requirement: Contents  {#r-5787}

A document with headings SHALL have a Contents button that opens a sheet of them; choosing one SHALL close the sheet and go to that heading, with no new history entry.

*Intent*: i-68ce

#### Scenario: Jump to a heading  {#s-eadb}

*Verification*: **executable**

- **GIVEN** a document with two headings
- **WHEN** Contents is opened and the second heading chosen
- **THEN** the sheet closes, the page goes to the heading and the history has no new entry

### Requirement: Finding a document  {#r-02c3}

The pages SHALL have at the top a field that finds a file of the picked project, or of all, by letters of its name or path in order with gaps allowed, showing at most 7 results that open on a tap, or the chosen one on Enter; a ticket ID and Enter SHALL open that ticket's file, in whatever project it is. Hidden files SHALL not be found. When nothing matches in one project the pages SHALL offer to search all projects. The documents last opened on the device SHALL be listed under Recent.

*Intent*: i-68ce

#### Scenario: Find and open  {#s-2b1a}

*Verification*: **executable**

- **GIVEN** a project with files
- **WHEN** letters of a name are typed and the result tapped, then others and Enter, then an earlier one is chosen under Recent
- **THEN** each opens its file

#### Scenario: Search all and ticket IDs  {#s-bb7b}

*Verification*: **executable**

- **GIVEN** a ticket file in the flume root and another project picked
- **WHEN** a name that only the root has is typed and all projects are searched, and then the ticket's ID is typed and Enter pressed
- **THEN** the file is found in the root, and the ticket's file is opened

#### Scenario: Hidden files are not found  {#s-b52b}

*Verification*: **executable**

- **GIVEN** a project with a file in a hidden folder
- **WHEN** the file's name is typed with the project picked, and all projects are then searched
- **THEN** no file matches in either

### Requirement: The pages behave as web pages  {#r-cfab}

Each move to a folder or file SHALL be a new history entry, and back and forward SHALL show the folders and files again at the scroll position they were left at. The text of documents and files SHALL be selectable with the browser's own selection.

*Intent*: i-0c6d

#### Scenario: Back and forward  {#s-2d7b}

*Verification*: **executable**

- **GIVEN** a folder holding two documents that link one to the other
- **WHEN** the folder, the first and then the second are opened, and back is pressed twice and then forward
- **THEN** the folder is shown again where it was left, and forward shows the first document where it was left

#### Scenario: Nothing blocks selection  {#s-fc5e}

*Verification*: **executable**

- **GIVEN** the built UI
- **WHEN** its styles and scripts are read
- **THEN** none of them turns off text selection or takes over copying

#### Scenario: A link from flume ui link opens the file  {#s-8f99}

*Verification*: **executable**

- **GIVEN** a running daemon and a document in a project, with All projects picked on the device
- **WHEN** flume ui link is run on the document and the address it prints is opened afresh
- **THEN** the document is shown rendered and the picker names its project

### Requirement: The pages on a device that logs in  {#r-3d22}

The pages SHALL show a "Log out" button in their header when /api/login says that the browser is logged in, and only then; when that request fails, the pages SHALL work as without it. Pressing it SHALL forget what was typed for a request and not sent, log out and load the page again. When the daemon answers any of the pages' requests with 401, the pages SHALL load again, which shows the login at the same address, and SHALL show no error before that.

*Intent*: i-af3e

#### Scenario: The button is there when logged in  {#s-4803}

*Verification*: **executable**

- **GIVEN** the pages on a device that is logged in, on this computer, and where the request for /api/login fails
- **WHEN** a document is opened
- **THEN** each shows the document, and only the first has the "Log out" button

#### Scenario: Pressing the button  {#s-4213}

*Verification*: **executable**

- **GIVEN** the pages on a device that is logged in
- **WHEN** "Log out" is pressed
- **THEN** the browser posts to /api/logout and then loads the page again

#### Scenario: The login ended meanwhile  {#s-f6e6}

*Verification*: **executable**

- **GIVEN** an open page on a device whose login has ended
- **WHEN** a link to another document is followed
- **THEN** the page is loaded again at the new address, and no error is shown; so it is, with nothing done on it, when the question for the number finds the login ended on a page that shows no file

### Requirement: The build  {#r-7403}

npm run build SHALL build the pages into ui/dist/, loading scripts and styles only from files under /ui/, with no script or style written into the page.

*Intent*: i-68ce

#### Scenario: Nothing inline  {#s-802a}

*Verification*: **executable**

- **GIVEN** the flume source
- **WHEN** the UI is built
- **THEN** its page names only files under /ui/, each of them built, and holds no inline script and no style element
