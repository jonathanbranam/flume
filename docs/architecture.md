# Flume's architecture

Status: first version, 2026-12-12, for the human's review. It describes flume 0.29.2 as built.

The shape any implementation of flume must have: its parts, what each one owns, how they
communicate, what is meant to stay fixed, and what its environments allow. What flume is:
[flume.md](flume.md). Why it must do what it does: [intent/](intent/). What exactly it does:
`design/specs/`. Why there is an architecture page: [design/regenerative.md](design/regenerative.md).

A change to what this page says is the human's decision.

## The picture

```
 human            agents (Claude Code)             web UI
   |                     |                           |
   +-------- CLI --------+                           |
       |          |                                  |
       |          +------ HTTP on localhost ---------+
       |                          |
       |                       daemon ----- wakes agents; starts and ends them in tmux (off by default)
       |                          |
       +---- plain files in git: the tasks repo ----+
```

The files are the record. Everything else reads and writes them, and can be replaced.

## The parts

| Part | What it does | What it must not do |
|---|---|---|
| **The files** | hold the tasks, their history and the agents' instructions, as Markdown and YAML in git | need flume to be read |
| **The CLI** | the only way agents use flume, and the human's main way; sets up the workspace, launches agents, prints their instructions | change a task itself, or start the daemon |
| **The daemon** | makes every change to a task, commits it, pushes the tasks repo, and serves the API to the CLI and the web UI; keeps notifications for the agents and wakes them; optionally manages agents' sessions | keep a record of its own, push anything but the tasks repo, pull, merge or force, listen beyond this computer, or answer another host name than localhost, except the UI's address in the workspace's settings, and then only for the read-only pages, after a login when one is set, and for the human's answer to a request, only after a login |
| **The web UI** | shows the workspace's documents, a task's files among them, read-only, and what waits on the human, who can answer it there | read or write the files except through the daemon |
| **Documents** | what agents are told: the base ones flume ships, packs, the workspace's, the project's | run code |
| **Migrations** | bring older files to the current form, once, when the daemon starts | leave code for the old form elsewhere |

## Who owns what

Each kind of data has one owner, the only part that changes it.

| Data | Where | Changed by |
|---|---|---|
| Tasks: fields, parts, comments, history | the tasks repo | the daemon |
| Handover notes | the tasks repo | the daemon |
| The project list, installed packs, installed workflows | the tasks repo | the CLI, when the human runs a setup command |
| Instructions: workflow, roles, guides, templates; the roadmap | the tasks repo | the human, or an agent the human asks, by editing the file |
| The form of the files | the tasks repo | migrations |
| Workspace settings | `.flume/config.yaml`, and `.flume/.env` for the web UI's login, in the workspace folder, not in git | the human; the CLI at set-up (`config.yaml` only) |
| Which devices are logged in to the web UI | `.flume/ui-sessions.json`, not in git | the daemon |
| How pushing the tasks repo stands | `.flume/push.json`, not in git | the daemon |
| Notifications: what flume told each agent, and when the agent read it | `.flume/notifications/`, not in git | the daemon |
| The running daemon's address | `.flume/daemon.json`, not in git | the daemon |
| The agent registry: who exists, where each runs | `~/.flume/agents/`, per computer, not in git | the CLI at launch **and** the daemon |
| The code | each project's own repo | its agents; flume changes nothing there |

Exceptions, as built:

- **The agent registry has two owners.** The CLI writes it at launch, so that an agent can start with
  no daemon; the daemon writes the rest.
- **Renaming a task folder** makes the daemon change the links to it in the files that name it, the
  roadmap included.

## How the parts communicate

- **CLI to daemon**: HTTP with JSON on 127.0.0.1. One request is one complete change and, when it
  changes the tasks repo, one commit.
- **Browser to daemon**: the web UI's built files and the API, on the same address. From a host name the workspace allows (the human's Tailscale), only what the read-only pages need; and when the workspace has a login, nothing but the login page until the human has logged in on that device. The one change the web UI can make is to answer a request that waits on the human. From such a host name that needs a login: when none is set, those pages only read. The daemon takes an answer only from its own pages. A login that is partly set or unreadable lets no one in from there. On this computer there is no login.
- **Agent to flume**: only by running the CLI. Flume's text reaches an agent in its prompt at launch
  and in command output, never through Claude Code hooks.
- **Daemon to agent**: the daemon keeps a notification until the agent has read it with a flume command. To wake an idle agent it ends a
  flume command that the agent keeps running in the background, or, only when the workspace switches it on, sends one short line to the
  inbox that Claude Code opens for each session. That line only says that something waits.
  The daemon types into a tmux pane only to start an agent there. To end one, it tells the
  agent's Claude Code process to end (SIGTERM). It does both only when the workspace switches management on.
- **Agent to agent**: flume has no messaging. Agents leave comments, asks and handover notes.
- **Flume to a remote**: to clone repositories and fetch packs, when the human runs the command;
  and the daemon pushes the tasks repo, and only that, by itself (`push_tasks_repo` in the
  workspace's settings turns it off). Flume never pulls.
- **Without the daemon**: the set-up and check commands still run, on the files directly; an agent
  still launches, with the base instructions; and a command that needs the daemon says to run
  `flume serve`.

## What stays fixed, what is free to change

From slowest to fastest. The higher a part is, the more depends on it and the more care a change takes.

1. **The task files and their layout.** Other tools and people read them, and years of history are in
   them. A change needs a migration.
2. **The CLI's commands and `--json` output.** Agents' instructions and scripts use them.
3. **The daemon's API.** Only flume's own CLI and web UI use it, and they ship together.
4. **The layering of documents**: base, workspace packs, workspace, project packs, project. The
   users' own files depend on the order.
5. **The base documents' words, and the CLI's text for humans.** Free to change.
6. **The code inside each part.** Free to change or replace, as long as the specs hold.

## What the environments allow

Intent is the same everywhere; these limits decide how it is met.

| | Sandbox (work) | No sandbox (home) |
|---|---|---|
| Claude Code hooks | not available | not used either |
| Daemon on localhost | yes, started by the human outside the sandbox | yes, started by the human |
| Flume starts agents in tmux | only if the human switches it on | only if the human switches it on |
| Waking an idle agent | a flume command the agent keeps running in the background | the same, or Claude Code's inbox if the human switches it on |
| Getting flume | `git pull` from public GitHub; packages from a mirror | `git pull` |
| Pushing | the tasks repo, by the daemon, where the remote allows it | the tasks repo by the daemon; a project's code by the human or its agents with git, never by flume |

So everywhere: no hooks, one build step, for the web UI, few dependencies, and nothing that only works with the daemon
managing agents.

## The implementation today

TypeScript on Node, run from source with no build step, all but the web UI. Why, and when to revisit:
[design/stack.md](design/stack.md). In `src/`:

- `core/`: the files and the rules about them, git and flume's version. Imports nothing from the other folders.
- `daemon/`: the HTTP server and agents' sessions. Uses `core/` and `migrations/`.
- `cli/`: the commands. Uses `core/`, `daemon/` and `migrations/`.
- `migrations/`: one file for each change of form.

`base/` holds the documents flume ships and `packs/` its built-in packs.

`ui/` holds the web UI: React, built with Vite by `npm run build` into `ui/dist/`, which is not in git
and which the daemon serves. It reads documents only through the daemon's API.
