// `flume agent start | stop | restart` (fl-kwv4): the daemon types the launch into a tmux pane, and
// ends a session by telling its Claude Code to end (x8xw).
// Off unless the workspace's .flume/config.yaml says `agents: managed`.
import { Command } from "@commander-js/extra-typings";
import { type Entry, readEntry } from "../core/agents.ts";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { paneName } from "../core/tmux.ts";
import {
  agentsManaged,
  daemonUrl,
  findWorkspace,
  foreignRefusal,
  NO_WORKSPACE,
  noDaemon,
  request,
} from "../daemon/index.ts";
import { hasFreshNote, longestEndMs, pollMs } from "../daemon/sessions.ts";
import { act, Usage } from "./program.ts";
import { taskRootOf } from "./root.ts";

type What = "start" | "stop" | "restart" | "done";

const notEnabled = (what: What, name: string) =>
  `Sorry, agent session management is not enabled in this workspace.
Please ask the human to ${
    what === "start"
      ? `start the agent:\n  flume agent --name ${name}`
      : `exit the agent${what === "restart" ? " and restart it" : ""}:\n  /exit   (in the agent's pane)${
          what === "restart" ? `\n  flume agent --name ${name}` : ""
        }`
  }
`;

/** "not ended: " and why, or "not ended yet: "; undefined once it is marked done (ypqk). `was`: its entry before the command. */
async function ended(
  ws: string,
  name: string,
  was: Entry | undefined,
): Promise<string | undefined> {
  for (const end = Date.now() + longestEndMs(); ; ) {
    const e = readEntry(name);
    if (!e) return "not ended: it was removed meanwhile";
    if (foreignRefusal(ws, e)) return "not ended: it was launched in another workspace meanwhile";
    if (e.last_launch !== was?.last_launch) return "not ended: it was launched again meanwhile";
    if (e.done === "true") return undefined;
    if (e.end_failed) return `not ended: ${e.end_failed}`;
    if (e.end_held) return `not ended yet: ${e.end_held}`;
    if (Date.now() > end)
      return "not ended: it has not ended in time; the flume server may have been stopped";
    await new Promise((r) => setTimeout(r, pollMs()));
  }
}

async function run(
  what: What,
  o: {
    name?: string;
    json?: boolean;
    newWindow?: boolean;
    handover?: boolean;
    task?: string;
    epic?: string;
    wait?: boolean;
  },
): Promise<number> {
  if (o.task !== undefined && o.epic !== undefined)
    throw new Usage("use --task or --epic, not both");
  // An agent acts on itself, whatever its pane's label says (rxtd).
  const name = o.name ?? (process.env.AGENT_NAME || paneName());
  if (!name)
    throw new Usage(
      "no agent name given (use --name <name>), AGENT_NAME is not set, and none in the tmux pane",
    );
  if (!AGENT_NAME_RE.test(name))
    throw new Usage(`agent name '${name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  if (o.wait && name === process.env.AGENT_NAME)
    throw new Usage("an agent cannot --wait for its own end: its turn would never be over");
  const ws = findWorkspace(process.cwd());
  if (!ws) {
    process.stderr.write(`flume: ${NO_WORKSPACE}\n`);
    return 1;
  }
  // Before the management check, whose advice would launch the agent in the wrong workspace (jvx5).
  const was = readEntry(name);
  const foreign = foreignRefusal(ws, was);
  if (foreign) {
    process.stderr.write(`flume: ${foreign}\n`);
    return 1;
  }
  if (!agentsManaged(ws)) {
    process.stderr.write(notEnabled(what, name));
    return 1;
  }
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, "POST", `/api/agents/${name}/${what}`, {
        ...(o.newWindow ? { new_window: true } : {}),
        ...(what === "start"
          ? {
              ...(o.task === undefined ? {} : { task: o.task }),
              ...(o.epic === undefined ? {} : { epic: o.epic }),
              ...(process.env.TMUX_PANE ? { ask_pane: process.env.TMUX_PANE } : {}),
            }
          : {}),
        ...(what === "restart" && o.handover === false ? { no_handover: true } : {}),
        ...(what === "done" && o.handover ? { handover: true } : {}),
      })
    : undefined;
  if (!r) {
    process.stderr.write(noDaemon(process.cwd()));
    return 1;
  }
  if (r.status !== 200) {
    process.stderr.write(`flume: ${r.body?.error ?? `request failed (${r.status})`}\n`);
    return 1;
  }
  if (!o.json) {
    if (r.body.asked && what === "done")
      process.stdout.write(
        `${name}: asked for a handover note; its session in pane ${r.body.pane} ends once it is written\n`,
      );
    else if (r.body.asked)
      process.stdout.write(
        `${name}: asked for a handover note; restarts in pane ${r.body.pane} once it is written (--no-handover skips the note)\n`,
      );
    else if (r.body.scheduled)
      process.stdout.write(
        `${name}: ${what} scheduled in pane ${r.body.pane}; it happens after the agent's current turn ends (an agent doing this to itself should end its turn now)\n`,
      );
    else if (what === "stop")
      process.stdout.write(
        `${name}: its restart was stopped; it is not running and will not come back\n`,
      );
    else if (what === "done" && !r.body.scheduled)
      process.stdout.write(`${name}: marked done; its pane ${r.body.pane || "-"} stays open\n`);
    else process.stdout.write(`${name}: ${what} in pane ${r.body.pane}\n`);
  }
  const why = o.wait ? await ended(ws, name, was) : undefined;
  if (o.json) process.stdout.write(`${JSON.stringify(r.body)}\n`);
  else if (o.wait && r.body.scheduled && !why) {
    const without = r.body.asked && !hasFreshNote(taskRootOf(ws) ?? ws, name);
    process.stdout.write(
      `${name}: ended and marked done; its pane ${r.body.pane} stays open${without ? ". Its session ended before it wrote a handover note" : ""}\n`,
    );
  }
  if (!why) return 0;
  process.stderr.write(`flume: ${name} was ${why}\n`);
  return 1;
}

