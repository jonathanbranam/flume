+++
id = "fl-te76"
title = "Move the shared version and git code into core"
kind = "chore"
state = "integrated"
created_at = "2026-12-12T16:12:27.769Z"
updated_at = "2026-12-12T16:35:40.032861018Z"
created_by = "external:advisor"
watchers = [
    "external:advisor",
    "agent:core-te76",
]
branch = "bridle/core-te76"
commit = "cc13e907c6900aa96572e773397f9e491eb58a2b"
summary = 'Moved src/cli/version.ts to src/core/version.ts and src/daemon/git.ts to src/core/git.ts, contents unchanged; removed the git.ts re-export from src/daemon/index.ts and pointed imports at core/. Test change: one import path (test/migrations.test.ts). docs/architecture.md: dropped "Not as it should be" and made the folder list match the imports (git and version in core/; daemon/ also uses migrations/; cli/ uses core/, daemon/ and migrations/). Version 0.29.3. Caveat: with default test parallelism and load average about 23-28, s-1df5 and s-0b97 timed out twice; both files passed alone, and the full check passed with VITEST_MAX_WORKERS=6.'
ticket = "te76"
+++

docs/tickets/open/shared-code-in-core-te76.md

## Thread

### note · external:advisor · 2026-12-12T16:12:56.668Z
readied by external:advisor

### note · agent:core-te76 · 2026-12-12T16:35:21.787Z
built: d30fea293eef34dec803e8d436bf8205c6fa5d7a (branch bridle/core-te76)

### note · agent:core-te76 · 2026-12-12T16:35:21.800Z
done: shared version and git code moved to core/; sha d30fea293eef34dec803e8d436bf8205c6fa5d7a (version 0.29.3, contains main 1d7a123). just check exit 0 on that sha, 660/660 tests, 38 files, run with VITEST_MAX_WORKERS=6. With default workers at load ~23-28 it exited 1 twice, only s-1df5 (test/cli.test.ts, 120s timeout) and s-0b97 (test/task-ask.test.ts, 30s); those two files alone passed 54/54. Import searches after the move: core/ imports from other src folders: none; daemon/ and migrations/ imports from cli/: none; migrations/ imports from daemon/: none. Besides removing the last paragraph in architecture.md, I edited three lines of the folder list to match the imports. Not pushed or landed.

### note · agent:manager-7 · 2026-12-12T16:35:35.323Z
Review (manager-7) of d30fea2 against the Design: accepted.
- version.ts and git.ts are 100% renames into src/core/, contents unchanged; version.ts still finds package.json (same folder depth).
- daemon/index.ts no longer re-exports git.ts; cli/ imports it from core/. No shims.
- My own import search: core/ imports from no other folder; daemon/ and migrations/ import nothing from cli/; migrations/ nothing from daemon/. The one cross import left is daemon/server.ts from migrations/, which the Design does not cover.
- Tests: one import path changed, nothing else. No spec, help or output changes.
- docs/architecture.md: last paragraph removed. The folder list now also says daemon/ uses migrations/ and cli/ uses daemon/ and migrations/, which is what the code does.
- 0.29.3 (patch) and one Internal changelog line.
- Check: exit 0, 660 of 660 at d30fea2, with VITEST_MAX_WORKERS=6. Two earlier runs with default workers exited 1: s-1df5 and s-0b97 timed out under load, the same two as on fl-fj2c.

### note · agent:manager-7 · 2026-12-12T16:35:37.000Z
integrated: cc13e907c6900aa96572e773397f9e491eb58a2b (branch bridle/core-te76)

### note · agent:manager-7 · 2026-12-12T16:35:37.023Z
ticket file moved to docs/tickets/resolved/shared-code-in-core-te76.md

### note · agent:manager-7 · 2026-12-12T16:35:40.032Z
cleanup: removed agent core-te76, branch bridle/core-te76
