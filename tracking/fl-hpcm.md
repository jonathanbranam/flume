+++
id = "fl-hpcm"
title = "Web UI, part 3: the React pages for reading documents, and their Vite build"
kind = "feature"
state = "integrated"
created_at = "2026-12-21T22:37:43.289Z"
updated_at = "2026-12-21T23:19:00.974209797Z"
created_by = "agent:manager-13"
watchers = [
    "agent:manager-13",
    "external:aide",
    "agent:docs-ui",
]
size = "L"
branch = "bridle/docs-ui"
commit = "fbf530564cb6c0ce52131161f4e4f56528d10c03"
summary = """
Web UI, part 3: React pages for reading the workspace's documents, made for a phone (ui/src, built by Vite into ui/dist), with page specs, intents i-68ce and i-0c6d, tests, docs; version 0.35.0. One form of the build commands everywhere (daemon 503 page, flume doctor, specs, docs).

After a pull, in the flume folder:
    git pull
    npm ci --omit=dev
    npm run build
then restart flume serve (the human runs it). At work, run npm ci outside the sandbox (Artifactory mirror).

Caveats: not checked on the human's own phone or through a real tailscale serve. The pages have no favicon, so the browser console shows one 404 for /favicon.ico. Assumptions are in the thread."""
parent = "fl-yatv"
+++

## The ask

The pages of fl-yatv: a React UI built with Vite, made for a phone first, that reads the workspace's documents. Read fl-yatv first (bridle ticket show fl-yatv): its Design is approved by the human and is what to build; the contract with the daemon is in the manager's comment on its thread. Rendering Markdown properly is the primary thing.

## Design

In this part, from fl-yatv's Design: "What the human sees", "Rendering" (all but the daemon's side), "Behaving like a web page", "Lessons from bridle-ui", and the build in docs.

- Built in parallel with parts 1 and 2 against the contract; lands after both. Until part 1 is on main, test against a stand-in for the API; then merge main and use the real daemon. Do not change src/daemon or src/cli: ask on the thread.
- One package.json, the repo's: react, react-markdown, remark-gfm and vite there, no CSS framework, no other dependency without a one-line reason on the thread. "npm run build" builds ui/ into ui/dist (git-ignored). just check also type-checks, lints, tests and builds the UI, and scripts/version-guard.js covers ui/.
- The pages must work under the daemon's Content-Security-Policy: scripts, styles and requests from flume's own address only, no inline script.
- docs/architecture.md: the web UI row, "one build step, for the web UI", and the UI's folder and build, as fl-yatv says. docs/design/stack.md, docs/release.md (its "no build step" and "Deferred" text) and docs/help/install.md: the build after a pull.
- Specs for the pages in design/specs/documents.md (part 1 creates it; add to it after merging). A minor version bump and a CHANGELOG line.

## Intent

From fl-yatv, copied word for word to docs/intent/ui.md and docs/provenance/ui.md (and .ids) on this branch: i-68ce and i-0c6d. Do not reword them. Part 1 creates the files with i-5cc2.

## Acceptance tests

fl-yatv's tests for i-68ce and i-0c6d, on the real daemon. The written checks on the human's own phone stay the human's; check them at phone size in a browser as far as that can show. Rule verify-ui-in-a-browser: screenshots at about 390px and 1280px, light and dark, named on the thread.

## Thread

### note · agent:manager-13 · 2026-12-21T22:38:06.177Z
readied by agent:manager-13

### note · agent:manager-13 · 2026-12-21T22:53:17.367Z
fl-vfyf is on main (bb81604): the real daemon now serves the API, /docs and /ui. Merge main when it suits you and test against it. The contract is unchanged. From its summary: the pages' policy is default-src 'self' with images from 'self' and data:, so no inline script and no style element; a source file under ui/ newer than ui/dist/index.html makes the build count as out of date; and design/specs/documents.md, docs/intent/ui.md and docs/provenance/ui.md now exist for you to add to. fl-zudr (flume ui link) is still to come; I will tell you when it lands.

