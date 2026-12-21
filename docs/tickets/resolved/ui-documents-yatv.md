---
id: fl-yatv
title: "Web UI: read the workspace's documents from the phone over Tailscale (read-only)"
kind: feature
created: 2026-12-21
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-jz9b]
resolved: 2026-12-21T23:19:18Z
---

**Adds intent (areas ui and workspaces) and changes the architecture (adds a build step). Approved by the human, 2026-12-21: "I approve, let's build!" (P8; see the Discussion).**

## The ask

Read a workspace's documents from the phone, over Tailscale: the documents in the flume root (the tasks repo) and in each project the workspace hosts. Read-only. Part of flume, served by the daemon. The human wants it prioritized.

## Design

By the advisor with the human, 2026-12-21; approved by the human. What is not the human's word is recorded under Assumptions.

### What the human sees

- **Project picker** in the top bar: the flume root, each project, and "All projects". Normally one project;
  the choice is remembered on the device. On a new device it starts on the flume root (the one the workspace's
  settings name). It sets where the Docs pages start and what the search looks through.
- **Find a document**, always at the top of the Docs pages, as bridle-ui's picker (ui-4a7d, research m2pz): type
  a few letters of a file's name, in order with gaps allowed; up to 7 results on a phone, each the file name in bold
  with its folder muted under it (and its project when on "All"); tapping a result opens it, with no Open button;
  a ticket ID (`yatv` or `fl-yatv`) and Enter opens that ticket. Rows big enough for a finger, a 16px field, arrow
  keys and Enter on a keyboard. When nothing matches in one project, it offers to search all projects. Names and
  paths only, not the text inside documents.
- **Recent**: a small dropdown off the search field lists the last few documents opened on this device. It never
  fills the page.
- **Recently changed**: a list of the documents most recently changed on disk, in the picked project (or all),
  newest first, each with when it changed. "Changed on disk" is enough: no git history is read.
- **All projects** `/docs`: the flume root first, then each project the root lists that is on disk, each a link.
  With one project picked, `/docs` opens that project's top folder.
- **A folder** `/docs/<repo>/<folder>/`: its sub-folders, then its files that can be shown (below), by name. Each line shows the
  file's name and when it last changed on disk. A path line at the top links back up each level.
- **A document** `/docs/<repo>/<path>.md`: the file rendered, under a path line like the folder's. `<repo>` is
  the root's folder name or the project's name.
- **Another text file** (`/docs/<repo>/<path>`): its text as it is, in a fixed-width font, unstyled for now (no
  syntax colours), long lines scrolling sideways in their own box, under the same path line.
- **An image**: tapping it in a folder opens the image by itself, as the browser shows it. Not embedded in a page.
- **Contents**: a button on a document opens a sheet of its headings; tapping one jumps to it.
- The pages are made for a phone first: one column, readable text size, no sideways scrolling of the page
  itself. They follow the device's light or dark mode.

### Rendering (the primary thing)

- **A React UI built with Vite**, as in bridle-ui and as docs/design/stack.md already says ("the React UI"). The
  human decided this (Discussion, 2026-12-21). This adds flume's first build step.
- **The build**: the UI's source and its build live in the flume repo; the daemon serves the built files and
  answers every `/docs` path with the UI's page. Assumed: the built files are not committed; after a pull the
  human runs one command (`npm install`, then the build script), the same at home and at work, where packages come
  through the mirror. When the built UI is missing or older than its source, `flume serve` still starts, the API
  works, and the pages and `flume doctor` say which command to run. Alternative: commit the built files so a pull
  needs no build, at the cost of generated files in git.
- **The data**: the UI reads the documents through new read-only API requests: the list of repos, a folder's
  entries, and a file's text. The daemon reads the files; the UI never reads them itself.
- **Markdown**: `react-markdown` with `remark-gfm` (GFM: tables, task lists, strikethrough, fenced code,
  autolinked URLs), the whole document parsed once. Plain CSS of flume's own, no CSS framework (Tailwind's reset
  stripped bridle-ui's tables).
