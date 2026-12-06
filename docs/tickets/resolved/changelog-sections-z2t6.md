---
id: fl-z2t6
title: "Changelog like meta-notes: a dated section per version at each landing, short user-facing lines"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-xsrg, fl-67cy]
resolved: 2026-12-06T17:41:21Z
---

## The ask

Flume's CHANGELOG.md puts every landing under one `## Unreleased` heading, because version headings are cut only at a release and none has been cut. The entries are also long and internal. The human wants a changelog like meta-notes': each landing adds its own dated version section, newest first, with one or two short lines a user can act on. That lets a client (like the trial workspace) see which version fixed its issue.

## Design

- **Format** (meta-notes' rule):
  - Each landed version has its own `## <version> - <YYYY-MM-DD>` section, newest first.
  - Under it go one or two lines a user can act on, each starting `Added:`, `Changed:` or `Fixed:`, and naming the ticket at the end, e.g. `(fl-jhcr)`.
  - The worker writes its lines under `## Unreleased` on its branch (bridle's land check requires that); the release step below turns them into the version's section. On `main`, `## Unreleased` is empty between landings.
  - Specs, tests and internal detail stay out of the changelog; they live on the ticket and in the commit.
- **Version bumps:** semver, picked by whoever writes the version (fl-67cy). The worker bumps on its branch, in the same commit as the change and its changelog lines. No tags.
- **Release step after each landing** (bridle's own practice, e.g. its `Release 0.8.1` commit): the version is bumped on the branch, so the rename can't happen there. Right after landing, the manager commits on `main`:
  - `## Unreleased` is renamed to `## <version> - <YYYY-MM-DD>` (the version the branch set).
  - A fresh empty `## Unreleased` goes above it.
  - Commit message: `Release <version>`.
  This goes in `docs/release.md` and in a flume project rule for the manager (`.bridle/rules/`), so every landing does it.
- **Existing entries:** rewrite them into per-version sections (0.0.2 to the latest, plus 0.0.1 for what came before the first bump), each shortened to user-facing lines. Dates come from `git log`.
- **Update to match:** `docs/release.md` (replace "Cutting a release" with the release step), the version-guard message in `scripts/version-guard.js`, and the CLAUDE.md or contributor notes that describe the changelog line. `just check` passes.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim): "Is flume keeping a changelog? It needs to start doing that. The meta-notes project is a good example."

meta-notes' practice, from its aide (2026-12-06, from vesta): "Per-version sections, no Unreleased list. Rule `.bridle/rules/versioning.md`: the worker bumps `__version__` (PATCH for a fix, MINOR for new commands/options/behaviour, MAJOR for an incompatible CLI change) and adds the entry in the same commit. The format is `## <version> - <YYYY-MM-DD>`, newest first, with one or two lines a user can act on, prefixed `Added:` / `New:` / `Changed:` / `Fixed:`. Internals (tests, refactors, docs-only) are left out and get no bump. The manager tags `v<version>` after merge, and workers never tag." And: "The human likes entries short, user-facing and actionable (e.g. "Existing notes roots keep their templates: to get it, add ...")."

The human, 2026-12-06 (via aide, verbatim): "I prefer the meta-notes changelog format for public projects, and I don't understand the unreleased guidance anyway. That seems really strange: does anyone ever go back and fix those unreleased notes changelog entries? If not, then everything looks unreleased, which is not at all the correct behavior. As a follow-up, we should file a bug with the aide @ bridle to fix that." (dictation corrected by the human) And: "And yes, please use Semver for Flume versioning as well." (split out to fl-67cy)

Held until bridle can land it: bridle's land check (`land_failed: the branch adds no line under "## Unreleased" in CHANGELOG.md`, verbatim on this thread) refuses this format. The aide filed br-39e9 on bridle on 2026-12-06.

2026-12-06, bridle's aide on br-39e9, with the human's agreement there (verbatim, the human to bridle's aide): "Yes, I think that's fine. Flume is a Bridle project for now, and I think it should just follow these standards. This seems like a reasonable approach, but the guidance on what this means and how it works should be made more clear." The approach: bridle's check stays; flume keeps an empty `## Unreleased` and a release step renames it after each landing; bridle only makes its guidance clearer. Flume's aide answered that flume bumps on the branch, so the rename is a release commit on main after landing. The ticket no longer waits on bridle.
