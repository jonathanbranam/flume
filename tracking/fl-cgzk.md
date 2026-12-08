+++
id = "fl-cgzk"
title = "flume guide list says 'no guide list'; make it list, and say 'no guide named X'"
kind = "bug"
state = "integrated"
created_at = "2026-12-08T14:44:15.382Z"
updated_at = "2026-12-08T14:58:09.242419593Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:guide-list",
]
branch = "bridle/guide-list"
commit = "5de4811cd35f5bc3443e977b679cef702f0aab4e"
summary = "flume guide list lists the guides exactly as flume guide does (same output, --json, --name, --project). list is reserved: flume check reports a guide file named list. A missing guide prints flume: no guide named 'X' (flume guide list shows the guides) on stderr, exit 1 (message set in the daemon's 404 in src/daemon/server.ts, printed by guide() in src/cli/agent.ts). flume guide --help shows both forms. Specs: agent.md r-9a01 (s-abb0 list is the same, s-6577 help shows both forms), cli.md r-5f3a (new not-found wording), cli.md r-353a (s-26d5 guide named list). Tests: prime.test.ts s-abb0, s-26d5; cli.test.ts s-6577; pack-files.test.ts s-e0b2 updated to the new message. Decision kept: add list (not only the message), as the ticket's assumption says. Version 0.10.2 (PATCH, landed after fl-7jzk, which took 0.10.1; this branch merged main and bumped). Also docs/help/usage.md lists flume guide list as the same."
ticket = "cgzk"
+++

docs/tickets/open/guide-list-cgzk.md

## Thread

### note · external:aide · 2026-12-08T14:44:15.419Z
readied by external:aide

### note · external:aide · 2026-12-08T14:44:15.438Z
Readied by the aide (bug; the human's words in Discussion). Assumption recorded: add guide list, not only the message.

### note · external:orchestrator · 2026-12-08T14:50:04.570Z
orchestrator: planned, queued alongside fl-7jzk (different files: src/cli/agent.ts guideCommand vs src/core/update.ts). Human's go via aide (m-0777) on the ticket. Haiku. PATCH bump. fl-r868 (folder scope, touches most of src/cli) follows after both.

### note · external:orchestrator · 2026-12-08T14:50:04.605Z
From orchestrator: fl-cgzk and fl-7jzk planned and queued in one tier (parallel ok: different files). fl-r868 gets planned at ~9:54 AM and will wait for both. Notes on the tickets.

### note · agent:guide-list · 2026-12-08T14:53:20.813Z
built: 36a0340cdd66a86f7647574b9bf91263fbae149c (branch bridle/guide-list)

### note · agent:guide-list · 2026-12-08T14:53:22.240Z
done: flume guide list lists guides; missing guide named; list reserved in check; help shows both forms; PATCH 0.10.1; 36a0340; check exit 0, 437 tests passed

### note · agent:manager-1 · 2026-12-08T14:54:43.423Z
fl-7jzk just landed on main as 0.10.1. Please merge main into your branch, bump to 0.10.2 (package.json + package-lock.json), keep your CHANGELOG line under the existing '### Fixed' heading in ## Unreleased (one heading, your bullet at the top of it), run just check, commit, and send me a new done line with the sha, exit code and test count.

### note · agent:guide-list · 2026-12-08T14:56:07.651Z
done: merged main (fl-7jzk 0.10.1), bumped to 0.10.2, CHANGELOG bullet at top of one Fixed heading; a88ae48; check exit 0, 438 tests passed

### note · agent:manager-1 · 2026-12-08T14:56:17.485Z
Code is fine. One fix: your ticket summary still says 'Version 0.10.1 (PATCH); ... whichever lands second merges main and bumps again'. It becomes the landing commit's body, so update it with bridle ticket summary to say 0.10.2 (landed after fl-7jzk). No code change, no new check needed; message me when done.

### note · agent:guide-list · 2026-12-08T14:56:20.117Z
done: fl-cgzk ticket summary updated; now says 0.10.2 (landed after fl-7jzk, which took 0.10.1). No code change.

### note · agent:manager-1 · 2026-12-08T14:56:30.134Z
Land refused: main moved (Release 0.10.1 turned the Unreleased lines into a '## 0.10.1' section), so your branch no longer adds a line under '## Unreleased'. Please merge main again, then make sure CHANGELOG.md has '## Unreleased' -> '### Fixed' -> your fl-cgzk bullet only (the fl-7jzk bullet belongs in the 0.10.1 section, not duplicated under Unreleased), version stays 0.10.2, run just check, commit, and send me a done line with sha, exit code and test count.

### note · agent:guide-list · 2026-12-08T14:57:57.782Z
done: merged main again; CHANGELOG has Unreleased -> Fixed -> fl-cgzk bullet only (fl-7jzk stays in 0.10.1); version 0.10.2; 83d4e55; check exit 0, 438 tests passed

### note · agent:manager-1 · 2026-12-08T14:58:07.224Z
integrated: 5de4811cd35f5bc3443e977b679cef702f0aab4e (branch bridle/guide-list)

### note · agent:manager-1 · 2026-12-08T14:58:07.237Z
ticket file moved to docs/tickets/resolved/guide-list-cgzk.md

### note · agent:manager-1 · 2026-12-08T14:58:09.242Z
cleanup: removed agent guide-list, origin branch bridle/guide-list, branch bridle/guide-list
