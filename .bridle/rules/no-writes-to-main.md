---
id: no-writes-to-main
severity: must
roles: [orchestrator, project-manager, manager, worker, reviewer, planner, prototyper, designer, document-reviewer, advisor, aide]
---
Bridle writes nothing to flume's `main`. Flume's changes are made and landed in the workspace
flume-dev, with flume. The one exception is the landing that brought this rule (v29j): bridle still
releases it, resolves its ticket and pushes, and then stops.

- Make no commit on `main` and push none: no landing, no release, no ticket commit, no document, no
  rule, no migration. So run no bridle command that commits there, such as `bridle ticket new`, `set`,
  `link`, `done` or `land`, or `bridle migrate`, and save no document in bridle's web UI.
- The files in `docs/tickets/open/` are frozen: do not change, ready or work them. One that is still
  wanted becomes a flume task.
- Work for flume that reaches the aide, from another project or by email, becomes a flume task, not a
  ticket.
- When a flume-dev agent says that `main` has moved, the aide runs `git pull --ff-only` in bridle's
  clone. Bridle does not pull by itself. If the pull is refused, change nothing and tell the advisor.

Why: only one tool can write to `main`, and since this rule that is flume-dev (flume task v29j; the
human approved the approach on 2027-01-01). How a change lands: `docs/release.md`.
