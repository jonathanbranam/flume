# Releases and updating

Flume has no build step: `bin/flume.js` runs the TypeScript in `src/` directly (Node type stripping,
Node 22.18 or newer). A git checkout of a tag plus `npm ci --omit=dev` (for the one runtime
dependency, `yaml`) is the whole install.
Updates reach the work machine by `git clone` / `git pull` from the public GitHub repo only.

## Every landing bumps the version (semver, fl-67cy)

Each change that lands on `main` carries a version bump, in the same commit as the change. The
worker does it on its branch as part of preparing to land, next to its CHANGELOG line, because landing
squashes the branch into one commit on `main`. The worker who writes the version picks the bump, and the
manager checks it when landing. Flume uses semver:

- **PATCH**: a fix, with no change to commands, options or behaviour a user relies on.
- **MINOR**: new commands, options or behaviour that are backward compatible.
- **MAJOR**: an incompatible change to the CLI, config, file formats or the API.

Before 1.0.0 flume is `0.x`, and an incompatible change bumps MINOR (`0.1.0` to `0.2.0`), not MAJOR.
Going to `1.0.0` is the human's call.

1. Bump `version` in `package.json` by the chosen bump (e.g. `0.0.10` to `0.0.11` for a fix), and run
   `npm install --package-lock-only` so `package-lock.json` agrees.
2. Its `CHANGELOG.md` line goes at the top of its section under `## Unreleased` and starts with the new
   version: `- <version> (<ticket>): ...`. The entries stay under `## Unreleased`; a version heading is
   not added at landing.

Version headings (`## <version> - <YYYY-MM-DD>`) are cut only at a release, by the human or the
orchestrator (see "Cutting a release"). Until then, the version on each line says which bump shipped it.

`just check` runs `scripts/version-guard.js`. On `main` it fails when `src/`, `base/`, `workflows/` or
`bin/` changed since the last commit that changed the version in `package.json`. Other branches are
skipped, so a worker's mid-work check does not fail for not having bumped yet; the bump is checked when
the change reaches `main`. The guard only checks that the version changed; it does not check which bump
was chosen (that is the worker's and the manager's judgement, above).

## Cutting a release (human or orchestrator)

1. On `main`, bump `version` in `package.json` (and run `npm install --package-lock-only` so
   `package-lock.json` agrees). Skip this if the landed change already bumped it.
2. In `CHANGELOG.md`, move the `## Unreleased` entries under a new `## <version> - <YYYY-MM-DD>` heading
   and leave an empty `## Unreleased` above it. The lines already name their versions.
3. Commit on `main` and push it. No tags are cut for now.

## Installing and updating at work

- First install: `git clone <public flume repo>`, then `git checkout v<version>` (or stay on `main`).
- Update: `git fetch --tags`, then `git checkout v<new version>` (or `git pull` on `main`).
- After each clone or update, run `npm ci --omit=dev` (from the Artifactory mirror, outside the
  sandbox) to install the runtime dependencies (`yaml`).
- First run in a workspace: `flume init [--root <task-repo>] [--dir <name>]`, then `flume serve`. An update needs no refresh step: flume's built-in text ships inside flume, and the task repo holds only your own files.
- Run: `node bin/flume.js` (or `npm run flume`). `flume --version` prints `<version> (<commit>)`.

## Using `flume agent`

After the install above, no daemon is needed. Put a `flume` shim on PATH, e.g. `alias flume='node <checkout>/bin/flume.js'`
(or `ln -s <checkout>/bin/flume.js ~/bin/flume`), with `claude` and (optionally) `tmux` on PATH.
Then `flume agent --name <name> [--project <p>] [<prompt>]` starts Claude as that agent; `flume agent list` shows them.
Spec: `design/specs/agent.md`.

## Bug reports

`flume bug` prints a template that starts with front matter: `found_in` holds the release that
produced the bug, and `flume --version` gives the commit too. Fill it in and email it; the project
that files the issue keeps the file and updates its front matter as flume answers. See
`design/specs/releases.md`.

## Deferred

No UI build pipeline: there is no UI yet (YAGNI). When one exists, ship its built output in the
repo or the tag so the work machine needs no build.
