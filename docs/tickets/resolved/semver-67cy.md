---
id: fl-67cy
title: "Semver for flume versions: whoever writes the version picks major, minor or patch"
kind: chore
created: 2026-12-06
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-z2t6, fl-xsrg]
resolved: 2026-12-06T17:20:55Z
---

## The ask

Today every landing bumps the patch (fl-xsrg); minor and major are the human's call. The human wants semver, with the bump decided by whoever writes the version.

## Design

- **The rule** (semver, as meta-notes uses it): the worker writing the version picks the bump, on its branch in the same commit as the change, and the manager checks it when landing:
  - PATCH: a fix, with no change to commands, options or behaviour a user relies on.
  - MINOR: new commands, options or behaviour that are backward compatible.
  - MAJOR: an incompatible change to the CLI, config, file formats or the API.
- **Before 1.0.0:** flume is `0.x`. An incompatible change bumps MINOR (`0.1.0` to `0.2.0`), not MAJOR. Going to `1.0.0` stays the human's call.
- **Changelog:** the format doesn't change in this ticket (fl-z2t6 changes it). The line still starts with the new version.
- **Update to match:** `docs/release.md` (replace "bump the patch" and "Minor and major bumps are the human's call" with the rule above), the version-guard message in `scripts/version-guard.js` ("Bump the version (semver: see docs/release.md)"), and the worker or landing text that says "patch". The guard still only checks that the version changed. `just check` passes.

### Assumptions

- The pre-1.0 handling (incompatible means MINOR) follows semver's usual 0.x practice. That keeps `1.0.0` for a deliberate decision rather than the first breaking change. Change it if the human wants MAJOR bumps now.
- Split out of fl-z2t6 so it can land now. The changelog format waits on bridle (br-39e9).
- This touches `docs/` and `scripts/` only, so it needs no version bump of its own.

## Discussion (for reference, not authoritative)

The human, 2026-12-06 (via aide, verbatim): "And yes, please use Semver for Flume versioning as well. The agent, or whoever is merging the change, or whoever writes that version, should make a decision about major, minor, and patch."

Before this, fl-xsrg set patch per landing with minor and major as the human's call.
