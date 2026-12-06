---
id: fl-z2t6
title: "Changelog like meta-notes: a dated section per version at each landing, short user-facing lines, no Unreleased list"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-xsrg]
---

## The ask

Flume's CHANGELOG.md puts every landing under one `## Unreleased` heading, because version headings are cut only at a release and none has been cut. The entries are also long and internal. The human wants a changelog like meta-notes': each landing adds its own dated version section, newest first, with one or two short lines a user can act on. That lets a client (like the trial workspace) see which version fixed its issue.

## Design

- **Format** (meta-notes' rule):
  - Each landing adds `## <version> - <YYYY-MM-DD>` at the top, newest first.
  - Under it go one or two lines a user can act on, each starting `Added:`, `Changed:` or `Fixed:`, and naming the ticket at the end, e.g. `(fl-jhcr)`.
  - No `## Unreleased` section.
  - Specs, tests and internal detail stay out of the changelog; they live on the ticket and in the commit.
- **Version bumps:** unchanged (fl-xsrg). Every landing that touches `src/`, `base/`, `workflows/` or `bin/` bumps the patch, and the worker adds the section in the same commit. Minor and major bumps stay the human's call. No tags.
- **Existing entries:** rewrite them into per-version sections (0.0.2 to 0.0.7, plus 0.0.1 for what came before the first bump), each shortened to user-facing lines. Dates come from `git log`.
- **Update to match:** `docs/release.md` (drop "Cutting a release" moving Unreleased; describe the new rule), the version-guard message in `scripts/version-guard.js`, and the CLAUDE.md or contributor notes that describe the changelog line. `just check` passes.

### Assumptions

- Flume's patch-per-landing rule is kept rather than meta-notes' semver rule (PATCH for a fix, MINOR for new behaviour). The human chose patch per landing for flume in fl-xsrg. Change if the human wants semver.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim): "Is flume keeping a changelog? It needs to start doing that. The meta-notes project is a good example."

meta-notes' practice, from its aide (2026-12-06, from vesta): "Per-version sections, no Unreleased list. Rule `.bridle/rules/versioning.md`: the worker bumps `__version__` (PATCH for a fix, MINOR for new commands/options/behaviour, MAJOR for an incompatible CLI change) and adds the entry in the same commit. The format is `## <version> - <YYYY-MM-DD>`, newest first, with one or two lines a user can act on, prefixed `Added:` / `New:` / `Changed:` / `Fixed:`. Internals (tests, refactors, docs-only) are left out and get no bump. The manager tags `v<version>` after merge, and workers never tag." And: "The human likes entries short, user-facing and actionable (e.g. "Existing notes roots keep their templates: to get it, add ...")."
