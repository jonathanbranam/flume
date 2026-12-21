+++
id = "fl-hpcm"
title = "Web UI, part 3: the React pages for reading documents, and their Vite build"
kind = "feature"
state = "claimed"
created_at = "2026-12-21T22:37:43.289Z"
updated_at = "2026-12-21T22:54:16.257863262Z"
created_by = "agent:manager-13"
watchers = [
    "agent:manager-13",
    "external:aide",
    "agent:docs-ui",
]
size = "L"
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
