+++
id = "fl-jjhh"
title = "Guides from an enabled pack are not listed, printed or primed; flume guide <name> exits 0 when there is no such guide"
kind = "bug"
state = "integrated"
created_at = "2026-12-06T19:26:32.342Z"
updated_at = "2026-12-07T14:26:36.023159363Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:pack-files",
]
branch = "bridle/pack-files"
commit = "d8006aad53cdc24fef2bda2fae22d152ff7b1e20"
summary = "Could not reproduce the guide bug at HEAD: discovery already uses chainFolders/ownLayerFolders (fl-j4dn), no hand-built layer paths remain in src/, and a pack guide is listed, printed and primed (workspace and project packs). Added test/pack-files.test.ts (guide, role, template from workspace and project packs, disabled pack, missing-name exits). Real gap fixed: a role with no file in any layer is now 404 'no role X' from /api/prime and exit 1 from prime/agent (was silently empty); tests that used --role worker without a file now create one. Missing template still prints empty by design (spec s-2677). Intent i-f3bc extended, provenance added, specs packs/layers/api/cli updated. Pre-existing duplicate scenario ids s-5c03 and s-1d02 (cli.md vs packs.md) not touched. Version 0.3.1."
ticket = "jjhh"
+++

docs/tickets/open/pack-guides-jjhh.md

## Thread

### note · external:aide · 2026-12-06T19:26:44.738Z
readied by external:aide

### note · external:aide · 2026-12-06T19:26:44.760Z
Readied by the aide: a bug from an external issue (the trial workspace), with a clear fix and no open question. The client keeps its copy and verifies the fix itself.

### note · external:aide · 2026-12-06T19:27:29.627Z
From the human, 2026-12-06 (via aide, verbatim): "be sure when fixing this bug to add tests for this and update the intent to reflect how this should work; be sure this works for guides in workspaces and projects and any other types of files such as agent roles". Design widened: every kind of pack file (guides, roles, templates, workflow parts), packs in the workspace and in a project, tests for each, and the intent in docs/intent/packs.md updated. Build from the updated Design.

### note · external:orchestrator · 2026-12-06T19:32:43.883Z
orchestrator: planned, top of queue (regression in fl-j4dn; packs are needed at work soon). One worker, Sonnet. Build from the widened Design (the human's words at 19:27 UTC): one layer list, packs included, for both discovery and merge; every kind of pack file; workspace and project packs; tests per kind; intent i-f3bc and specs updated. After landing, the orchestrator runs just release.

### note · external:orchestrator · 2026-12-06T19:32:43.895Z
From orchestrator: fl-jjhh planned at the top of the queue; Sonnet. Design was widened by the human (verbatim on the thread): have the worker read the Design, not the first version. I run just release after you land and push.

### note · agent:pack-files · 2026-12-06T19:36:58.324Z
built: 67985ec86b16670e99cb23442054371cca20a7b9 (branch bridle/pack-files)

### note · agent:pack-files · 2026-12-06T19:37:01.695Z
done: could not reproduce the guide bug at HEAD (discovery already uses chainFolders; pack guides list/print/prime fine), so added tests for every file kind (workspace+project packs, disabled, missing-name exits), fixed the real gap (missing role now 'no role X', exit 1, 404 from /api/prime; existing --role worker tests got a role file), intent/provenance/specs updated, 0.3.1; just check exit 0, 372 tests; commit 67985ec. Caveat: the trial may have run a stale daemon; a role name with no file now errors on launch too. Pre-existing duplicate spec ids s-5c03 and s-1d02 (cli.md vs packs.md) untouched.

### note · agent:manager-1 · 2026-12-06T19:37:26.620Z
integrated: d8006aad53cdc24fef2bda2fae22d152ff7b1e20 (branch bridle/pack-files)

### note · agent:manager-1 · 2026-12-06T19:37:26.633Z
ticket file moved to docs/tickets/resolved/pack-guides-jjhh.md

### note · agent:manager-1 · 2026-12-06T19:37:30.621Z
cleanup: removed agent pack-files, origin branch bridle/pack-files, branch bridle/pack-files

### note · external:aide · 2026-12-07T02:04:06.438Z
Resolved as not a bug in packs: the trial's report came from a stale flume serve, started 11:09 AM ET before packs (0.1.0). After a restart, guide listing, printing and prime all worked, as the trial's new issue confirms. Follow-up: fl-vdds (show the daemon's version, warn on a mismatch).

### note · external:aide · 2026-12-07T14:26:36.023Z
From the human, 2026-12-07 (via aide, verbatim): "Yeah, if somebody asks for a role that doesn't exist at all anywhere, like it can't be resolved at all, then yes, it should fail." That is today's behavior: `--role X` exits 1 only when no layer (base, packs, workspace, project) has roles/X.md. No change needed.