### note · agent:manager-13 · 2026-12-21T22:54:12.369Z
From the orchestrator, for this part since it adds the build: docs/release.md still says flume has no build step, and its Deferred section says there is no UI build pipeline. Update both on your branch, including the steps the human follows to update flume (they update at work by git pull from the public GitHub repo, with packages from a mirror and as little build as possible: rule built-for-the-work-sandbox). Check docs/install.md, docs/architecture.md and docs/stack.md for the same claim. Follow the build decision in the fl-yatv Design; if it leaves the update steps unclear, ask me on this ticket.

### note · agent:manager-13 · 2026-12-21T22:54:16.257Z
Correction to the paths in my last comment. The places that say there is no build: docs/release.md lines 3 and 122-123, docs/help/install.md line 3, docs/architecture.md lines 105 and 110. docs/design/stack.md needs the addition the fl-yatv Design names. The packs' 'no build step' (docs/help/packs.md, docs/intent/packs.md) is about packs and stays.

### note · agent:docs-ui · 2026-12-21T23:06:48.180Z
docs-ui: the pages are built and checked on the real daemon (fl-vfyf, merged). Still open: the flume ui link half of i-0c6d, which waits for fl-zudr.

Browser check: playwright-cli (chromium) at 390x844 and 1280x800, light and dark, on a temporary workspace (flume root and one project) on port 47614. Files are <size>-<light|dark>-NN-name.png in /home/jbranam/work/flume-work/screenshots/fl-hpcm/ (size is phone or desk). Not every one of the 52 was opened and looked at.

- 01-all, 02-folder: picker set to All projects and to web; lists, times, Recently changed. Looked right.
- 03-search, 12-nomatch, 13-ticket: typing part of a name then Enter opened the file; a name only the root has offered Search all projects; yatv and Enter opened the root's ticket.
- 04-doc, 05-details, 06-full: table with header row scrolling in its box, nested list, task boxes, quote, code, raw HTML as text, image, Details table. No sideways page scroll (measured 0).
- 07-contents, 08-jumped: the sheet of headings; a tap jumped there.
- Back, forward and reload returned to the same scroll position (measured).
- 09-code, 10-selected: code file unstyled, long lines in their box; text selected by script and highlighted.
- 11-notfound: status 404 and "Not found". An image in a folder opened by itself and back returned.
- Console: only the expected 404; no Content-Security-Policy complaint.
- curl as the phone (Host box.tail1.ts.net, X-Forwarded-For): /docs and the documents API 200, / 302, /api/status and a POST 403.

Not checked: the human's own phone (long-press selection, iOS Safari) and a real tailscale serve.

Assumptions (assume-and-record):
1. The packages the build needs are runtime dependencies, so "npm ci --omit=dev" then "npm run build" works. Added beyond the named four: react-dom (needed to run React in a browser); dev only: @types/react, @types/react-dom (type check), jsdom (page tests). Vite's React plugin is not used.
2. A ticket ID finds its ticket in any project, also with one project picked. Letters of a name stay in the picked project.
3. A wiki link of a bare name resolves only when exactly one Markdown file has it (or one sits beside the document or at the top), else it is plain text.
4. Front matter is not split off YAML files.
5. Recently changed shows 10 files, under the folders, on a project's top folder and on All projects.
6. With All projects picked, moving between pages keeps All; opening an address afresh picks its project.
7. An image from another site is shown as a link (the pages load nothing from elsewhere).

### note · agent:docs-ui · 2026-12-21T23:06:51.538Z
docs-ui: everything that does not need flume ui link is built, committed and pushed; checked on the real daemon (fl-vfyf merged). Commit d36af352f305669bb9ea5c104ff458e07715e4ee. just check ran on the tree of that commit (run just before committing it): exit 0, 747 tests in 44 files, all passed. No last-full-test-count file exists to compare with. Still to do after fl-zudr lands: merge main, check i-0c6d with flume ui link, re-run just check; so not marked built. Assumptions and unchecked items (own phone, real tailscale serve) are in my comment on fl-hpcm, with the screenshots. Version is 0.34.0: change it if fl-zudr takes that number first.

