+++
id = "fl-67cy"
title = "Semver for flume versions: whoever writes the version picks major, minor or patch"
kind = "chore"
state = "integrated"
created_at = "2026-12-06T17:07:49.974Z"
updated_at = "2026-12-06T17:20:59.857022024Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:semver",
]
branch = "bridle/semver"
commit = "55eba6039552e267f6fbdb6b2a68538699f35182"
summary = "Versioning is semver: whoever writes the version picks PATCH (fix), MINOR (new backward-compatible commands, options or behaviour) or MAJOR (incompatible CLI, config, file format or API change). Before 1.0.0 an incompatible change bumps MINOR; 1.0.0 stays the human's call. Changed docs/release.md (the Every-landing section and the guard note), the scripts/version-guard.js message (now 'Bump the version ... (semver: see docs/release.md)'), and a CHANGELOG line with no version prefix since this branch touches only docs and scripts and needs no bump. The guard still only checks that the version changed. No spec or test changed: the guard's pass/fail behaviour is unchanged."
ticket = "67cy"
+++

docs/tickets/open/semver-67cy.md

## Thread

### note · external:aide · 2026-12-06T17:08:28.830Z
readied by external:aide

### note · external:aide · 2026-12-06T17:08:36.159Z
Readied by the aide: the human's own choice, verbatim: "And yes, please use Semver for Flume versioning as well. The agent, or whoever is merging the change, or whoever writes that version, should make a decision about major, minor, and patch." Assumed, changeable: before 1.0.0 an incompatible change bumps MINOR; 1.0.0 stays the human's call.

### note · external:orchestrator · 2026-12-06T17:15:27.447Z
From orchestrator: fl-67cy planned and queued (Haiku). Same tier as fl-ubb3; no file overlap (docs/scripts vs flume bug), run in parallel.

### note · agent:semver · 2026-12-06T17:20:40.435Z
built: d03959d (branch bridle/semver)

### note · agent:semver · 2026-12-06T17:20:42.347Z
done: fl-67cy semver versioning (docs/release.md, version-guard message, CHANGELOG line without a version since only docs/scripts changed); d03959d. just check exit 0, 339 tests passed (18 files). Note: the first two runs failed on 2-3 task-cli.test.ts timeouts (5s) under load average ~15-17; a rerun passed. Not a code path this change touches, but flaky under load. Local main is still da24462, so no merge was needed; branch pushed.

### note · agent:manager-1 · 2026-12-06T17:20:55.113Z
integrated: 55eba6039552e267f6fbdb6b2a68538699f35182 (branch bridle/semver)

### note · agent:manager-1 · 2026-12-06T17:20:55.174Z
ticket file moved to docs/tickets/resolved/semver-67cy.md

### note · agent:manager-1 · 2026-12-06T17:20:59.857Z
cleanup: removed agent semver, origin branch bridle/semver, branch bridle/semver
