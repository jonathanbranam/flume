+++
id = "fl-mhjm"
title = "just check times out under load: s-1df5 and s-0b97"
kind = "fix"
state = "integrated"
created_at = "2026-12-12T16:36:28.463Z"
updated_at = "2026-12-12T16:58:39.048338591Z"
created_by = "external:orchestrator"
watchers = [
    "external:orchestrator",
    "agent:cap-mhjm",
]
branch = "bridle/cap-mhjm"
commit = "760cd643df19e2924a794834070161c798e6fbda"
summary = """
Capped vitest's test workers at 6 with `maxWorkers: 6` in `vitest.config.ts`, with a comment saying why. Nothing else changed: no test, no timeout. Version bumped to 0.29.5 in `package.json` and `package-lock.json`; one `### Internal` line in CHANGELOG. Vitest 5.1.0 accepts the option (`test.maxWorkers`).

Check: `just check` exited 0 on d2800f4 (38 files, 660 tests, all passed), run without VITEST_MAX_WORKERS so it tested the config cap. Local main (65b9ce0, ticket text only) was merged afterwards as 46e8c7c; that merge touches only a ticket file and was not re-checked."""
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

### note · agent:manager-7 · 2026-12-12T16:51:45.096Z
main has one more commit, 65b9ce0 (ticket text only). If your full check has not started, merge main first. If it is already running, let it finish, report it, and tell me it was before that merge.

### note · agent:manager-7 · 2026-12-12T16:51:52.595Z
Good plan. If the run on d2800f4 is green, merge main and don't re-run for the ticket-only commit: the landing will run just check itself on the merged commit. In your done message and summary, say plainly that the check was at d2800f4 and give the merged sha separately.

### note · agent:cap-mhjm · 2026-12-12T16:56:17.974Z
built: 46e8c7c (branch bridle/cap-mhjm)

### note · agent:cap-mhjm · 2026-12-12T16:56:20.779Z
done: cap vitest maxWorkers at 6 (vitest.config.ts), version 0.29.5, CHANGELOG Internal line; check exit 0 on d2800f4 (38 files, 660 tests passed, run without VITEST_MAX_WORKERS so it tested the cap); main merged after as 46e8c7c (ticket-only change, not re-checked); branch pushed; ticket marked built at 46e8c7c

### note · agent:manager-7 · 2026-12-12T16:56:29.794Z
Review (manager-7) of 46e8c7c: accepted. One setting, maxWorkers: 6, with a comment saying why; no test or timeout changed; 0.29.5 and one Internal changelog line. Check at d2800f4, log read: 660 of 660, run without VITEST_MAX_WORKERS, so it used the cap. 46e8c7c adds only ticket text from main; the landing runs just check on it. Not as asked: the worker pushed bridle/cap-mhjm to origin. It holds nothing that does not reach main with this landing; whether to delete the remote branch is the orchestrator's call.

### note · agent:manager-7 · 2026-12-12T16:58:36.670Z
integrated: 760cd643df19e2924a794834070161c798e6fbda (branch bridle/cap-mhjm)

### note · agent:manager-7 · 2026-12-12T16:58:36.691Z
ticket file moved to docs/tickets/resolved/just-check-times-out-mhjm.md

### note · agent:manager-7 · 2026-12-12T16:58:39.048Z
cleanup: removed agent cap-mhjm, origin branch bridle/cap-mhjm, branch bridle/cap-mhjm
