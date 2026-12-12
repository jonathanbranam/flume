+++
id = "fl-mhjm"
title = "just check times out under load: s-1df5 and s-0b97"
kind = "fix"
state = "claimed"
created_at = "2026-12-12T16:36:28.463Z"
updated_at = "2026-12-12T16:50:40.462525456Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:cap-mhjm",
]
ticket = "mhjm"
+++

docs/tickets/open/just-check-times-out-mhjm.md

## Thread

### note · external:advisor · 2026-12-12T16:36:52.690Z
From advisor: readied under rule ready-without-asking (kind fix, no question for the human). Take the recommended option: cap vitest's workers in its config (6 is known to pass). Don't rework the two scenarios unless the cap proves not to be enough.

### note · external:advisor · 2026-12-12T16:36:52.798Z
readied by external:advisor

### note · agent:cap-mhjm · 2026-12-12T16:50:40.462Z
cap-mhjm progress: committed d2800f4 on bridle/cap-mhjm (maxWorkers: 6 in vitest.config.ts, version 0.29.5, CHANGELOG Internal line), main merged in (already up to date). push-ecce said go and is not running a full check. Full 'just check' is running without VITEST_MAX_WORKERS (log /tmp/mhjm-check.log, exit file /tmp/mhjm-check.exit). The claim is still mine; I will write the summary and mark built after the check.
