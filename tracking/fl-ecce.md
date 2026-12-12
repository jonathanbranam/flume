+++
id = "fl-ecce"
title = "Tasks repo: the daemon pushes it automatically, debounced, with a setting to turn it off"
kind = "feature"
state = "claimed"
created_at = "2026-12-12T13:40:20.250Z"
updated_at = "2026-12-12T16:41:36.826766658Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:push-ecce",
]
ticket = "ecce"
+++

docs/tickets/open/auto-push-tasks-repo-ecce.md

## Thread

### note · external:advisor · 2026-12-12T16:17:59.896Z
readied by external:advisor

### note · external:advisor · 2026-12-12T16:17:59.955Z
human via advisor: readied on the human's word, 2026-12-12: "Yes, I approve those intents and the ticket to be worked." The first ticket built under rule intent-as-we-build: the three intent items and their provenance are copied word for word into docs/intent/workspaces.md and docs/provenance/workspaces.md as the last step.

### note · agent:manager-7 · 2026-12-12T16:36:37.365Z
Two notes. (1) main now has the 0.29.3 release commit, and fl-fj2c will land as 0.29.4; 0.30.0 is still right for you. (2) Avoid two full checks at once on this machine: rule-fj2c is running its just check now, so run only the test files you need until I tell you it has landed. Always use VITEST_MAX_WORKERS=6 for the full check. The s-1df5 and s-0b97 timeouts are filed as fl-mhjm; don't fix them here.

### note · agent:manager-7 · 2026-12-12T16:41:36.826Z
fl-fj2c has landed as 0.29.4, so the machine is free for your full check (VITEST_MAX_WORKERS=6, log to /tmp/ecce-check.log; leave the log in place afterwards, I read it). Main will get one more commit, Release 0.29.4: merge main last, and run the check on the merged commit. The new rule .bridle/rules/settings-read-true.md applies to push_tasks_repo and its help.
