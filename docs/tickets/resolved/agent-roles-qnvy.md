---
id: fl-qnvy
title: "List the available agent roles: flume agent roles"
kind: feature
created: 2026-12-21
created_by: external:aide
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-fbg6]
resolved: 2026-12-21T14:48:20Z
---

## The ask

**Adds an intent item (i-733d): waits for the human's explicit word (P8).**

List the agent roles that can be used, with `flume agent roles`. Today no command lists them: you look in the `roles/` folders of every layer. Guides, workflows and packs can already be listed.

## Design

- `flume agent roles` lists each role available to the project, one row per role: its name and the layers it comes from, lowest first (a pack is named).
- It finds roles where `flume agent --role` and `flume prime --role` do: base, workspace packs, workspace, project packs, project. Disabled packs are left out.
- It is a subcommand of `flume agent`; there is no `flume role` command.
- Scope as in rule cli-current-project: the current folder's project by default, `--project`, `--all-projects`. Header row, `--no-header` and `--json` as in rule cli-json-output.
- With no roles, it says so and names `flume pack install --builtin coordinator`.
- The "no role NAME" error points at the command, and so does `flume help usage`, replacing "No command lists the roles".

### Not in this ticket

Printing a role's text (`flume prime --role R` does it), and moving any existing command.

---

## Intent

Existing items it follows: i-fe74, i-c3a7. New item, area CLI:

## i-733d Few top-level commands

Flume keeps its top-level commands few. A new command goes under the existing command it relates to; a new top-level command is added only when it fits under none.

Why: a long list of commands is hard to take in, for the human and for agents (P1); a command grouped with what it relates to is found where you would look for it.

---

## Provenance

### i-733d

- The human, 2026-12-21 (to the aide): "we need to avoid too many top-level commands in the CLI; this is related to an agent, so it should go into agents."
- Earlier, on fl-fbg6: "i'm not sure, but i don't like a huge amount of top-level commands"
- Rejected: `flume role list`, a new top-level command, which the aide had proposed.

---

## Acceptance tests

- **i-733d**: `flume --help` shows no new top-level command, and `flume agent --help` lists `roles`.
- **i-c3a7**: run in a project's folder, the list includes that project's own roles and not another project's; `--project` gives the same from anywhere; `--all-projects` shows every project's.
- **i-fe74**: the default output has a header row; `--no-header` drops it; `--json` prints the same roles as one JSON document.
- Every role listed for a project is accepted by `flume prime --role` there, and a role only in a disabled pack is not listed.

---

## Discussion (for reference, not authoritative)

The human, 2026-12-21 (to the aide, verbatim): "is there any flume command to list the available agent roles?" The aide said no, and proposed `flume role list`. The human: "we need to avoid too many top-level commands in the CLI; this is related to an agent, so it should go into agents."

The name `flume agent roles` is the aide's choice (assumed): `flume agent list` already lists agents.