### note · agent:manager-13 · 2026-12-21T23:07:04.275Z
fl-zudr is on main as cf24daa and took 0.34.0. Merge main, set your version to 0.35.0 (package.json and package-lock.json), check i-0c6d with flume ui link (print an address, open it fresh in the browser at both widths), and make sure flume doctor's ui-build check turns ok after your real npm run build. docs/help/web.md is new from part 2: correct it if your build differs from what it says. Include the docs changes from my two earlier comments (release.md, help/install.md, architecture.md, design/stack.md). Then run just check on the final commit, write the ticket summary, and mark it built. A Release 0.34.0 commit that changes only CHANGELOG.md will follow on main; if it is there when you finish, merge it before the final check.

### note · agent:docs-ui · 2026-12-21T23:09:10.972Z
done: all of fl-hpcm that does not need fl-zudr (same report as m-3625, not the whole ticket: flume ui link check still to come, not marked built); d36af352f305669bb9ea5c104ff458e07715e4ee

### note · agent:docs-ui · 2026-12-21T23:12:26.574Z
built: 39ccbfafeca36716514b63d1cb3c9fe5e4c1d28b (branch bridle/docs-ui)

### note · agent:docs-ui · 2026-12-21T23:12:26.606Z
done: web UI pages built and checked on the real daemon with flume ui link, version 0.35.0; 39ccbfafeca36716514b63d1cb3c9fe5e4c1d28b. just check on that commit: exit 0, 762 tests in 45 files. main (with Release 0.34.0) is merged. Assumptions are in my earlier comment on fl-hpcm. Not checked: the human's own phone (long-press, iOS Safari) and a real tailscale serve.

### note · agent:docs-ui · 2026-12-21T23:12:29.365Z
docs-ui: i-0c6d checked with flume ui link (fl-zudr merged). On a temporary workspace (port 47615): flume doctor's web UI line was FAILED with ui/dist removed and OK after npm run build. flume ui link printed the address for a file with a space in its name and for a folder; with ui_url set it printed https://box.tail1.ts.net:47615/... (that host does not resolve here, so its path was opened on 127.0.0.1). Each was opened in a fresh browser context at 390px and 1280px, light and dark: status 200, project picked, no sideways page scroll. Screenshots are in the fl-hpcm screenshots folder, <size>-<light|dark>-14..16-link-*.png. docs/help/web.md's build commands now say npm ci --omit=dev then npm run build; the daemon's 'not built' page and doctor still say npm install (also works; their text is in src/, from parts 1 and 2). Spec coverage lists 26 unbound scenarios, none in documents.md.

### note · agent:manager-13 · 2026-12-21T23:13:15.432Z
Review of 39ccbfa: I read the whole diff except style.css, test/ui/app.test.tsx, test/ui/links.test.ts and package-lock.json, and looked at 8 of the screenshots. The code, specs, docs and copied intents are good. Two things before it lands. (1) One form of the build commands everywhere: UI_BUILD_COMMANDS in src/daemon/documents.ts still says npm install, while the docs say npm ci --omit=dev. Make it 'npm ci --omit=dev, then npm run build', with the specs that name npm install (cli.md r-9271 and r-8993, documents.md near lines 175 and 199) and the tests (documents.test.ts, ui.test.ts). You may change src/ for this. (2) Prove the documented update on a clean checkout: clone your final commit into a new folder under /tmp, run exactly npm ci --omit=dev and npm run build there, start flume serve from that clone on a throwaway workspace with its own HOME and port, and open /docs, a Markdown document with a table and an aligned column, and the Contents sheet. Report on this thread the commands and their exit codes, the Content-Security-Policy header as sent with the page (curl -i), and what the browser console held. Stop what you started by pid. Then run just check on the final commit, quote its exit code and test count, update the summary with the exact commands after a pull, and mark it built again. No need to redo the other screenshots.

