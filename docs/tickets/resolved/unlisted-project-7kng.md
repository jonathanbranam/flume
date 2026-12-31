---
id: fl-7kng
title: A command that changes things refuses an agent's saved project that flume.yaml does not list
kind: bug
created: 2026-12-31
created_by: external:advisor
repos: [flume]
changes: []
specs: []
blocked_by: []
related: [fl-r868, fl-z6bp]
resolved: 2026-12-31T16:33:21Z
---

## The ask

Reported by the packs-setup session, 2026-12-31, on flume 0.39.1 (4fa08fe1f71d): in a throwaway workspace whose flume.yaml lists no projects, `flume pack install FOLDER intent --force`, run by a flume agent, installed into "project flume-packs" and committed it. `flume check` then passed. flume-packs is the agent's project in another workspace. Expected: flume refuses a project that the workspace's flume.yaml does not list.

## Design

Cause, from the code (not reproduced): `currentProject` in `src/cli/project-scope.ts` checks `--project` against flume.yaml, but returns the project saved on the agent's registry entry (found by $AGENT_NAME) unchecked. The registry is shared by every workspace of the user, so an agent of one workspace can bring its project into another.

- When a command that changes things would take its project from the agent's saved project, and there is a flume.yaml that does not name it, flume changes nothing, says so on standard error and exits with code 1. The message names the agent and the project, and says to use --project or --workspace.
- It does not fall back to the workspace: that would silently write to a layer nobody asked for.
- The check is in the one shared function, so every command that changes things gets it, not only `flume pack`.
- Commands that only read, prime included, behave as today, so an agent can still start and read its instructions.
- --project, --workspace and the folder's project work as today.
- The spec changes with it: the current-project requirement in design/specs/cli.md.

---

## Intent

i-c3a7 (Flume knows the project you are in): touched, not changed.

---

## Acceptance tests

- i-c3a7: an agent whose saved project is web, in a workspace whose flume.yaml does not list web, runs flume pack install with no --project. Flume names web and the agent, exits with code 1, and no file or commit is made. The same command with --workspace installs into the workspace.

---

## Discussion (for reference, not authoritative)

The reporter believed the project came from $AGENT_PROJECT. Nothing in flume's source reads that variable to choose a project; the saved registry entry is the source.

Filed and designed on the advisor's judgement, not on the human's word. Refusing in reading commands too was left out: it could stop an agent from being primed after its project is removed from flume.yaml.
