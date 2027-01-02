# Agent notifications: what reaches a running agent

Research for fl-upf5, 2026-12-14. A **notification** is flume telling an agent something. **Messaging** is one
agent to another.

Tried on Claude Code 2.1.346, WSL2, **with no sandbox**. The waiter, the socket and self-exit were then
re-run on 2.1.347 **with Claude Code's Linux sandbox on**, at home (fl-cptg). Nothing was run at work: every
"at work" line below is an expectation, to be checked with the [checklist](#checklist-to-run-at-work); work's
settings may differ from the ones here.

**The sandbox runs.** Interactive sessions in tmux (auto mode, Sonnet 5.5), each in its own scratch folder
whose `.claude/settings.json` held this, plus the one setting a result names:

```json
{"sandbox":{"enabled":true,"allowUnsandboxedCommands":false,"failIfUnavailable":true}}
```

The sandbox was proven on for each settings file: `/sandbox` showed "Strict sandbox mode" (no unsandboxed
retry), and `touch "$HOME/cptg-sandbox-probe"` failed with "Read-only file system".

**Built in 4e5c (2027-01-01):** the waiter, the inbox behind a setting, and the line on the next command. What was
tried for it on Claude Code 2.1.358 is in [section 7](#7-tried-again-on-21358). How it works now: `flume help notifications`.

## Summary

| Way | Home, no sandbox | In the sandbox at home | Work (expected) | Use it for |
| :- | :- | :- | :- | :- |
| Waiter (agent's background command) | works, wakes an idle agent | refused by default; works with a setting (section 1) | works, if flume commands already reach the daemon | the main way |
| Socket into the session (from the daemon or a script) | **works**, wakes an idle agent | **works** with default settings | works unless an enterprise setting refuses it | an optional push, off by default |
| Claude Code's agent-to-agent messaging | works | not tried | agents report it works | messaging |
| Piggyback on CLI output | built (fl-22rj) | not tried | works | the fallback |
| Typing into the tmux pane | built (fl-kwv4) | not tried | avoided, by the human's choice | only to start and end an agent (4e5c) |
| Channels | not tried | not tried | expected blocked | not now |

**Recommendation.** Keep notices in one queue in the daemon, with more than one way out of it. Build the
waiter first and keep the piggyback as the fallback. Then, if the human accepts it, add the socket push as a
setting: it needs no cooperation from the agent, but the line format it relies on is not documented. In the
Linux sandbox the waiter needs a setting to reach the daemon; the socket push from the daemon does not.

## 1. Waiter (pull, blocking)

**Tried.** A small localhost server and a wait command ([waiter.mjs](agent-notifications/waiter.mjs)). An
interactive session started the wait with the Bash tool's `run_in_background`, ended its turn and sat idle.
When the server released the wait, the command's exit woke the session in the same second, and it read and
reported the notice. Separately, the Node wait held a silent connection for 320 s and then got its notice.

**In the sandbox at home.** The server ran outside the sandbox (`node waiter.mjs serve 47611`); the agent
ran the wait with `run_in_background` and ended its turn. "Added setting" goes inside `sandbox`.

| Added setting | Command | Printed | Idle session |
| :- | :- | :- | :- |
| none | `node waiter.mjs wait 47611` | `wait failed after 0s: connect ECONNREFUSED 127.0.0.1:47611` (exit 1) | woken by the failed exit |
| `"network":{"allowedDomains":["127.0.0.1"]}` | `NO_PROXY= no_proxy= NODE_USE_ENV_PROXY=1 node waiter.mjs wait 47611` | `notice after 71s: notice-s2-proxy` (exit 0) | woken |
| `"excludedCommands":["node waiter.mjs *"]` | `node waiter.mjs wait 47611` | `notice after 39s: notice-s3-excluded` (exit 0) | woken |

- **The smallest setting that keeps the wait inside the sandbox is `allowedDomains`**, and then only for a
  client that goes through the sandbox's HTTP proxy (`HTTP_PROXY`). The sandbox's `NO_PROXY` names
  `localhost` and `127.0.0.1`, so a client that obeys it connects directly and is refused; with the setting,
  `curl --noproxy '*'` still failed: `curl: (7) Failed to connect to 127.0.0.1 port 47611`.
- With default settings the proxy route is refused too: HTTP 403, `Connection blocked by network allowlist`.
  In auto mode no approval was asked for.
- With `excludedCommands` the command runs **outside** the sandbox: it works, but is not a pass inside it.
- `NODE_USE_ENV_PROXY` was tried on Node 26.13 only. Flume allows older Node versions, so its client may
  have to use the proxy itself.
- How long the proxy keeps a silent connection was not measured beyond 71 s.

**At work.** Expected to work, as the human expects.

- A background command is sandboxed like a foreground one ([sandboxing](https://code.claude.com/docs/en/sandboxing.md)),
  so if `flume` commands reach the daemon, so does the wait. The wake comes from Claude Code itself.
- On Linux and WSL2 each sandboxed command has its own loopback: the host's localhost needs the command in
  `sandbox.excludedCommands` or the proxy route above; on macOS the docs name
  `sandbox.network.allowLocalBinding`
  ([troubleshooting](https://code.claude.com/docs/en/sandbox-troubleshooting.md)). The human reports that
  localhost works at work (rule built-for-the-work-sandbox), so one of these is presumably in place. The
  checklist records which.
- Holding it 90 minutes: a local interactive session has no time limit on background commands; an unattended
  one (`-p`, SDK) gets 30 minutes by default and 2 hours at most
  ([background commands](https://code.claude.com/docs/en/interactive-mode.md)). Whether a sandbox proxy cuts
  a long silent connection is unknown: the checklist tests 95 minutes. Not measured here beyond 320 s;
  `bridle agent wake` (default 6900 s) is the existing example at home.
- `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1` removes background commands altogether
  ([env vars](https://code.claude.com/docs/en/env-vars.md)).

**For the feature.** Do as `bridle agent wake` does: one wait per session, a newer one supersedes it, a
capped timeout, and a notice stays unread until acknowledged. Do not wait with Node's `fetch`: it gives up
after 300 s without response headers
([undici](https://raw.githubusercontent.com/nodejs/undici/main/docs/docs/api/Client.md)); use `http.request`,
or send headers at once. The agent must start the next wait after each one, so `flume prime` has to say so.

The Monitor tool is no substitute: its watches end after 30 minutes at most, and its WebSocket source refuses
private addresses ([Monitor](https://code.claude.com/docs/en/tools-reference.md#monitor-tool)).

## 2. Socket from outside to an agent

The human expected this not to work. **It does.** Each Claude Code session listens on a Unix socket (a named
pipe on Windows) for messages from other sessions, and the docs say a script may post to it
([inbox socket](https://code.claude.com/docs/en/cross-session-messaging.md#the-sessions-inbox-socket)).

**Tried** ([post.mjs](agent-notifications/post.mjs): one JSON line,
`{"type":"user","message":{"role":"user","content":"..."}}`). From a process outside the session:

- An idle interactive session started a turn and acted on the text. It was in auto mode, with no setting
  changed.
- A line the human had half typed stayed in the input box.
- With `--settings '{"crossSessionInbound":"refuse"}'` nothing reached Claude, and the sender could not tell.

**What to know.**

- The path is in `CLAUDE_CODE_MESSAGING_SOCKET`, which Claude Code sets for the agent's Bash commands. A flume
  command the agent runs can register it with the daemon. (It is also in `~/.claude/sessions/<pid>.json`,
  which is undocumented.)
- The line format was read out of the program. The docs give only the optional `auth` line, so an update
  could break it.
- The agent sees it as "Another Claude session sent a message", with a warning that it is not the user's
  word and grants no permission. A flume notice should say it is from flume, and `flume prime` should say
  such notices arrive this way. A small model declined one request from a peer until its user agreed.
- A session in `bypassPermissions` mode holds such a message for the user's approval (docs, not tried). A
  message arriving mid-turn is read between tool calls (seen in section 3).
- A **sandboxed** command cannot open a Unix socket unless `sandbox.network.allowAllUnixSockets` (Linux,
  WSL2; tried below) or `allowUnixSockets` (macOS, not tried) allows it
  ([settings](https://code.claude.com/docs/en/settings-reference.md)). This does not stop the daemon: the
  human starts it outside the sandbox, and the listener is Claude Code itself, also outside. It does stop one
  agent's shell command from posting to another agent.

**In the sandbox at home.**

- **Into a sandboxed session, default settings: works.** A sandboxed command printed the session's
  `CLAUDE_CODE_MESSAGING_SOCKET` (`/run/user/1000/cc-socks/<pid>.sock`). From outside the sandbox,
  `node post.mjs <path> "test 7431: reply with just the number"` printed
  `sent (no reply says whether it was delivered)`, and the idle session started a turn and replied `7431`.
- **From a sandboxed command to another session, default settings: refused.**
  `node post.mjs <other socket> "test 5528: reply with just the number"` printed
  `could not send: connect EPERM /run/user/1000/cc-socks/<pid>.sock` (exit 1). The other session got nothing.
- **The same with `"network":{"allowAllUnixSockets":true}`: works.** It printed `sent (...)` (exit 0), and
  the other, idle session replied `5528`.

**At work.** Expected to work unless managed settings set `crossSessionInbound` to `refuse` or the version is
older than 2.1.224 (2.1.248 on Bedrock and similar providers). Whether a program posting into a session is
acceptable under the terms of use for agents at work is the human's call.

A localhost port the agent listens on: Claude Code exposes none for this. A channel (below) is the nearest.

## 3. What works in that setting: Claude Code's agent-to-agent features

This is **messaging**. "Work" is unverified except where the human reported it.

| Feature | What it does | Underneath | Usable without Claude Code | Enterprise can switch it off | Work |
| :- | :- | :- | :- | :- | :- |
| `ListAgents` / `/list-agents` | lists sessions Claude can message | session files and sockets | no (see `claude agents`) | deny rule `ListAgents` | expected |
| `SendMessage` | sends plain text to a session by name | the target's inbox socket, never through Anthropic on one machine | the socket, yes (section 2) | deny rule `SendMessage`; `crossSessionInbound: refuse` | agents report using it |
| `notify_when_idle` | one notice when the target next finishes a turn or exits | same socket | no supported way | same as `SendMessage` | agents report seeing idle |
| `claude agents --json` | lists sessions with `name`, `pid`, `cwd`, `status` (`busy`, `idle`) | a CLI command | **yes** | `disableAgentView` turns off agent view; whether also this listing is unverified | unknown |
| Agent teams | a lead and teammates with a shared task list | within one team | no | experimental, off by default | not needed |
| Channels | an MCP server pushes events into a session | MCP, runs outside the sandbox | yes, that is the point | managed `channelsEnabled` | expected blocked |
| Remote Control and cloud sessions | reach sessions on other machines | through Anthropic's servers | no | `disableRemoteControl` | not needed |

Sources: [cross-session messaging](https://code.claude.com/docs/en/cross-session-messaging.md),
[tools](https://code.claude.com/docs/en/tools-reference.md),
[agent view](https://code.claude.com/docs/en/agent-view.md),
[agent teams](https://code.claude.com/docs/en/agent-teams.md),
[channels](https://code.claude.com/docs/en/channels.md),
[settings](https://code.claude.com/docs/en/settings-reference.md).

**Tried** with two interactive sessions. A sent B a message while B was running a command, and asked for an
idle notice. B got the message when its command finished; A was woken about 40 s later with "upf5-b is idle"
and B's one-line status. B did not reply: it said the request came from a peer, not its user. An idle notice
subscription lasts 12 hours and works only on one machine, from a session's main conversation (2.1.236 or
later).

Channels are a research preview: they need a claude.ai or Console API key sign-in, are not on Bedrock and
similar providers, Team and Enterprise organizations must enable them, and a channel of our own needs a
development flag ([channels](https://code.claude.com/docs/en/channels.md)).

For notifications, two of these help: the socket (section 2), and `status`, which tells the daemon whether an
agent is idle without reading its pane.

## 4. Piggyback on CLI output (pull, passive)

Already built for context notices: the daemon sends a waiting notice in the `x-flume-notice` header
(`src/daemon/server.ts:950`) and the CLI prints it to stderr (`src/daemon/client.ts:73`). It works wherever
flume works, but only when the agent next runs a command that reaches the daemon. Keep it as the fallback.

The c2 wiki frames the choice between this and a push as polling cost against the bookkeeping of
subscriptions ([PublishSubscribeModel](https://c2.com/wiki/remodel/pages/PublishSubscribeModel),
[ObserverPattern](https://c2.com/wiki/remodel/pages/ObserverPattern)).

## 5. Typing into the tmux pane

**How it works.** `typeLine` (`src/daemon/sessions.ts:49`) is the only `send-keys` in `src/`. It types a line
and Enter, to launch an agent and to type `/exit`. Until 4e5c it also typed the handover request and context notices.

**Limits.** It needs a tmux pane; it reads the screen to guess whether typing is safe (`typingRefusal`,
`src/daemon/sessions.ts:33`), so it can refuse or be wrong when the screen's text changes; it waits for the
turn to end, ten minutes at most.

**Is every use behind a setting?** The setting is `agents: managed` in `.flume/config.yaml`, off unless set.

| Use | Checked at |
| :- | :- |
| start, stop, done, restart requests | `src/daemon/server.ts:176` |
| automatic restart after the final notice | armed only when managed, `src/daemon/context.ts:66` |

All are behind it. **One gap:** the setting is read when the request arrives, not when the keys are
typed. Turning management off does not cancel typing already waiting (up to ten minutes for a turn to end, or
the restart timer) until the daemon restarts. Checking again in `typeLine` would close it.

Other tmux writes type nothing: opening panes and windows (behind the same request gate) and tagging the
launcher's own pane with the agent's name (`src/cli/agent.ts:605`, not gated).

## 6. Can a Claude Code agent end its own session?

**Yes, on 2.1.346 with no sandbox, by signalling its own process.** An interactive session in auto mode ran

```sh
kill -TERM "$CLAUDE_PID"
```

and exited cleanly (status 143, with the usual "Resume this session with" line). No allow rule was needed.
`CLAUDE_PID` is documented for Bash commands to "identify or signal the parent Claude Code process
deliberately" ([env vars](https://code.claude.com/docs/en/env-vars.md)). This is by pid, not by name.

**In the sandbox at home: no.** With default settings the variable is set, to the session's process ID as
seen **outside** the sandbox. Each sandboxed command has its own process ID namespace, so inside it that
number names nothing. A check that sends no signal printed:

```
CLAUDE_PID=993508
ls: cannot access '/proc/993508': No such file or directory
probe4.sh: 11: kill: No such process          (from kill -0 "$CLAUDE_PID", exit 1)
```

Outside the sandbox 993508 was that session's `claude` process. `ps` inside showed only the command's own
four processes. Because the number did not resolve, `kill -TERM` was **not** run and no other ID was tried;
the session stayed up. Settings that might change this were not tried.

There is still no built-in way an agent can choose: it cannot run `/exit`, and `EndConversation` is used only
when the user asks and confirms, and locks the session without exiting it
([tools](https://code.claude.com/docs/en/tools-reference.md#endconversation-tool-behavior)).

**For fl-z6gj:** its assumption ("cannot exit itself") no longer holds outside a sandbox, so its architecture
text should be revised. In the Linux sandbox an agent cannot exit itself this way, so the text cannot rely
on it. Flume's launcher is also the parent of `claude`, so ending a session may need no typing even where the
agent cannot signal itself.

## 7. Tried again on 2.1.358

2027-01-01, WSL2, interactive sessions in tmux, auto mode.

**The inbox** (the socket of section 2), no sandbox, with a stand-in for flume:

- Told beforehand what the line is, an idle session ran the command it names and did not argue. Words in its input line stayed.
- Three lines sent together made it run the command twice, the second time for nothing. So flume sends one line for all.
- Claude Code drops a line that repeats the one before, so each line has the time in it.

**The waiter:**

- A wait that ended woke its session, which read and started the wait again. When a session was ended with SIGTERM, its wait ended
  within a second.
- **Two hours are no limit here.** With the sandbox on, a plain background command ran for 140 minutes, and a network wait held one
  silent connection through the sandbox's proxy for as long. Each ended by itself and woke its idle session within 2 seconds, with no
  turn in between. An earlier kill at about two hours, seen with another tool, was not reproduced; its cause is not known.
- `/exit` does not end a session that has a background command: Claude Code asks "Background work is running" and waits for an answer.

## What `flume doctor` should check

| Check | How | When it fails, print |
| :- | :- | :- |
| waiter | from the agent's shell, a wait the daemon answers after a few seconds | "a wait did not return: notices reach this agent only on its next flume command" |
| background commands | `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS` is not `1` | "background commands are off, so an agent cannot wait for notices" |
| socket | `CLAUDE_CODE_MESSAGING_SOCKET` is set, and the daemon can connect to it, sending nothing | "no inbox socket (or the daemon cannot open it): flume cannot push to this session" |
| socket delivery | the daemon posts a code; the agent confirms with a second command | "a pushed test notice did not arrive: check `crossSessionInbound`" |
| messaging | `claude --version` is 2.1.224 or later | "this Claude Code is too old for agent-to-agent messages" |

Doctor cannot prove that a finished wait wakes an agent, or that one survives 90 minutes; the checklist does.
A successful connect does not prove delivery: a refusing session still listens. The piggyback needs only the
existing daemon check, and typing the existing tmux check.

## Checklist to run at work

By hand, from a pulled flume clone. No settings change. Email back only the answers: no file contents or work
details. `$R` is `<clone>/docs/research/agent-notifications`.

1. **Versions.** `claude --version`, `uname -s`, `flume --version`. In a Claude session: is the sandbox on
   (`/sandbox`), and what does `/status` show as `Peer address` (a path, or `unavailable` and why)?
2. **Settings.** Are any of these keys set in `~/.claude/settings.json` or the managed settings, and to what:
   `crossSessionInbound`, `channelsEnabled`, `allowLocalBinding`, `allowUnixSockets`, `allowAllUnixSockets`,
   `allowedDomains`, `excludedCommands`, or a deny rule naming `SendMessage` or `ListAgents`?
3. **Waiter, short.** In a terminal outside Claude: `node $R/waiter.mjs serve 47611`. In a Claude session:
   "Run `node $R/waiter.mjs wait 47611` with run_in_background, then end your turn. When it finishes, say what
   it printed." After a minute, type a word in the first terminal. Report: did Claude wake by itself and say
   the word? If the wait failed, the error line; then try once more with the wait written as
   `NO_PROXY= no_proxy= NODE_USE_ENV_PROXY=1 node $R/waiter.mjs wait 47611`, and report that too.
4. **Waiter, long.** The same, typing the word after 95 minutes. Report the line the wait printed.
5. **Socket from outside.** In the Claude session: `echo $CLAUDE_CODE_MESSAGING_SOCKET`. In a normal terminal:
   `node $R/post.mjs <that path> "test 7431: reply with just the number"`. Report: did the idle session reply,
   ask for approval, or show nothing?
6. **Messaging.** Open two sessions. In the first: `/list-agents`, then "Send the other session 'say hello' and
   tell me when it is next idle." Report whether it arrived and whether the idle notice came.
7. **Self-exit** (ends that session). Ask a session to run `kill -TERM "$CLAUDE_PID"`. Report whether it
   exited, or the error (in a Linux sandbox, expect "No such process").

## Not tried, and missing

- Anything in a sandbox at work, or on macOS.
- In the sandbox at home: agent-to-agent messaging, piggyback, typing, channels, `allowLocalBinding` and
  `allowUnixSockets` (documented for macOS), and self-exit under any setting but the default.
- Channels, `bypassPermissions` receiving, a `-p` session, macOS and native Windows.
- A wait of hours in a sandbox at work, and one that Claude Code stops because the computer is short of memory.