- **The text goes to the renderer untouched**, the whole file at once (bridle-ui's bug was cutting it first).
- **Front matter**: a leading `---` block is shown above the body, for any file, folded by default into a
  "Details" line; tapping it opens a two-column key/value table.
- **Links**: relative links and repo-relative paths (`docs/...`) to a Markdown file of the same repo open its
  page; `[[target]]` and `[[target|label]]` open the target's page when it resolves in the same repo, else show
  as plain text; URLs open as links. A link to a missing file shows as text, not a broken page.
- **Images** a document names in the same repo are shown in place.
- **Raw HTML in a document is shown as text, never run.** Every page is sent with a Content-Security-Policy that
  allows only flume's own scripts and nothing from other sites.
- **Styles to get right** (bridle-ui's lessons): tables with borders, padding and a header row, a wide table
  scrolling sideways in its own box; code blocks the same; block quotes; nested and numbered lists keeping their
  form; headings; task list boxes.

### Which files

- In each repo, the files git does not ignore: tracked ones and new ones not yet committed, as they are on disk
  now (the current branch's working copy). Nothing under `.git/`, nothing git ignores. Of those:
  - **Markdown** (`.md`), rendered.
  - **Common text and code files**, as plain text: e.g. `.txt`, `.yaml`/`.yml`, `.json`, `.csv`, `.toml`, `.ts`,
    `.tsx`, `.js`, `.py`, `.sh`, `.css`, `.html` (shown as text, never as a page), and files with no extension that
    are text. The worker keeps the list in one place; adding a type is a one-line change.
  - **Images** (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.svg`), opened on their own. An SVG is sent with a
    Content-Security-Policy that runs no script.
  - A text file over 1 MB shows its size and the first 1 MB, with a note that it is cut.
- Any other file (other binaries) is not listed. Any other path answers 404, and so does a path that leads outside its repo (`..`, a symbolic link out).
- The flume root is the tasks repo: tasks, workflow, roles, guides, roadmap. Flume's own source is not a part of
  it unless the workspace lists flume as a project.

### Reaching it from the phone

- **A fixed port**: a new setting `daemon_port` in the workspace's `.flume/config.yaml` (this computer's, not in git; i-48be),
  beside `ui_url`. When set, the
  daemon always listens on that port and `flume serve` needs no `--port` (`--port` still overrides it for one run).
  Unset, the daemon picks a free port, as today. Each workspace on the computer sets its own.
- **The daemon still listens on 127.0.0.1 only.** The human puts `tailscale serve` in front of it, once, by hand,
  on the same port number on the tailnet side: `tailscale serve --bg --https=<daemon_port>
  http://127.0.0.1:<daemon_port>` (the tailnet address and 127.0.0.1 are different addresses, so the same number
  works). Flume never runs Tailscale.
- **The UI's address**: a new setting `ui_url` in the workspace's `.flume/config.yaml` (i-48be), the
  address the human opens on the phone, e.g. `https://remus.tailbc91f5.ts.net`. The port can be left out: when
  `ui_url` has no port and `daemon_port` is not 80 or 443, flume adds `:<daemon_port>` to it. A port written in
  `ui_url` is used as written. Unset by default: then the
  UI is reached on this computer only. When set, its host name is the one other host the daemon answers: a request
  whose Host header is that name is served
  **only** what reading needs: GET and HEAD of the `/docs` pages, the built UI's files, the read-only document
  API requests and the images. Anything else from such a host answers 403: every other API request, and any
  request that is not GET or HEAD. Requests from localhost are served as today. So the phone can read, and
  nothing it sends can change anything, until the login (fl-7933).
- When `ui_url` is set and `daemon_port` is not, `flume serve` and `flume doctor` say to set `daemon_port`.
- `flume doctor` reports, when `ui_url` is set, the address to open on the phone (the doctor check only reads
  settings; it does not call Tailscale).

### Links agents give the human

- **Every folder and file has its own address** (a deep link): opening it fresh, on the phone, goes straight to
  that file or folder, with the project picker set to its project.
- **`flume ui link [<path>]`** prints that address for a file or folder, so an agent can hand it to the human;
  with no path, the UI's home address. `ui` is a new command group, a place for the UI's commands to come. `<path>`
  is a path to a file or folder in the workspace, as the agent sees it from where it runs (relative to the current
  folder, or absolute). It uses `ui_url`; with `--json`, one object with the url. With no `ui_url` set, it prints
  the address on this computer (`http://127.0.0.1:<port>/...`) when the daemon is running, else says on standard
  error that no address is configured and exits 1. A path outside the workspace, or one the UI does not show,
  exits 1 with the reason. It reads the settings and the daemon's address; it changes nothing.
- **Agents are told** (P5): the base instructions say to give the human `flume ui link <path>` when they name a file
  for the human to read.

### Behaving like a web page

- **Browser history**: every move to a folder or file is a new page in the browser's history. Back and forward
  open the previous folders and files, as they were, at the scroll position they were left at. Opening the search
  or the Contents sheet does not add a history entry.
- **Selecting text**: the text of documents, text files and code can be selected, copied and pasted with the
  phone's and the browser's own selection. Nothing on these pages blocks or replaces it.

### Assumptions (advisor, 2026-12-21; rule assume-and-record)

- Task IDs in a document's text are not turned into links (no task page exists yet); the search opens a ticket
  by its ID. A small follow-up if the human misses it.
- A folder with no file that can be shown under it is not listed.
- The search looks through every file that can be shown, not only Markdown.
- Images in a Markdown document are still shown in place, as before (png, jpg, gif, webp, svg).
- Works at work on the same computer through localhost; Tailscale is the human's choice per machine and is off by
  default (P4).

### Architecture and docs changes

- docs/architecture.md, the parts table: the web UI row becomes "shows the tasks, and the workspace's documents
  read-only"; the daemon's "must not" keeps "listen beyond this computer", and adds after it: "answer another
  host name than localhost, except the UI's address in the workspace's settings, and then only for the read-only
  pages".
- docs/architecture.md, "How the parts communicate": add "**Browser to daemon**: the web UI's built files and
  the API, on the same address. From a host name the workspace allows (the human's Tailscale), only what the
  read-only pages need."
- docs/architecture.md, "What the environments allow": "no build step" becomes "one build step, for the web UI";
  "The implementation today" adds the UI's folder and its build.
- docs/design/stack.md: add that the web UI is built with Vite, and how the build is run after a pull.
- design/specs/api.md r-5e1b (foreign Host refused): it now allows the configured host names for the document
  pages only. New spec file design/specs/documents.md for the pages (rule specs-for-every-surface).
- design/specs/cli.md: `flume ui link`, with `--json` (rules cli-json-output, cli-current-project). The `ui_url` and
  `daemon_port` settings of `.flume/config.yaml`, in the cli spec beside the others. The base instructions: the line on giving the human `flume ui link`.
- User doc: how to put `tailscale serve` in front, with the setting.

### Lessons from bridle-ui (read 2026-12-21, jonathanbranam/bridle-ui)

- React with `react-markdown` and `remark-gfm`, Tailwind, Vite; one component (`src/Md.tsx`) renders everything.
- Its document page (design/specs/document.md, r-4ac7): GFM; front matter as a key/value table; URLs,
  `[[wiki links]]` and `docs/...` paths as links; a ticket ID as a link when it resolves.
- What went wrong: the page cut the text into blocks for comments before rendering, so tables showed as raw pipes
  and quotes and numbered lists lost their form (bridle-ui hqe4, kqsp); Tailwind's reset stripped table borders
  and padding. Their fix: parse the whole document once and style every element.

### Not in this ticket

The board, task and roadmap pages (design/specs/ui.md; the mockup shows them as greyed tabs), agent management in
the UI, comments and review, login (fl-7933), searching the text inside documents.

---

## Intent

New area `ui`: new files docs/intent/ui.md and docs/provenance/ui.md, items i-68ce, i-0c6d and i-5cc2. Area
`workspaces` (docs/intent/workspaces.md and its provenance): new items i-48be and i-6093. Touches i-65b3 (the workspace is one
folder: the pages show its repositories) and i-7685 (the flume root).

## i-68ce The human can read the workspace's documents from another device

The human can read the documents of the flume root and of every project in the workspace from their phone or
another device of theirs, rendered as they are meant to look: tables, lists, quotes, code and front matter. Their
other text files, code and images can be read there too. One
address per workspace. Reading only: nothing on these pages changes anything.

Why: the human works remotely, using Claude Code on the phone through Remote Control, and needs to open and
review the tasks and files in the flume root and the design documents of each project. Badly rendered Markdown
(tables as raw pipes) makes a document unreadable on a phone, so rendering is the primary thing.

## i-0c6d An agent can hand the human a link to any file

An agent can find the address at which the human opens any file or folder of the workspace, and give it to the
human, who opens that file directly. The address the human uses is set in the workspace's settings on this computer. The pages behave as web
pages do: back and forward go through the files and folders opened, and text can be selected, copied and pasted.

Why: the human, working from the phone, reviews what an agent points them to; a link that opens the file itself,
in a page that works like any other, saves finding it by hand on a small screen.

## i-5cc2 Flume is reached from elsewhere only by the human's choice

Flume answers only on this computer unless the workspace's settings name the other ways it may be reached, such as
the human's private Tailscale network. What is reached that way is read-only until there is a login. Flume never
opens itself to a network by itself.

Why: the daemon has no login and trusts whatever reaches it on this computer. Opening it further is the human's
decision, made per workspace and per machine, and must not let a device change the work.

## i-48be The computer's own settings live in the workspace folder, outside git

The workspace folder's `.flume/config.yaml` holds what belongs to this computer and this copy of the workspace:
which repository is the flume root, and values that may differ from one computer to the next, such as the daemon's
port, the address the human opens the UI at, whether the daemon pushes, and how many agents may run. It is never
in git and never travels with a clone: a new computer writes its own.

Why: these values are true of one machine, not of the work. Free ports vary between machines, each machine has its
own host name, and what one machine may do another may not. A value carried in git would be wrong on the next
computer that clones the root.

## i-6093 What the work needs is configured in the flume root, in git

Settings that describe the work and how it is done, and are the same on every computer, live in the flume root and
are kept in git: the projects and where to clone them from, the workflows and which project follows which, packs,
roles and guides. The test for a new setting: if it would be the same on another computer that clones the root, it
goes in the root; if it could differ, it goes in `.flume/config.yaml` (i-48be).

Why: the root is the record (P6) and rebuilds the workspace on a new computer (i-c81d), so what the work depends on
must travel with it and keep its history.

---

## Provenance

### i-68ce

The human, 2026-12-21 (to the advisor, verbatim), on the why: "the human works remotely using mobile claude code
over remote control and needs to be able to open and review tasks and files in the flume repo as well as various
design documents from each code repo."

The human, 2026-12-21 (to the aide, verbatim): "One thing I'd like to prioritize is some form of flume UI that I
can reach from my phone over tailscale to review documents in the flume repo itself, and also documents in a
project hosted by the flume workspace; ideally both would be possible." And: "one address per workspace is fine,
the issue with bridle is that i work across many repos that can't be combined." And: "it needs to render markdown
properly, is the primary thing, and look at bridle's solution for how that has been implemented."

The human, 2026-12-21 (to the advisor, verbatim): "it should show common text file types and code as well,
unstyled for now: yaml, json, csv, python, typescript, txt, things like that. Ideally also allow viewing images by
opening them separately, doesn't have to be embedded, could just open separately."

Rejected: a separate project (the human chose flume, served by the daemon); one site for every workspace as in
bridle's gateway ("bridle is a multiple-machine solution and flume is not that yet and may never will be");
comments and review on the pages ("difficult to use effectively from a mobile device"); pages the daemon renders
as plain HTML with no build step, proposed by the aide and the advisor to keep flume free of a build (the human,
2026-12-21: "nah, there's no reason for that. just add a build step" and "flume ui is going to be a full-featured
solution eventually, no reason to short-change it now").

### i-0c6d

The human, 2026-12-21 (to the advisor, verbatim): "Agents should be able to determine the URL (configured in the
repo) that the human can open. This URL should deep link directly to a file for the human to open and review.
Files should support normal system selection for copying and pasting.

The UI should use the browser history and forward and backward buttons should work properly and open previous
files or folders."

Rejected: a list of allowed host names (`ui_allowed_hosts`, the advisor's first draft), for one address that both
lets the phone in and builds the links; the address in the flume root's `flume.yaml`, in git (it differs from
computer to computer; i-48be).

### i-5cc2

The human, 2026-12-21 (verbatim): "Read-only for now is completely fine, but, yes, we'll need to add login
sometime soon just to keep things relatively secure."

Rejected: the daemon listening on the network address itself (Tailscale serve in front keeps it on localhost);
reaching flume from a host name with no setting.

### i-48be and i-6093

The human, 2026-12-21 (to the advisor, verbatim), on where `ui_url` and `daemon_port` go: "right, I think
.flume/config.yaml is better b/c of these reasons. Can we add an intent explaining what this file is used for and
why config lives there and then another intent describing what config should go in the git repo?" And: "REasoning
here: free ports vary between machines".

The reasons the human agreed with (advisor, 2026-12-21): they describe this computer, not the work (its tailnet name,
a port free of the other workspaces on it); i-65b3 says machine-local settings must not travel with a clone; and
i-c81d rebuilds a workspace on a new computer from the root, which would carry the old machine's address.

Rejected: `ui_url` and `daemon_port` in the flume root's `flume.yaml`, in git (the advisor's draft).

---

## Acceptance tests

### i-68ce

- With a workspace of a flume root and two projects, opening /docs on this computer lists the root and both
  projects; following them reaches a Markdown file in each, and its page shows it rendered.
- A document with a table, a block quote, a nested numbered list, a fenced code block, a task list and front
  matter shows each in its form: a table with a header row, not pipes; the front matter as a key/value table.
- A relative link and a `[[wiki link]]` to another document of the same repo open that document's page.
- A document with a `<script>` in its text shows it as text, and the script does not run.
- A YAML file and a TypeScript file open as their plain text, unchanged; a PNG in a folder opens as the image by
  itself.
- A path outside the repo, a file git ignores and a binary file that is not an image answer 404.
- Written check: the human opens a long document with a wide table on their phone and reads it without the page
  scrolling sideways.

### i-0c6d

- With the UI address set in the workspace's settings, `flume ui link` on a document in a project prints that address followed
  by the document's path; opening it in a fresh browser shows that document, with its project picked.
- With no UI address set and no daemon running, `flume ui link` exits 1 and says no address is configured.
- Opening a folder, then a file, then another file, then pressing back twice shows the folder again; forward shows
  the first file.
- Written check: on the phone, the human long-presses text in a document and a code file, selects a passage,
  copies it and pastes it elsewhere.

### i-5cc2

- With no UI address set, a request to the document pages with the Host header of a tailnet name answers 403.
- With the UI address set to that name, the same request answers 200 with the page; an API request
  and a POST with that Host answer 403 and change nothing.
- The daemon still refuses a connection on the machine's non-loopback address.

### i-48be and i-6093

- Written check: docs/intent/workspaces.md and the cli spec list the same settings in `.flume/config.yaml`, and
  each passes the test in i-6093 (it could differ on another computer).
- Cloning the flume root into a new workspace brings no `ui_url` or `daemon_port`; the new workspace's
  `.flume/config.yaml` has its own.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-21 (to the aide, verbatim): "I upgraded flume; One thing I'd like to prioritize is some form of flume UI that I can reach from my phone over tailscale to review documents in the flume repo itself, and also documents in a project hosted by the flume workspace; ideally both would be possible. General idea is similar to bridle-ui gateway. Should this be a separate repo/project or within flume itself?"

The aide recommended building it in flume, served by the daemon (the architecture already plans a daemon-served web UI; one install, no API to keep stable for a second project), read-only, behind `tailscale serve` with an opt-in host, plain server-rendered pages, documents first. Tradeoff named: one address per workspace, where bridle's gateway shows every project on one site.

The human, 2026-12-21 (verbatim): "one address per workspace is fine, the issue with bridle is that i work across many repos that can't be combined. Also, bridle is a multiple-machine solution and flume is not that yet and may never will be.

The comment functionality in bridle is something I almost never use these days. I think it has its place, but it is difficult to use effectively from a mobile device and generally when I am at a computer, it isn't something I really need. Long-term, maybe we'll bring it back in a simplified way.

Read-only for now is completely fine, but, yes, we'll need to add login sometime soon just to keep things relatively secure."

Earlier, docs/research/dogfooding.md (fl-jz9b) listed "Web UI: reading documents" as later, and "UI over Tailscale: opt-in allowed host and the access decision".

The human, 2026-12-21 (verbatim): "it needs to render markdown properly, is the primary thing, and look at bridle's solution for how that has been implemented."

The aide's assumptions before design, now settled in the Design: "the flume repo itself" read as the flume root (the tasks repo), not flume's source; plain pages the daemon renders, made for a phone, with no build step; Markdown first.

Advisor, 2026-12-21: drafted the Design, Intent, Provenance and Acceptance tests, recommending server-rendered HTML with no build step over React and Vite.

The human, 2026-12-21 (to the advisor, verbatim): "nah, there's no reason for that. just add a build step" and "flume ui is going to be a full-featured solution eventually, no reason to short-change it now". The Design now has React and Vite. Still open for the human: `--port` versus a `daemon_port` setting, and their word on the intent.

The human, 2026-12-21 (to the advisor, verbatim): "so, can we mock up what the UI would look like please and the interactions". And: "I'm not sure if bridle implemented the improved file search/picker but it was a sore point for a long time; also there should be a project dropdown picker. it can be set to \"all\" but normally would be a single project."

Advisor, 2026-12-21: bridle-ui did build it: prototype A, the omnibox (ui-4a7d, resolved 2026-11-21; research docs/research/m2pz-long-list-picking.md in bridle-ui). The Design now has the project picker and that search. A clickable mockup was sent to the human (not committed; it is a scratch file).

The human, 2026-12-21, on the mockup (verbatim): "it looks fantastic". On front matter folded or open: "folded by default". On a "Recently changed" list: "yes, just changed on disk is good enough". On the default project on a new device: "the flume root project whatever is configured". On the "Contents" sheet: "yes, contents is very, very nice".

The human, 2026-12-21 (verbatim): "it should show common text file types and code as well, unstyled for now: yaml, json, csv, python, typescript, txt, things like that. Ideally also allow viewing images by opening them separately, doesn't have to be embedded, could just open separately."

The human, 2026-12-21 (verbatim): "provenance should be: the human works remotely using mobile claude code over remote control and needs to be able to open and review tasks and files in the flume repo as well as various design documents from each code repo.

Agents should be able to determine the URL (configured in the repo) that the human can open. This URL should deep link directly to a file for the human to open and review. Files should support normal system selection for copying and pasting.

The UI should use the browser history and forward and backward buttons should work properly and open previous files or folders."

Advisor: that statement is i-68ce's provenance and its Why; the link, selection and history are a new item, i-0c6d. "Configured in the repo" is read as the flume root's flume.yaml (`ui_url`), which also replaces the draft's `ui_allowed_hosts`: the daemon answers the host of that one address.

The human, 2026-12-21 (verbatim): "I think we should set a fixed port, it seems much easier. And the port ideally can be left out of the URL and will be added automatically if the port is not 80 or 443". Advisor: `daemon_port` put in flume.yaml beside `ui_url` (assumed; the human said the URL is "configured in the repo"), and `tailscale serve` on the same port number keeps the daemon on localhost. Asked the human whether they would rather the daemon listen on the Tailscale address itself, with no `tailscale serve`.

The human, 2026-12-21 (verbatim): "where do these settings go? in the <work>/.flume/config.yml or in <work>/flume-root/config somewhere?" The advisor recommended `.flume/config.yaml`. The human: "right, I think .flume/config.yaml is better b/c of these reasons. Can we add an intent explaining what this file is used for and why config lives there and then another intent describing what config should go in the git repo?" and "REasoning here: free ports vary between machines". Both settings moved there; intents i-48be and i-6093 added in area workspaces.

The human, 2026-12-21 (verbatim), on the command's name (`flume link`, `flume ui link`, `flume serve link`, `flume docs link`): "ok, let's start with `flume ui link` it's a place to nest things in the future; we can always revisit it."

The human, 2026-12-21 (to the advisor, verbatim), approving the ticket and its intents i-68ce, i-0c6d, i-5cc2, i-48be and i-6093: "I approve, let's build! Thank you!" The open question of the daemon listening on the Tailscale address itself was not taken up; the Design keeps `tailscale serve` in front of a daemon on localhost, as the architecture has it.
