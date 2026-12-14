---
id: fl-rb2j
title: task claim and assign warn when a blocker is still open
kind: feature
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-ccuh]
resolved: 2026-12-14T18:06:17Z
---

## The ask

When someone claims or assigns a task whose blocked-by lists a task that is still open, flume says so, so the
agent does not start work that is waiting on something else. Resolved blockers are not mentioned, and
blocked-by is not changed.

## Design

- `task claim <id>` and `task assign <id> [name]` (claim is the same as assigning to yourself): when the
  task's blocked-by lists one or more tasks that are still open, print one warning line on stderr, e.g.
  `warning: k7tm is blocked by open tasks: rjb3, m2xd; finish them before starting on it`.
- Only open blockers are named. When every blocker is resolved, or there are none, nothing is printed.
- The claim still happens and exits 0, as today; with `--json` the warning is still on stderr and stdout is
  unchanged (rule cli-json-output). Refusing the claim is a workflow's choice (P3), not this ticket.
- blocked-by is not changed: resolved blockers stay in the list (`close --unblock`, fl-ccuh, is unchanged).
- Update the relations help text (`task --help`, `flume help usage`) to say claim and assign warn about open
  blockers but do not stop the claim.
- Spec scenarios and tests for: an open blocker warns; only resolved blockers, silent; no blockers, silent;
  a mix names only the open ones; with --json, stdout is the same as without a blocker. MINOR bump.

### Assumption

The human said "just block if it's open". Read as: warn when a blocker is open, as the ticket's title and
their earlier "That's fine" on the warning say, not refuse the claim, which would go against the help's
promise and P3. If they meant refuse, this ticket changes to: refuse unless `--force`.

---

## Intent

None. A small warning on existing behaviour; the specs carry it.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-14 (to the advisor, verbatim): "we have a "blocked by" field, and it's currently
informational only. Did we do anything to make that print some text or say, "This ticket is blocked. You
shouldn't start working on it if the blocked-by ticket is not done or finished or won't fix," or something
like that?"

The advisor answered: no; fl-ccuh made blocked-by a plain record and `claim` prints nothing, and offered a
warning on claim. The human, 2026-12-14 (verbatim): "For task claim to warn when a blocker is open, that's
fine, and it's only if the blocker is open. If the blocker is closed, then don't say anything, and we don't
need to remove it from the list. That's not what we should do: just block if it's open."
