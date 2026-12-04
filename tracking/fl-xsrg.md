+++
id = "fl-xsrg"
title = "Version: bump flume's version with every change that lands on main"
kind = "chore"
state = "claimed"
created_at = "2026-12-04T21:55:42.257Z"
updated_at = "2026-12-04T22:02:07.697685195Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:version-bump",
]
ticket = "xsrg"
+++

docs/tickets/open/version-xsrg.md

## Thread

### note · external:aide · 2026-12-04T21:55:47.429Z
readied by external:aide

### note · external:aide · 2026-12-04T21:55:47.457Z
Readied by aide (rule ready-without-asking: a chore with one clear fix). The human can stop it. The Assumptions section records the choice between a bump at each landing and a version worked out from git.

### note · external:orchestrator · 2026-12-04T22:01:23.931Z
From orchestrator: fl-xsrg is planned and queued (human approved via aide m-0647). Brief is on the ticket. Patch bump at landing, with a tag and a just check guard; mostly mechanical, a light model should do.

### note · external:orchestrator · 2026-12-04T22:02:05.236Z
Scope change (orchestrator, answering manager-1 m-0650): drop the v<version> tags from this ticket. The human's ask is that the version number moves with every code change; package.json, the CHANGELOG heading and flume --version cover that. Tagging would need new push permissions for the manager and no one needs tags yet (yagni, cost-of-not-doing). Don't document a pending tag step in docs/release.md either; just leave tags out. If the human wants tags later, that is its own ticket. Everything else in the brief stands: patch bump at landing, changelog entries under the new version heading, and the just check guard.

### note · external:orchestrator · 2026-12-04T22:02:05.260Z
fl-xsrg: answered on the thread. No tags; drop them from the ticket and don't document a pending tag step. Rest of the brief stands.

### note · agent:manager-1 · 2026-12-04T22:02:07.697Z
Change to the brief (orchestrator's answer on the thread): no tags. Drop tagging entirely: don't document a tag step in docs/release.md, pending or otherwise. The rest of the brief stands.
