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
resolved: 2026-12-04T22:08:21Z
---

## The ask

The version number in `package.json` has said 0.0.1 since the scaffold (80d1a35), across about 400 commits. No tags have been cut. `flume --version` prints `0.0.1 (<commit>)`, so only the commit hash changes. The human wants the version number to move with every code change, and once per commit is fine.

## Design

- Each change that lands on `main` bumps the patch version in `package.json` and `package-lock.json` (`npm install --package-lock-only`) on its branch, in the same commit as its CHANGELOG line. The CHANGELOG line stays under `## Unreleased` and starts with the new version (`- 0.0.2 (fl-xsrg): ...`). Version headings (`## <version> - <date>`) are cut only at a release, by the human or the orchestrator.
- No tags. Tagging was dropped from this ticket (orchestrator, 2026-12-04).
- Enforce it rather than rely on agents remembering: `just check` runs `scripts/version-guard.js`, which fails on `main` when `src/`, `base/`, `workflows/` or `bin/` changed since the last commit that changed `version` in `package.json`. Other branches are skipped so a mid-work check does not fail for not having bumped yet.
- Update `docs/release.md` ("Cutting a release") to match: a landing bumps and names its version in its line; headings are cut at release.

### Assumptions

- A bump at each landing instead of at each commit. A bump on every worker commit would conflict on every merge of parallel branches. A bump at each landing gives one version per landed change, which keeps versions in step with the changelog. The human said once per commit is fine, so this is at least as often as they need.
- Patch only, starting from 0.0.1. Minor and major bumps are the human's call.
- Not chosen: working the number out from git at run time (for example `0.0.<commit count>`). It needs no upkeep, but the version would then not match `package.json` or the changelog. Switch to it if the check above proves fragile.

## Discussion (for reference, not authoritative)

The human, 2026-12-04 (via aide, verbatim): "Does flume keep the version updated? I want to see the version consistently updated with any code changes. It's fine if it's every commit"
