# Notifications

Flume tells an agent when something happens that concerns its work, so that nobody has to watch for it and
pass it on:

- a task comes to it: assigned, lent to it with a question, or returned with the answer
- somebody else comments on a task it has, or completes or sends back its step
- the last task that blocked one of its tasks is resolved
- an agent it started did not start, or ended or stopped with its step unfinished
- its context is getting full, or flume wants a handover note from it

An agent is not told of what it did itself. Messages between agents are something else: flume carries none.

## Reading and looking

```sh
flume agent notifications read             # an agent: print its unread ones and mark them read
flume agent notifications list             # anyone: what an agent was told, and when it read it
flume agent notifications list --unread    # the human: what no agent has read yet
```

A notification waits until the agent has got its text with `read`. Waking the agent, or looking with
`list`, marks nothing. It also waits for an agent that does not run. Read ones are deleted after 7 days.

After each flume command an agent is told on standard error when notifications wait for it. This always
works, also when nothing can wake the agent.

When one stays unread for long, flume tells you: after your own commands, in the pane of `flume serve`,
and in the column NOTE of `flume agent list`. How long, in `.flume/config.yaml`:

```yaml
notification_overdue_minutes: 15    # the default
```

## Waking an idle agent

There are two ways. An agent is woken only when there is something to read, and once for several that come
close together.

**A command that waits** is the way without any setting. The agent keeps `flume agent notifications wait`
running in the background; when a notification comes, the command ends, and Claude Code then starts a turn.
Agents launched with `flume agent` are told to do this. It has no time limit and costs nothing while it waits.

**Claude Code's inbox** has to be switched on, in `.flume/config.yaml`:

```yaml
notify_through_inbox: true
```

Claude Code opens an inbox for each session, and flume sends one short line to it. The line says only that
something waits and how to read it. Agents then need no command in the background. Flume learns where a
session's inbox is from its status line (`flume help setup`), or else from the first flume command the agent
runs; until then it cannot wake that session. The form of the line is
not documented by Claude Code, so an update of it may end this way; the notifications are still kept and shown.
A session that bypasses permissions may hold such lines back; an agent there can run the waiting command.

`flume doctor`, run by an agent, says whether each of the two can work.

## With agents: managed

**Switch the inbox on before you restart `flume serve`.** For now flume cannot end an agent that has a command
running in the background, such as the one that waits: `stop`, `done` and `restart` type `/exit`, and
Claude Code then asks "Background work is running" in the agent's pane. Until that is answered, the agent
waits and hears nothing. When it happened, go to the pane and choose:

- **Stay**: the agent goes on as before
- **Exit**: the session ends; start the agent again with `flume agent start`

## In Claude Code's sandbox

On Linux the sandbox keeps commands from reaching the daemon. Every flume command needs this in Claude Code's
settings, not only the one that waits:

```json
{"sandbox": {"excludedCommands": ["flume *"]}}
```

A wait of more than two hours was tried on one computer only. To check it on yours: let an agent start the
wait, leave its session alone for longer than two hours, and look at NOTE in `flume agent list`. It says
"its wait ended without a notification" when something stopped the wait. Then comment on a task the agent has:
the agent should start a turn by itself.

When the computer is very short of memory, Claude Code stops the background commands of sessions that have
been idle for half an hour, the waiting one too. `CLAUDE_CODE_DISABLE_BG_SHELL_PRESSURE_REAP=1` in the
environment of `claude` prevents that, but for every background command, so flume does not set it.
