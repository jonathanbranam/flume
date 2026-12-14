// `flume agent handover write | show | mark` (fl-b6z4). The daemon owns the note files.
import { readFileSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { AGENT_NAME_RE, formatHandover, type Handover } from "../core/handover.ts";
import { daemonUrl, noDaemon, type Reply, request } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { readStdin, StdinError } from "./stdin.ts";

const NOTE = `A handover note carries your work across a restart: the next launch of this agent with no
prompt starts with the note. Write it for a reader who remembers nothing. A good note says:
  - state: what is done, and where it is (task IDs, branches, commits)
  - in flight: what is half done or running
  - next steps: what to do first
  - open questions: what is undecided, and who must answer
Write it with: flume agent handover write (the text on standard input, or --file PATH).
Only the latest note is kept; git has the earlier ones.
`;

const noteName = (given: string | undefined): string => {
  const name = given ?? process.env.AGENT_NAME;
  if (!name) throw new Usage("no agent name given (use --name <name>) and AGENT_NAME is not set");
  if (!AGENT_NAME_RE.test(name))
    throw new Usage(`agent name '${name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  return name;
};

/** One request about the agent's note; prints why and returns undefined when it did not succeed. */
async function call(
  method: string,
  name: string,
  tail: string,
  body: unknown,
): Promise<Reply["body"] | undefined> {
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, method, `/api/agents/${name}/handover${tail}`, body)
    : undefined;
  if (!r) {
    process.stderr.write(noDaemon(process.cwd()));
    return undefined;
  }
  if (r.status !== 200) {
    const why = r.body?.error ?? `request failed (${r.status})`;
    // The unread refusal (409) is printed as is.
    process.stderr.write(r.status === 409 ? `${why}\n` : `flume: ${why}\n`);
    return undefined;
  }
  return r.body;
}

async function write(o: { name?: string; file?: string; force?: boolean }): Promise<number> {
  const name = noteName(o.name);
  const from = o.file ?? "-";
  let text: string;
  try {
    text = from === "-" ? readStdin() : readFileSync(from, "utf8");
  } catch (e) {
    if (e instanceof StdinError) throw e;
    throw new Usage(`cannot read ${from}: ${(e as Error).message}`);
  }
  if (text.trim() === "") throw new Usage("the handover note is empty");
  const r = await call("PUT", name, "", { body: text, force: o.force === true });
  if (!r) return 1;
  // The note's first line (its heading) shows at once whether the text is the one meant (fl-968z).
  const head = (r.note as Handover).body.split("\n")[0];
  process.stdout.write(`wrote the handover note for ${name}\n${head}\n`);
  return 0;
}

/** Prints the note and its state (the read line of its front matter); changes nothing (fl-c64j). */
async function show(o: { name?: string; json?: boolean }): Promise<number> {
  const name = noteName(o.name);
  const r = await call("GET", name, "", undefined);
  if (!r) return 1;
  const note = r.note as Handover;
  process.stdout.write(o.json ? `${JSON.stringify(note)}\n` : formatHandover(note));
  return 0;
}

async function mark(state: string, o: { name?: string }): Promise<number> {
  if (state !== "read" && state !== "unread") throw new Usage("mark needs read or unread");
  const name = noteName(o.name);
  const r = await call("POST", name, "/mark", { read: state === "read" });
  if (!r) return 1;
  process.stdout.write(
    r.changed
      ? `marked the handover note for ${name} ${state}\n`
      : `the handover note for ${name} is already unread; nothing changed\n`,
  );
  return 0;
}

/** The `flume agent handover` group. */
export function handoverCommand(): CommandUnknownOpts {
  const group = new Command("handover")
    .description("write, show or mark an agent's handover note")
    .helpOption("-h, --help")
    .addHelpText("after", `\n${NOTE}`);
  group
    .command("write")
    .helpOption("-h, --help")
    .description("write the handover note from standard input or a file")
    .option("--name <name>", "the agent (default: AGENT_NAME)")
    .option(
      "--file <path>",
      "read the note from this file; - is standard input (default). Prefer standard input: a shared temp path may hold another agent's text",
    )
    .option("--force", "replace a note that was never read")
    .action(function (o) {
      return act(this, () => write(o));
    });
  group
    .command("show")
    .helpOption("-h, --help")
    .description("print the handover note (does not mark it read)")
    .option("--name <name>", "the agent (default: AGENT_NAME)")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => show(o));
    });
  group
    .command("mark")
    .helpOption("-h, --help")
    .description("mark the note read (the next launch skips it) or unread (it picks it up)")
    .argument("<state>", "read or unread")
    .option("--name <name>", "the agent (default: AGENT_NAME)")
    .action(function (state, o) {
      return act(this, () => mark(state, o));
    });
  return group;
}
