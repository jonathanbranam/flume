// `flume agent start | stop | restart` (fl-kwv4): the daemon types into the agent's tmux pane.
// Off unless the workspace's .flume/config.yaml says `agents: managed`.
import { Command } from "@commander-js/extra-typings";
import { readEntry } from "../core/agents.ts";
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
import { act, Usage } from "./program.ts";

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

async function run(
  what: What,
  o: {
    name?: string;
    json?: boolean;
    newWindow?: boolean;
    handover?: boolean;
    task?: string;
    epic?: string;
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
  const ws = findWorkspace(process.cwd());
  if (!ws) {
    process.stderr.write(`flume: ${NO_WORKSPACE}\n`);
    return 1;
  }
  // Before the management check, whose advice would launch the agent in the wrong workspace (jvx5).
  const foreign = foreignRefusal(ws, readEntry(name));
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
  if (o.json) process.stdout.write(`${JSON.stringify(r.body)}\n`);
  else {
    if (r.body.asked)
      process.stdout.write(
        `${name}: asked for a handover note; restarts in pane ${r.body.pane} once it is written (--no-handover skips the note)\n`,
      );
    else if (r.body.scheduled)
      process.stdout.write(
        `${name}: ${what} scheduled in pane ${r.body.pane}; it happens after the agent's current turn ends (an agent doing this to itself should end its turn now)\n`,
      );
    else if (what === "done" && !r.body.scheduled)
      process.stdout.write(`${name}: marked done; its pane ${r.body.pane || "-"} stays open\n`);
    else process.stdout.write(`${name}: ${what} in pane ${r.body.pane}\n`);
  }
  return 0;
}

const TEXT: Record<What, string> = {
  start:
    "launch the agent in its registered pane, at its shell; an agent staged with flume agent stage and never launched gets a pane picked by flume (needs agents: managed in .flume/config.yaml)",
  stop: "type /exit into the agent's pane once its current turn ends (needs agents: managed)",
  done: "the agent's work is finished and it is not expected to restart: once its current turn ends (an agent doing this to itself should end its turn now) flume ends its session as stop does, clears its pane's tag, its pane stays open at its shell; it marks the agent done, so it no longer counts toward the cap (needs agents: managed). Defaults to the calling agent",
  restart:
    "with no unread handover note, ask the agent to write one first (--no-handover skips this); once its turn ends (an agent restarting itself should end its turn now) type /exit, then launch again, which picks up the note (needs agents: managed)",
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
        "open a new tmux window when the registered pane is gone or busy (never done otherwise)",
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
A staged agent that was never launched has no pane: flume picks one, in this order. 1. An idle shell pane
(no agent tag, nothing running) in a window of the agent's epic. 2. A window of that epic with fewer than 6
panes: flume splits it and tiles it. 3. A new window for that epic. With neither --task nor --epic (or a
task with no parent epic) the windows are the asking pane's own, then the windows flume opened for
epic-less agents (named agents); the new window is named agents. New windows open in the asking pane's tmux
session. An agent that already has a pane keeps it. An unknown task, or an --epic that is not an epic, is
refused and nothing is started, and so is a task that task assign would refuse to this caller (held by
someone else, or lent) for an agent; the human is never refused. An agent that already owns the task
changes nothing.
At most agents_max agents of this workspace (a flat key in its .flume/config.yaml, default 12) may be
registered and not done; agents of other workspaces do not count. Past that, start refuses and names the
count and the ways out, flume agent done and flume agent prune. restart is not capped.`,
        );
    if (what === "restart")
      c.option("--no-handover", "restart without asking the agent for a handover note first");
    return c.action(function (o) {
      return act(this, () => run(what, o as Parameters<typeof run>[1]));
    });
  });
}
