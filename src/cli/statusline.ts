// `flume statusline` (fl-22rj, fl-76qk): a Claude Code status line command. Reads the session JSON on
// standard input, reports the agent's context use to the daemon, prints one short line of parts
// that have data. It never fails and never blocks: whatever goes wrong, it still prints a line and
// exits 0.
import { spawnSync } from "node:child_process";
import { basename, dirname } from "node:path";
import { Command } from "@commander-js/extra-typings";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { paneName } from "../core/tmux.ts";
import { transcriptTokens, usageTokens } from "../core/transcript.ts";
import { daemonUrl, request } from "../daemon/index.ts";
import { act } from "./program.ts";
import { readStdin } from "./stdin.ts";

type J = Record<string, unknown>;
const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});
const finite = (v: unknown): number | undefined =>
  typeof v === "number" && Number.isFinite(v) ? v : undefined;
/** A text part: control characters (newlines too) become spaces; empty or not a string is missing. */
const text = (v: unknown): string | undefined => {
  if (typeof v !== "string") return undefined;
  return v.replace(/\p{Cc}/gu, " ").trim() || undefined;
};
/** The separator between parts: a space, U+00B7 (middle dot), a space. */
const SEP = " \u00b7 ";
/** How long one git query may take before it is stopped and counts as no answer. */
const GIT_TIMEOUT_MS = 500;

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
  return transcriptTokens(path);
}

/** One git query in `cwd`: its trimmed output, or undefined when git is missing, fails or times out. */
function git(cwd: string, args: string[]): string | undefined {
  const r = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: GIT_TIMEOUT_MS,
    killSignal: "SIGKILL",
  });
  if (r.status !== 0) return undefined;
  return r.stdout.trim() || undefined;
}

/** The folder part: the name of the repository `cwd` belongs to (the main one for a worktree), else of `cwd`. */
function folderName(cwd: string): string | undefined {
  const common = git(cwd, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  if (common) {
    const repo = basename(common) === ".git" ? dirname(common) : common;
    const name = text(basename(repo));
    if (name) return name;
  }
  return text(basename(cwd));
}

/** The context part: "46% 183k", or "183k" when the window size is unknown; undefined when no context is known. */
function contextPart(tokens: number | undefined, size: number | undefined): string | undefined {
  if (tokens === undefined) return undefined;
  const k = `${Math.round(tokens / 1000)}k`;
  return size !== undefined && size > 0 ? `${Math.round((tokens / size) * 100)}% ${k}` : k;
}

/** A usage part from rate_limits, e.g. "5h 9%" (label "5h", key "five_hour"). */
function usagePart(input: J, key: string, label: string): string | undefined {
  const pct = finite(obj(obj(input.rate_limits)[key]).used_percentage);
  return pct === undefined ? undefined : `${label} ${Math.round(pct)}%`;
}

async function run(): Promise<number> {
  let input: J = {};
  try {
    input = obj(JSON.parse(readStdin()));
  } catch {}
  const name = process.env.AGENT_NAME || paneName();
  const tokens = contextTokens(input);
  const size = finite(obj(input.context_window).context_window_size);
  if (name && AGENT_NAME_RE.test(name) && tokens !== undefined) {
    const url = daemonUrl(process.cwd());
    if (url)
      await request(url, "POST", `/api/agents/${name}/context`, {
        tokens,
        session: typeof input.session_id === "string" ? input.session_id : "",
      }).catch(() => undefined);
  }
  const dirOf = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  const dir = dirOf(obj(input.workspace).current_dir) ?? dirOf(input.cwd) ?? process.cwd();
  const cost = finite(obj(input.cost).total_cost_usd);
  const parts = [
    text(name),
    text(obj(input.model).display_name),
    contextPart(tokens, size),
    usagePart(input, "five_hour", "5h"),
    usagePart(input, "seven_day", "7d"),
    folderName(dir),
    git(dir, ["symbolic-ref", "--short", "-q", "HEAD"]),
    cost === undefined ? undefined : `$${cost.toFixed(2)}`,
  ].filter((p): p is string => p !== undefined);
  process.stdout.write(`${parts.length ? parts.join(SEP) : "flume"}\n`);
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
