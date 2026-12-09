---
id: fl-6wzr
title: "Agent liveness fails open when ps is unavailable: prune and remove target live agents"
kind: bug
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
resolved: 2026-12-09T20:51:46Z
---

## The ask

Agent liveness fails open: when `ps` can't run (the Claude Code sandbox on macOS refuses it), `isRunning()` returns false, so every agent shows `live: no` and `flume agent prune` offers live agents, even the session running the command, for removal. And `flume agent remove` from a sandboxed agent crashes with a Node stack trace (EPERM on `~/.flume/agents/<name>.yaml`). From the human's mailed report (found in 0.18.0).

## Design

- **Unknown is not dead.** Liveness has three answers: live, not live, unknown. When the process check can't run (`ps` fails, or any error), the answer is unknown.
  - `agent list` / `agent show` print `unknown` (and `--json` carries it).
  - `remove` refuses an unknown agent like a live one (`--force` overrides); `prune` skips unknown agents and says how many it skipped and why.
- **remove and prune go through the daemon** (they already need it running; it runs outside the sandbox and owns handover notes), so they work from a sandboxed agent session (P4). Where the daemon also can't decide liveness, the rule above applies.
- **No stack traces:** any filesystem error in remove/prune is a one-line error naming the path, exit 1.
- Spec scenarios and tests: ps unavailable (unknown, refused, skipped), remove from a process that can't write `~/.flume/agents`.
- Version: PATCH.

### Assumptions

- Going through the daemon is the fix for the sandbox write; if the daemon's own liveness check works (outside the sandbox) agents get a real answer there.

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09 12:56 PM ET, subject "Suggestions and issues filed by a work project / workspace", attachment `flume-agent-liveness-fails-open.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/srdgopaa17ph1s3hsr7du0tdrcta8s280qr286g1/flume-agent-liveness-fails-open.md`). Excerpts, verbatim:

"If liveness cannot be determined, flume says so and refuses, treating \"unknown\" as live, rather than treating the agent as dead."

"Cause: `src/core/agents.ts` `isRunning()` runs `spawnSync(\"ps\", [\"-o\", \"lstart=\", \"-p\", pid])`. In the sandbox `ps` fails (`operation not permitted: ps`), `processStart()` returns no match, and `isRunning()` returns false. The check fails open. A real (non-dry-run) prune from an agent session would try to remove the live coordinator first."

"`~/.flume/agents/` is outside the sandbox's writable paths, so agents can't remove entries. That may be fine, since the human can run it, but it should be a clean error. Alternatively, `remove` and `prune` could go through the daemon (they already need it running), which runs outside the sandbox."