const TEXT: Record<What, string> = {
  start:
    "launch the agent in its own pane, whatever its label says; when that is gone or in use, or the agent has none, flume picks another pane (needs agents: managed in .flume/config.yaml)",
  stop: "end the agent's session: once its current turn ends, with nothing typed into its pane. An agent that is being restarted does not come back. An agent that could not be ended goes on, and flume agent list says why in NOTE; one that is held (its pane is too small to show its whole input line) is ended later by itself (needs agents: managed)",
  done: "end the agent, whose work is over or may come back to it later (--handover): once its current turn ends (an agent doing this to itself should end its turn now) flume ends its session as stop does, frees its pane, which stays open at its shell, and marks the agent done. It then holds no place any more (needs agents: managed). Defaults to the calling agent",
  restart:
    "with no fresh handover note (unread, and written since its last launch), ask the agent with a notification to write one first, and wait for it for up to twice ten minutes (--no-handover skips this); once its turn ends (an agent restarting itself should end its turn now) end its session as stop does, then launch again as start does, which picks up the note. Refused, with the agent left running, when it is known that it could not start again; flume agent list shows a restart that failed later (needs agents: managed)",
};

export function sessionCommands(): Command[] {
  return (["start", "stop", "restart", "done"] as const).map((what) => {
    const c = new Command(what)
      .helpOption("-h, --help")
      .description(TEXT[what])
      .option("--name <name>", "the agent (else AGENT_NAME, else the tmux pane's)")
      .option("--json", "print JSON");
    if (what !== "done")
      c.option(
        "--new-window",
        "when the agent's own pane is gone or in use, open a new tmux window instead of looking for another pane",
      );
    if (what === "start")
      c.option(
        "--task <id>",
        "the task the agent works on: it becomes the agent's (owner and assignee) once it has started, and its parent epic picks the tmux window",
      )
        .option("--epic <id>", "the epic the agent works under: it picks the tmux window")
        .addHelpText(
          "after",
          `
An agent comes back in its own pane. When that is gone or in use (another agent or a program runs in it, or
its prompt is not empty), or the agent has none, flume picks a pane, in this order. 1. A free one: a shell at
an empty prompt that is not kept for another agent. 2. A new pane in a window with fewer than 6: flume splits
it and tiles it. 3. A new window, only when every window that holds agents is full. Flume looks first in the
windows of the agent's epic, if it has one, then in that of its own pane, the asking pane's, those flume
opened for epic-less agents (named agents), and every other window with agents of this workspace. The pane of
an agent that does not run is kept for it until flume agent done, but not that of a flexible one. A new
window is named for the epic, or agents. New windows open in the asking pane's tmux session. An agent whose role or project is
gone is refused. An unknown task, or an --epic that is not an epic, is
refused and nothing is started, and so is a task that task assign would refuse to this caller (held by
someone else, or lent) for an agent; the human is never refused. An agent that already owns the task
changes nothing.
At most agents_max agents of this workspace (a flat key in its .flume/config.yaml, default 12) may run at a
time, those that are idle or wait for the human too. Agents that do not run, and those of other workspaces,
do not count. Past that, start refuses and names the agents that run. Free a place by ending a flexible
agent that has finished or only waits: flume agent done --name NAME, with --handover when its work may come
back to it. An agent not marked flexible keeps its place: do not end it to make room. A restart
of an agent that does not run has the same limit; that of one that runs has none.`,
        );
    if (what === "restart")
      c.option("--no-handover", "restart without asking the agent for a handover note first");
    if (what === "done")
      c.option(
        "--handover",
        "let the agent write a handover note first, unless a fresh one is there",
      )
        .option("--wait", "return only when the agent has ended")
        .addHelpText(
          "after",
          `
Use --handover when the work may come back to the agent: it goes on from its note when it is started again
(flume agent start --name NAME). When it writes none in time, it is not ended. Leave the option out when the
work is over. An agent that could not be ended goes on, and flume agent list says why in NOTE.
With --wait the exit code is 0 once the agent has ended and its place is free, and 1, with the reason, when
it was not ended. That can take as long as its turn and its note do. An agent cannot use it for itself.`,
        );
    return c.action(function (o) {
      return act(this, () => run(what, o as Parameters<typeof run>[1]));
    });
  });
}
