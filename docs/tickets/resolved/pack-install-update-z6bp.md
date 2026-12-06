---
id: fl-z6bp
title: "Packs: install, update and remove commands (git, local folder, built-in)"
kind: feature
created: 2026-12-06
created_by: external:orchestrator
repos: [flume]
changes: []
specs: []
blocked_by: [fl-j4dn]
related: [fl-j4dn, fl-srjf, fl-zmv8]
resolved: 2026-12-06T18:25:36Z
---

## The ask

Second half of fl-j4dn (packs). The design is fl-j4dn's "Design" section: read it there; it is the spec for this ticket. Approved by the human, 2026-12-06 (human via advisor packs, verbatim): "this ticket looks really good. I'm very, very happy with it, so let's go ahead and build it."

Split so each half fits one worker's context:

- fl-j4dn (first, blocks this): packs as layers. `packs/` folders and `packs.yaml` in the workspace and project layers, the merge order (base, workspace packs, workspace, project packs, project), `enabled`, layer-check errors, and `flume pack list` / `enable` / `disable`.
- This ticket: the fetching and writing commands, on top of that.

Scope (all from the design's "Commands (MVP)" and "What needs confirming"):

- `flume pack install <source> [<path>] [--ref R] [--project P]`: source is a git URL or a local folder; no `<path>` lists every pack in the source at any depth (folders with `pack.yaml`; not inside a pack). Shows contents and what changes, confirms, copies the folder into the layer's `packs/`, appends the `packs.yaml` entry (name, source, path, ref, commit, version), commits. Logs each step.
- `flume pack install --builtin [<pack>]`: packs shipped in flume's repo; `source: builtin` and flume's version.
- `flume pack update <name> [--ref R]`: re-fetch, name old and new commit/version, confirm, overwrite the folder wholly, run the layer check, commit.
- `flume pack remove <name>`: confirm, delete folder and entry, commit.
- Confirm or `--force` as the design lists; refuse a name already installed from a different source.
- Git fetching via the human's shell git; no daemon; nothing pushed.

Tests: local folder sources and a local bare git repo as the git source (no network). `just check` green.

Model: Sonnet. Touches mostly new files under src/cli and src/core (packs), plus the packs code fl-j4dn adds. Out of scope: everything in fl-zmv8 (renames, archives, local-edit warnings, hashes, a standard-repo shortcut).
