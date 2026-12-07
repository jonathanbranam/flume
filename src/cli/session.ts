// `flume agent start | stop | restart` (fl-kwv4): the daemon types into the agent's tmux pane.
// Off unless the workspace's .flume/config.yaml says `agents: managed`.
import { Command } from "@commander-js/extra-typings";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { paneName } from "../core/tmux.ts";
import {
  agentsManaged,
  daemonUrl,
  findWorkspace,
  NO_WORKSPACE,
  noDaemon,
  request,
} from "../daemon/index.ts";
import { act, Usage } from "./program.ts";

type What = "start" | "stop" | "restart";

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
  o: { name?: string; json?: boolean; newWindow?: boolean; handover?: boolean },
): Promise<number> {
  const name = o.name ?? paneName() ?? process.env.AGENT_NAME;
  if (!name) throw new Usage("no agent name given (use --name <name>) and none in the tmux pane");
  if (!AGENT_NAME_RE.test(name))
    throw new Usage(`agent name '${name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  const ws = findWorkspace(process.cwd());
  if (!ws) {
    process.stderr.write(`flume: ${NO_WORKSPACE}\n`);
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
    else process.stdout.write(`${name}: ${what} in pane ${r.body.pane}\n`);
  }
  return 0;
}

const TEXT: Record<What, string> = {
  start:
    "launch the agent in its registered pane, at its shell (needs agents: managed in .flume/config.yaml)",
  stop: "type /exit into the agent's pane once its current turn ends (needs agents: managed)",
  restart:
    "with no unread handover note, ask the agent to write one first (--no-handover skips this); once its turn ends (an agent restarting itself should end its turn now) type /exit, then launch again, which picks up the note (needs agents: managed)",
};

export function sessionCommands(): Command[] {
  return (["start", "stop", "restart"] as const).map((what) => {
    const c = new Command(what)
      .helpOption("-h, --help")
      .description(TEXT[what])
      .option("--name <name>", "the agent (else the tmux pane's, else AGENT_NAME)")
      .option("--json", "print JSON")
      .option(
        "--new-window",
        "open a new tmux window when the registered pane is gone or busy (never done otherwise)",
      );
    if (what === "restart")
      c.option("--no-handover", "restart without asking the agent for a handover note first");
    return c.action(function (o) {
      return act(this, () => run(what, o as Parameters<typeof run>[1]));
    });
  });
}
