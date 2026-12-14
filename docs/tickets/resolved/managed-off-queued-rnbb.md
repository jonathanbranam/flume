---
id: fl-rnbb
title: Management off still types what was queued
kind: fix
created: 2026-12-14
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-upf5, fl-z6gj]
resolved: 2026-12-14T18:33:56Z
---

## The ask

Switching agent management off (`agents: managed` removed from `.flume/config.yaml`) does not stop typing the
daemon has already queued: a context notice waiting up to ten minutes for a turn to end, or the automatic
restart timer, still types into the pane until the daemon restarts. Off must mean off: check the setting again
right before any keys are typed, and drop the queued typing when it is off. Found by fl-upf5
(`docs/research/agent-notifications.md`, section 5).

## Design

- Read the management setting again immediately before typing into a pane (one check where keys are typed),
  not only when the request or notice arrives.
- When it is off: type nothing, drop the queued notice or restart, and log one line on the daemon's stderr
  saying what was dropped and why.
- Spec scenario and test: a context notice queued while managed, management switched off before the turn ends,
  nothing is typed. PATCH bump.

---

## Intent

None. A fix to existing behaviour.

---

## Discussion (for reference, not authoritative)

From fl-upf5's write-up, section 5: "the setting is read when the request or notice arrives, not when the keys
are typed. Turning management off does not cancel typing already waiting (up to ten minutes for a turn to end,
or the restart timer) until the daemon restarts. Checking again in typeLine would close it." The human,
2026-12-14, on pane typing: "It's just that it would need to be controlled if we use it anywhere, which we do,
and agent management needs to be something you can disable."
