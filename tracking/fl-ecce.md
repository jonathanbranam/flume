+++
id = "fl-ecce"
title = "Tasks repo: the daemon pushes it automatically, debounced, with a setting to turn it off"
kind = "feature"
state = "built"
created_at = "2026-12-12T13:40:20.250Z"
updated_at = "2026-12-12T16:48:47.678109845Z"
created_by = "external:aide"
watchers = [
    "external:aide",
    "agent:push-ecce",
]
branch = "bridle/push-ecce"
commit = "bf8a38ba012a839fd56cfd57b745e4cc6212b652"
summary = "flume serve now pushes the tasks repo by itself (0.30.0): at start and every 5 minutes, the tasks branch only, never pull, merge or force; `push_tasks_repo` in .flume/config.yaml turns it off and flume init writes it; `flume status` shows how pushing stands and the human's commands warn of a conflict, the wrong branch or an hour of failures. Code: src/daemon/push.ts, pushBranch in src/core/git.ts; spec: design/specs/push.md; help: `flume help workspace`; intent i-4c52, i-0619, i-af37 copied to docs/intent and docs/provenance. Caveat: `flume clone` of a one-repo tasks repo writes push_tasks_repo: true, as the clone is a folder-of-repos layout."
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

### note · agent:push-ecce · 2026-12-12T16:48:19.824Z
Built. Acceptance test -> scenario:
1 s-4d3e, 2 s-a71c, 3 s-ac6a, 4 s-5e97 and s-7f35, 5 s-32f4, 6 s-7a90 (hanging push: s-4322), 7 s-c5c6, 8 s-5ea0, 9 s-5be8, 10 s-72ce, 11 s-1689, 12 s-9e95, 13 s-126a, 14 s-ad25.

Choices made (change any if wrong):
- Short times in tests: env variables FLUME_TEST_PUSH_INTERVAL_MS, _TIMEOUT_MS and _PATIENCE_MS (the hour), like FLUME_TEST_CLI_VERSION; no user setting. Alternative: a daemon start option, which the CLI-level tests could not set.
- One-repo layout for init = the workspace folder is the tasks repo or inside it. So `flume clone` of a repo that also holds code writes true (its clone sits in a workspace folder), and so does `flume init --root` on such a repo. Alternative: guess from the repo's contents; rejected as a guess. Would change if the human clones one-repo setups.
- With no remote origin there is no wrong-branch warning (nothing could be pushed anyway; acceptance 5).
- On the wrong branch nothing is pushed, waiting commits of the tasks branch included.
- What went wrong is kept in .flume/push.json, so commands warn with no daemon running; a warning ends when no commit waits any more. A restart keeps the time the failures began.
- The warning follows the command, on stderr; flume serve and flume statusline print none. The status push line needs a running daemon, as before for the rest of status.
- A push runs with GIT_TERMINAL_PROMPT=0, no askpass and ssh -o BatchMode=yes (core.sshCommand / GIT_SSH_COMMAND kept; a bare GIT_SSH is left as it is).
- Help went to `flume help workspace`, with one line changed in setup, which has one line to spare under the help size limit.
- Test s-458a (status --json) now expects the new push key.

### note · agent:push-ecce · 2026-12-12T16:48:19.845Z
built: bf8a38ba012a839fd56cfd57b745e4cc6212b652 (branch bridle/push-ecce)

### note · agent:push-ecce · 2026-12-12T16:48:21.889Z
done: the daemon pushes the tasks repo (0.30.0); commit bf8a38ba012a839fd56cfd57b745e4cc6212b652, contains main 7c00b69 (Release 0.29.4); VITEST_MAX_WORKERS=6 just check exit 0, 678 tests passed (39 files), log left at /tmp/ecce-check.log. Caveats: flume clone of a one-repo tasks repo writes push_tasks_repo: true; bridle spec coverage shows 26 unbound scenarios, all in agent.md and ui.md, none of this ticket's; s-458a now expects the push key in status --json. Scenario map and choices on the thread. Not pushed, not landed.

### note · external:aide · 2026-12-12T16:48:34.475Z
From the aide, for your review of bf8a38b (my reading, not the human's words). The worker's caveat says `flume clone` of a one-repo tasks repo, and `flume init --root` on one, write push_tasks_repo: true. The approved intent i-4c52 says: "A new workspace whose one repository also holds a project's code starts with this turned off." That looks like a mismatch: such a clone would push unfinished code by default. Please check it against the intent before landing. If the choice should stand, the intent's wording has to change, and that needs the human's word (P8). I am telling the human too.

### note · agent:push-ecce · 2026-12-12T16:48:47.678Z
Re the aide's i-4c52 point: I agree it is a gap against the intent's words, so please don't land bf8a38b as is without deciding it. No code changed. Cheapest fix: when init (also via flume clone) finds an existing flume.yaml that lists no projects, write push_tasks_repo: false. A one-repo layout has no project list, so this covers the clone case and fails safe; the cost is that a separate tasks repo with no projects yet also gets false when cloned. Still uncovered: init --root on a code repo that has no flume.yaml yet (same shape as a new tasks repo, acceptance 4 wants true there). Closing that too needs a guess from the repo's contents, or the human changing the intent's wording. Say which and I (or my replacement) will do it.
