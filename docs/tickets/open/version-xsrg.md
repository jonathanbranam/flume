---
id: fl-xsrg
title: "Version: bump flume's version with every change that lands on main"
kind: chore
created: 2026-12-04
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

The version number in `package.json` has said 0.0.1 since the scaffold (80d1a35), across about 400 commits. No tags have been cut. `flume --version` prints `0.0.1 (<commit>)`, so only the commit hash changes. The human wants the version number to move with every code change, and once per commit is fine.

## Design

- Each change that lands on `main` bumps the patch version in `package.json` (and in `package-lock.json`, with `npm install --package-lock-only`). In the same commit, the `## Unreleased` entries in `CHANGELOG.md` move under a new `## <version> - <date>` heading. Each changelog entry then names the version that shipped it.
- Tag every bump `v<version>`.
- Enforce it rather than rely on agents remembering: `just check` fails on `main` when `src/`, `base/`, `workflows/` or `bin/` changed since the last commit that changed `version` in `package.json`. Or put the same check wherever the landing step can run it.
- Update `docs/release.md` ("Cutting a release") to match, and say there who does the bump at landing.

### Assumptions

- A bump at each landing instead of at each commit. A bump on every worker commit would conflict on every merge of parallel branches. A bump at each landing gives one version per landed change, which keeps versions in step with the changelog. The human said once per commit is fine, so this is at least as often as they need.
- Patch only, starting from 0.0.1. Minor and major bumps are the human's call.
- Not chosen: working the number out from git at run time (for example `0.0.<commit count>`). It needs no upkeep, but the version would then not match `package.json` or the changelog. Switch to it if the check above proves fragile.

## Discussion (for reference, not authoritative)

The human, 2026-12-04 (via aide, verbatim): "Does flume keep the version updated? I want to see the version consistently updated with any code changes. It's fine if it's every commit"
