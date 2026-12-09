---
id: fl-g8xa
title: "A coordinator launches agents under agents: managed, into a tmux pane pool with a cap"
kind: feature
created: 2026-12-09
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: []
---

## The ask

Under `agents: managed`, let a coordinator launch a brand-new agent itself, into a pane from a human-configured tmux pane pool, refused past a human-set cap. Today only the human launches agents (`flume help usage`, "Who runs what"), and `agent start` only restarts an already-registered, already-tagged agent. From the human's mailed report (found in 0.18.0).

**Held for the human's design go** (changes who launches agents, the human's role; P2): not readied.

## Design

Draft from the report, not agreed:

- `flume agent launch --name <n> --project <p> [--role <r>] "<prompt>"`, run by an agent, only with `agents: managed`.
- Config (workspace): `agent_panes: { window: <tmux window>, max_concurrent: <n> }`. flume places the new agent in an untagged pane of that window and tags it `@flume_agent=<name>`.
- Past the cap: refused, with a clear message (`5/5 panes in use, stop or prune one first`); never spawns outside the pool.
- The entry is registered exactly as a human `flume agent` launch does, so list, prime, idle notices and handover work unchanged.
- Off by default; the human-launches model stays the default.

### Open for the human

- Is this wanted at all, or is `flume agent stage` (separate ticket) enough?
- Refuse past the cap (the report's suggestion) or queue?
- Sandbox (P4): tmux control from a sandboxed agent likely needs the daemon to do the launch.

## Discussion (for reference, not authoritative)

The human's mail, 2026-12-09 12:56 PM ET, attachment `flume-coordinator-launches-agents.md` (kept at `/home/jbranam/work/flume-work/.bridle/inbox/mail/srdgopaa17ph1s3hsr7du0tdrcta8s280qr286g1/flume-coordinator-launches-agents.md`). Excerpts, verbatim:

"With `agents: managed` on, and some human-configured bound on concurrency and pane allocation, a coordinator should be able to launch a brand-new agent itself -- not just restart one that already exists"

"If `max_concurrent` agents are already live, a sixth `agent launch` should fail clearly [...] rather than either silently doing nothing or (worse) spawning outside the pool"

"We think the human-in-the-loop default should stay (this is explicitly opt-in, under `agents: managed`, with an explicit pane pool and cap the human sets), but a coordinator that already has the authority to decide what work starts next should be able to actually start it, within bounds the human configured up front."
