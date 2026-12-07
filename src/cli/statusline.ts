// `flume statusline` (fl-22rj): a Claude Code status line command. Reads the session JSON on
// standard input, reports the agent's context use to the daemon, prints one short line. It never
// fails and never blocks: whatever goes wrong, it still prints a line and exits 0.
import { readFileSync } from "node:fs";
import { Command } from "@commander-js/extra-typings";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { paneName } from "../core/tmux.ts";
import { daemonUrl, request } from "../daemon/index.ts";
import { act } from "./program.ts";
import { readStdin } from "./stdin.ts";

type J = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});

/** Tokens in the context from a usage object: input plus cache reads and writes. */
const usageTokens = (u: J): number =>
  num(u.input_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens);

/**
 * The context in use: Claude Code's context_window.current_usage when the JSON has it, else the
 * latest assistant message's usage in the session transcript. undefined when neither is found.
 */
export function contextTokens(input: J): number | undefined {
  const cur = obj(obj(input.context_window).current_usage);
  const fromJson = usageTokens(cur);
  if (fromJson > 0) return fromJson;
  const path = input.transcript_path;
  if (typeof path !== "string") return undefined;
  try {
    const lines = readFileSync(path, "utf8").split("\n");
    for (let i = lines.length - 1; i >= 0; i--) {
      const line = lines[i] as string;
      if (!line.includes('"usage"')) continue;
      try {
        const rec = obj(JSON.parse(line));
        if (rec.isSidechain === true) continue;
        const n = usageTokens(obj(obj(rec.message).usage));
        if (n > 0) return n;
      } catch {}
    }
  } catch {}
  return undefined;
}

async function run(): Promise<number> {
  let input: J = {};
  try {
    input = obj(JSON.parse(readStdin()));
  } catch {}
  const name = process.env.AGENT_NAME ?? paneName();
  const tokens = contextTokens(input);
  const size = num(obj(input.context_window).context_window_size);
  if (name && AGENT_NAME_RE.test(name) && tokens !== undefined) {
    const url = daemonUrl(process.cwd());
    if (url)
      await request(url, "POST", `/api/agents/${name}/context`, {
        tokens,
        session: typeof input.session_id === "string" ? input.session_id : "",
      }).catch(() => undefined);
  }
  const parts = [name ?? "flume"];
  if (tokens !== undefined) {
    const pct = size > 0 ? ` (${Math.round((tokens / size) * 100)}%)` : "";
    parts.push(`ctx ${Math.round(tokens / 1000)}k${pct}`);
  }
  process.stdout.write(`${parts.join(" ")}\n`);
  return 0;
}

export function statuslineCommand(): Command {
  return new Command("statusline")
    .helpOption("-h, --help")
    .description(
      "a Claude Code status line command: reports this agent's context use to the daemon and prints a short line (setup: flume help setup)",
    )
    .action(function () {
      return act(this, () => run().catch(() => 0));
    });
}
