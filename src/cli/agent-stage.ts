// `flume agent stage` (fl-dbja): a coordinator pre-registers an agent's project, role and first prompt.
import { readFileSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { readEntry } from "../core/agents.ts";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { daemonUrl, noDaemon, request } from "../daemon/index.ts";
import { FLEXIBLE_HELP, FLEXIBLE_OPTION } from "./flexible.ts";
import { act, Usage } from "./program.ts";
import { currentProject, defaultHelp, WORKSPACE_OPTION } from "./project-scope.ts";
import { readStdin, StdinError } from "./stdin.ts";

interface Options {
  name: string;
  project?: string;
  workspace?: boolean;
  role?: string;
  model?: string;
  flexible?: boolean;
  file?: string;
  clear?: boolean;
}

/** The daemon writes the registry (it runs outside a sandbox): fl-6wzr. */
async function stage(text: string | undefined, o: Options): Promise<number> {
  if (!AGENT_NAME_RE.test(o.name))
    throw new Usage(`agent name '${o.name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  if (o.clear && (o.file !== undefined || text !== undefined))
    throw new Usage("use --clear or a prompt, not both");
  if (o.file !== undefined && text !== undefined)
    throw new Usage("give the prompt as an argument or with --file, not both");
  let prompt = text;
  if (o.file !== undefined) {
    try {
      prompt = o.file === "-" ? readStdin() : readFileSync(o.file, "utf8");
    } catch (e) {
      if (e instanceof StdinError) throw new Usage(e.message);
      throw new Usage(`cannot read ${o.file}: ${(e as NodeJS.ErrnoException).code ?? e}`);
    }
  }
  if (!o.clear && (prompt === undefined || prompt.trim() === ""))
    throw new Usage("give the prompt (an argument, or --file <path> or --file -), or --clear");
  // An agent already staged or launched keeps its project unless one is named.
  const named = o.project !== undefined || o.workspace === true;
  const project =
    named || !readEntry(o.name)
      ? currentProject(process.cwd(), { project: o.project, workspace: o.workspace, agent: o.name })
      : undefined;
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, "POST", `/api/agents/${o.name}/stage`, {
        ...(project === undefined ? {} : { project }),
        ...(o.role === undefined ? {} : { role: o.role }),
        ...(o.model === undefined ? {} : { model: o.model }),
        ...(o.flexible === undefined ? {} : { flexible: o.flexible }),
        ...(o.clear ? { clear: true } : { prompt }),
      })
    : undefined;
  if (r?.status !== 200) {
    process.stderr.write(
      r ? `flume: ${r.body?.error ?? `request failed (${r.status})`}\n` : noDaemon(process.cwd()),
    );
    return 1;
  }
  process.stdout.write(
    o.clear ? `cleared the staged prompt of ${o.name}\n` : `staged a prompt for ${o.name}\n`,
  );
  return 0;
}

export function stageCommand(): CommandUnknownOpts {
  return new Command("stage")
    .helpOption("-h, --help")
    .description("register an agent and its first prompt before it is launched")
    .argument("[prompt]", "the first prompt (or use --file)")
    .requiredOption("--name <name>", "the agent to stage")
    .option("--project <p>", "the agent's project, from any folder")
    .option(...WORKSPACE_OPTION)
    .option("--role <r>", "the agent's role")
    .option(
      "--model <m>",
      "the Claude model the agent launches with (not checked; default is claude's own)",
    )
    .option(...FLEXIBLE_OPTION)
    .option("--no-flexible", "the agent keeps its place")
    .option("--file <path>", "read the prompt from a file; - is standard input")
    .option("--clear", "remove the staged prompt")
    .addHelpText(
      "after",
      `${defaultHelp("the workspace", true)}
An agent already staged or launched keeps its project, role and model unless you give them, and stays
flexible or not. ${FLEXIBLE_HELP}

Creates the agent's entry as a launch would, without starting Claude, and stores the prompt as its
staged prompt (apart from handover notes). Run again, it replaces the staged prompt; --clear
removes it. --model is saved on the agent and used on every launch. The next "flume agent --name <name>" with no prompt uses the staged prompt, before any
handover note and the default prompt, and then clears it: it is used once. A prompt given on that
command line wins and leaves the staged one in place. flume agent show says whether one waits.
Refused (exit 1) when the agent is live or may be live (its process could not be checked), and when it
belongs to another workspace (the one it was last launched in, else staged in).`,
    )
    .action(function (prompt, o) {
      return act(this, () => stage(prompt, o));
    });
}
