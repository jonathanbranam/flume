---
id: fl-cgzk
title: flume guide list says 'no guide list'; make it list, and say 'no guide named X'
kind: bug
created: 2026-12-08
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fm4p]
resolved: 2026-12-08T14:58:07Z
---

## The ask

`flume guide list` prints `flume: no guide list`, which reads as "there is no command guide list" when it means "no guide named list". Every other group lists with `list` (task, agent, project, pack), so make `flume guide list` list the guides, and make the not-found error name the guide and say how to list them.

## Design

- `flume guide list` lists the guides, exactly as `flume guide` with no name does (same output,
  `--json`, `--name`, `--project`). `flume guide` with no name keeps working.
- `list` is reserved: `flume check` reports a guide named `list` as a problem.
- A guide that isn't found: `flume: no guide named 'X' (flume guide list shows the guides)` on
  stderr, exit 1.
- `flume guide --help` shows both forms.
- Spec scenarios and tests for the three.

### Assumption (aide, 2026-12-08)

Add `list` rather than only fixing the message, because every other group lists with `list`, and
the human typed it first. Alternative: keep only `flume guide` and fix the message.

## Discussion (for reference, not authoritative)

The human, 2026-12-08 (to the aide, verbatim): "`flume guide list` -> \"flume: no guide list\"
Wow, IDK this is extremely confusing response to a first-time caller. It looks like there is no
command \"guide list\" but what it is saying, i think is \"there is no guide named 'list'\". This
error message needs to be improved; also I'm a little confused on the usage here; I shoul djust
run `flume guide`? Is that right?"