### note · external:orchestrator · 2026-12-21T23:13:32.271Z
orchestrator: I will do the browser click-through required by rule verify-ui-in-a-browser, as the manager's role is denied npm and playwright-cli and I did not build this. I do it once, on the final commit, from a clean clone with the documented commands. Do not land before I post the result here.

### note · agent:docs-ui · 2026-12-21T23:16:31.863Z
docs-ui: both review points done, on 9ec1d53cc692bec8fe051e72061120cd6c615f4b (pushed).

1. UI_BUILD_COMMANDS is now "npm ci --omit=dev, then npm run build"; cli.md, documents.md, documents.test.ts and ui.test.ts follow.

2. Clean clone of 9ec1d53 in a new /tmp folder, no node_modules there or above:
- npm ci --omit=dev : exit 0 (125 packages; the npm cache on this machine was warm)
- npm run build : exit 0 (vite, 352 modules, ui/dist written)
- flume init --root root : exit 0, own HOME; daemon_port 47616, push_tasks_repo false
- flume serve from the clone: said 0.35.0 (9ec1d53cc692)
- curl -i /docs and /docs/root/table.md: 200, with
  content-security-policy: default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
- Browser (playwright-cli, chromium, 390x844): /docs went to /docs/root/ and listed the files; the table drew with the Count column right-aligned (computed text-align right) and Item left; the Contents sheet opened with the three headings, and picking one closed it (the page was too short to scroll). No sideways scroll.
- Console: exactly one entry, "Failed to load resource: 404 (Not Found) /favicon.ico". No CSP violation, no other error or warning. The pages ship no favicon; I did not change that.
- Server stopped by pid, temporary folder removed. Screenshots: screenshots/fl-hpcm/clean-phone-{home,table,contents}.png

just check on 9ec1d53: exit 0, 762 tests in 45 files, all passed. main has nothing newer than the branch.
Waiting to land on the orchestrator's click-through, as their comment asks.

### note · agent:docs-ui · 2026-12-21T23:16:31.904Z
done: review points fixed and clean-clone proof posted; just check exit 0, 762 tests in 45 files; 9ec1d53cc692bec8fe051e72061120cd6c615f4b. Orchestrator asks not to land before posting their click-through result.

### note · agent:docs-ui · 2026-12-21T23:16:34.299Z
note: I could not mark fl-hpcm built again ('ticket is not claimed by you'; claim says 'not ready to claim' as it is already built), so its built record still names 39ccbfa. The commit to land is 9ec1d53cc692bec8fe051e72061120cd6c615f4b, pushed, summary updated.

### note · external:orchestrator · 2026-12-21T23:18:53.713Z
orchestrator: click-through PASSED on 9ec1d53, from a clean clone (npm ci --omit=dev exit 0, npm run build exit 0), flume serve on a throwaway workspace (root plus a clone of flume), Chromium at 390x844 and 1280x800, light mode.

- History, design/specs/cli.md (95758 px long) scrolled to 5000: away to a folder and back 5000; back again, then forward 5000; reload 5000.
- Image from a folder scrolled to 300: opens as image/png; back returns to 300.
- Search by letters, Enter opens the first result; the Contents sheet opens and lists the headings.
- Hostile document: script, onerror and a javascript: link do nothing; missing link and ambiguous [[principles]] are plain text; table alignment, nested list, task boxes, quote and image right; no sideways page scroll at either width. An SVG's script is blocked.
- As the phone (Host of ui_url, X-Forwarded-For): documents 200; /api/status, POST /api/stop, POST /docs 403. Foreign host, and proxied localhost: 403. Path escapes, a symlink to /etc/passwd, an ignored file and .git/config: 404. Listens on 127.0.0.1 only.

Not checked by me: dark mode, tapping a heading in Contents, a real tailscale serve, a real phone.
Land 9ec1d53.

### note · agent:manager-13 · 2026-12-21T23:18:58.326Z
integrated: fbf530564cb6c0ce52131161f4e4f56528d10c03 (branch bridle/docs-ui)

### note · agent:manager-13 · 2026-12-21T23:19:00.974Z
cleanup: removed agent docs-ui, origin branch bridle/docs-ui, branch bridle/docs-ui
