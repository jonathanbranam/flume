// `flume doctor` (fl-hjfb): which capabilities work in this environment or sandbox. Each check
// runs on its own with its own time limit; one that fails, hangs or crashes is a result and the
// rest still run. Nothing here changes a setting, starts a daemon or types into a pane.
// No result holds a name, a path or task text: every reason is worded here, never copied from a
// system error, so the human can send a result from work.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { release } from "node:os";
import { join } from "node:path";
import { parse, stringify } from "yaml";
import { readEntry } from "./agents.ts";
import { tmuxTry } from "./tmux.ts";
import { findTranscript, SESSION_ID_RE, transcriptTokens } from "./transcript.ts";

export type Status = "ok" | "failed" | "timed out" | "unknown";
export type Kind = "shell" | "agent";
export const KINDS: Kind[] = ["shell", "agent"];
const STATUSES: Status[] = ["ok", "failed", "timed out", "unknown"];

export interface CheckResult {
  id: string;
  /** Short title of the capability. */
  name: string;
  status: Status;
  reason: string;
  /** What flume loses when the capability is missing. */
  loses: string;
  /** A config change the human may make; only suggested, never made. */
  config?: string;
}

export interface Result {
  ran_at: string;
  kind: Kind;
  flume: string;
  claude_code: string;
  node: string;
  os: string;
  checks: CheckResult[];
}

/** What a check may know; filled in by the command. */
export interface Context {
  kind: Kind;
  /** The workspace folder and the tasks repo (flume root), when found. */
  ws?: string;
  root?: string;
  /** "up", "down" or "no-workspace" (no workspace here and no FLUME_URL). */
  daemon: () => Promise<"up" | "down" | "no-workspace">;
  env: NodeJS.ProcessEnv;
  timeoutMs: number;
  /** The state of the built web UI and the commands that build it. */
  ui: () => { build: "ready" | "missing" | "stale"; commands: string };
}

type Out = Pick<CheckResult, "status" | "reason" | "config">;
interface Check {
  id: string;
  name: string;
  loses: string;
  run: (c: Context) => Out | Promise<Out>;
}

const ok = (reason: string): Out => ({ status: "ok", reason });
const failed = (reason: string, config?: string): Out => ({ status: "failed", reason, config });
const unknown = (reason: string): Out => ({ status: "unknown", reason });
class TimedOut extends Error {}

/** Run a program with a time limit; its output, or a result for what went wrong. */
function probe(
  cmd: string,
  args: string[],
  ms: number,
): { out?: string; why?: "missing" | "timeout" | "error" } {
  const r = spawnSync(cmd, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
    timeout: ms,
    killSignal: "SIGKILL",
  });
  const code = (r.error as NodeJS.ErrnoException | undefined)?.code;
  if (code === "ETIMEDOUT") return { why: "timeout" };
  if (code === "ENOENT") return { why: "missing" };
  if (r.status !== 0) return { why: "error" };
  return { out: r.stdout };
}

/** The first a.b.c in a program's output, never the rest of it. */
const versionIn = (s: string | undefined): string | undefined =>
  s?.match(/\d+\.\d+(?:\.\d+)?/)?.[0];

function nodeAndGit(c: Context): Out {
  const node = process.versions.node;
  const [maj = 0, min = 0] = node.split(".").map(Number);
  const g = probe("git", ["--version"], c.timeoutMs);
  if (g.why === "timeout") throw new TimedOut();
  if (g.why) return failed("git does not answer, so flume cannot read or commit its files");
  if (maj < 22 || (maj === 22 && min < 18))
    return failed(`node ${node} is older than 22.18, which flume needs`);
  return ok(`node ${node}, git ${versionIn(g.out) ?? "answers"}`);
}

async function daemon(c: Context): Promise<Out> {
  const d = await c.daemon();
  if (d === "up") return ok("the daemon answers on localhost");
  if (d === "no-workspace")
    return failed("this is not inside a flume workspace and FLUME_URL is not set");
  return failed("no daemon answers here: the human runs flume serve, in its own pane");
}

function writable(dir: string): boolean {
  const f = join(dir, `.flume-doctor-${process.pid}`);
  try {
    writeFileSync(f, "flume doctor test file\n");
  } catch {
    return false;
  }
  try {
    rmSync(f, { force: true });
  } catch {}
  return true;
}

function files(c: Context): Out {
  if (!c.ws || !c.root) return failed("no workspace or tasks repo was found from here");
  try {
    readdirSync(c.root);
    readdirSync(join(c.ws, ".flume"));
  } catch {
    return failed("the workspace or the tasks repo cannot be read");
  }
  const w = writable(c.root);
  const wf = writable(join(c.ws, ".flume"));
  if (w && wf) return ok("the workspace and the tasks repo can be read and written");
  const bad = [w ? "" : "the tasks repo", wf ? "" : "the workspace's .flume folder"].filter(
    Boolean,
  );
  return failed(
    `${bad.join(" and ")} can be read but not written here: changes must go through the daemon`,
  );
}

function tmuxCheck(c: Context): Out {
  const r = tmuxTry(["list-panes", "-a", "-F", "#{pane_id} #{@flume_agent}"], c.timeoutMs);
  if (r.timedOut) throw new TimedOut();
  if (r.out === undefined)
    return failed(
      "tmux does not answer: it is missing, has no server running, or is blocked here",
      "leave agents: managed off in .flume/config.yaml",
    );
  return ok("tmux answers, and panes and their tags can be read");
}

const agentOnly = (c: Context): Out | undefined =>
  c.kind === "shell"
    ? unknown(
        "run in the human's shell, not by an agent: run flume doctor as an agent to learn this",
      )
    : undefined;

function agentName(c: Context): Out {
  const n = c.env.AGENT_NAME;
  if (n) return ok("the agent's name reaches its commands");
  return failed(
    "AGENT_NAME does not reach the agent's commands: flume treats its commands as unnamed",
  );
}

/** Never the address: whoever has it can send the agent lines. */
function inbox(c: Context): Out {
  if (c.env.CLAUDE_CODE_MESSAGING_SOCKET)
    return ok("the address of Claude Code's inbox reaches the agent's commands");
  return failed("Claude Code gives the agent's commands no address of an inbox");
}

function background(c: Context): Out {
  const off = (c.env.CLAUDE_CODE_DISABLE_BACKGROUND_TASKS ?? "").toLowerCase();
  if (["", "0", "false", "no", "off"].includes(off))
    return ok("nothing switches Claude Code's background commands off");
  return failed("CLAUDE_CODE_DISABLE_BACKGROUND_TASKS switches background commands off");
}

function sessionId(c: Context): Out {
  const s = c.env.CLAUDE_CODE_SESSION_ID;
  if (s && SESSION_ID_RE.test(s))
    return ok("the Claude Code session ID reaches the agent's commands");
  return failed("the Claude Code session ID does not reach the agent's commands");
}

function transcript(c: Context): Out {
  const s = c.env.CLAUDE_CODE_SESSION_ID;
  if (!s || !SESSION_ID_RE.test(s))
    return unknown("there is no session ID to look the transcript up by");
  const p = findTranscript(s);
  if (!p) return failed("the session's transcript file cannot be found from here");
  if (transcriptTokens(p) === undefined)
    return unknown("the transcript is found but holds no context figure yet, or cannot be read");
  return ok("the session's transcript is found and its context figure can be read");
}

function statusline(c: Context): Out {
  const n = c.env.AGENT_NAME;
  const s = c.env.CLAUDE_CODE_SESSION_ID;
  if (!n || !s || !SESSION_ID_RE.test(s))
    return unknown("there is no agent name or session ID to look the report up by");
  const e = readEntry(n);
  if (!e) return unknown("the agent's saved entry cannot be read from here");
  if (e.statusline_session === s) return ok("flume statusline has reported for this session");
  return failed(
    "flume statusline has not reported for this session (a brand-new session may not have reported yet)",
  );
}

function uiBuilt(c: Context): Out {
  const { build, commands } = c.ui();
  if (build === "ready") return ok("the web UI is built");
  const why = build === "missing" ? "is not built" : "is older than its source";
  return failed(`the web UI ${why}: in the flume folder, run ${commands}`);
}

const CHECKS: Check[] = [
  { id: "node-git", name: "node and git", loses: "everything: flume cannot run", run: nodeAndGit },
  {
    id: "daemon",
    name: "the daemon answers",
    loses: "task commands, which all go through the daemon",
    run: daemon,
  },
  {
    id: "files",
    name: "workspace and tasks repo",
    loses:
      "reading task files directly, or writing them from this command (writes then go through the daemon)",
    run: files,
  },
  {
    id: "tmux",
    name: "tmux answers",
    loses: "agent liveness and agent management (starting, placing and restarting agents)",
    run: tmuxCheck,
  },
  {
    id: "agent-name",
    name: "AGENT_NAME reaches commands",
    loses: "the agent's identity: its commands are recorded as unnamed",
    run: (c) => agentOnly(c) ?? agentName(c),
  },
  {
    id: "session-id",
    name: "the session ID reaches commands",
    loses: "context from the transcript",
    run: (c) => agentOnly(c) ?? sessionId(c),
  },
  {
    id: "transcript",
    name: "the transcript is readable",
    loses: "context from the transcript (handover notices and restarts without the status line)",
    run: (c) => agentOnly(c) ?? transcript(c),
  },
  {
    id: "statusline",
    name: "flume statusline has run",
    loses: "context from the status line",
    run: (c) => agentOnly(c) ?? statusline(c),
  },
  {
    id: "inbox",
    name: "Claude Code's inbox can be used",
    loses: "waking an idle agent through the inbox (notify_through_inbox)",
    run: (c) => agentOnly(c) ?? inbox(c),
  },
  {
    id: "background",
    name: "background commands are allowed",
    loses: "waking an idle agent through its waiting command (flume agent notifications wait)",
    run: (c) => agentOnly(c) ?? background(c),
  },
  { id: "ui-build", name: "the web UI is built", loses: "the web UI's pages", run: uiBuilt },
];

/** Run one check with its time limit; whatever it does, a result comes back. */
async function runOne(ch: Check, c: Context): Promise<CheckResult> {
  const base = { id: ch.id, name: ch.name, loses: ch.loses };
  let timer: NodeJS.Timeout | undefined;
  try {
    const limit = new Promise<never>((_, rej) => {
      timer = setTimeout(() => rej(new TimedOut()), c.timeoutMs);
    });
    const o = await Promise.race([Promise.resolve().then(() => ch.run(c)), limit]);
    return {
      ...base,
      status: o.status,
      reason: o.reason,
      ...(o.config ? { config: o.config } : {}),
    };
  } catch (e) {
    if (e instanceof TimedOut)
      return { ...base, status: "timed out", reason: "the check did not finish in time" };
    return { ...base, status: "failed", reason: "the check crashed" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Run every check; `only` replaces the list (tests). */
export async function runChecks(c: Context, only: Check[] = CHECKS): Promise<CheckResult[]> {
  const out: CheckResult[] = [];
  for (const ch of only) out.push(await runOne(ch, c));
  return out;
}

/** Claude Code's version from `claude --version`, or "unknown". */
export function claudeVersion(ms: number): string {
  return versionIn(probe("claude", ["--version"], ms).out) ?? "unknown";
}

export const osText = (): string => `${process.platform} ${release().split("-")[0]}`;

/** The saved result of a run, as the file holds it. */
export function makeResult(
  c: Context,
  flume: string,
  checks: CheckResult[],
  now = new Date(),
): Result {
  return {
    ran_at: now.toISOString(),
    kind: c.kind,
    flume,
    claude_code: claudeVersion(c.timeoutMs),
    node: process.versions.node,
    os: osText(),
    checks,
  };
}

const short = (v: unknown, n = 300): string | undefined =>
  typeof v === "string" && v.length <= n ? v : undefined;

/** A result rebuilt from a request body, field by field; undefined when it is not one. */
export function cleanResult(b: unknown): Result | undefined {
  const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
  const kind = KINDS.find((k) => k === o.kind);
  if (!kind || !Array.isArray(o.checks) || o.checks.length > 50) return undefined;
  const checks: CheckResult[] = [];
  for (const raw of o.checks) {
    const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const status = STATUSES.find((s) => s === r.status);
    const id = short(r.id, 40);
    const name = short(r.name);
    const reason = short(r.reason);
    const loses = short(r.loses);
    if (!status || !id || !name || reason === undefined || loses === undefined) return undefined;
    const config = short(r.config);
    checks.push({ id, name, status, reason, loses, ...(config ? { config } : {}) });
  }
  const ran_at = short(o.ran_at, 40);
  const flume = short(o.flume, 80);
  const claude_code = short(o.claude_code, 40);
  const node = short(o.node, 40);
  const os = short(o.os, 80);
  if (!ran_at || !flume || !claude_code || !node || !os || Number.isNaN(Date.parse(ran_at)))
    return undefined;
  return { ran_at, kind, flume, claude_code, node, os, checks };
}

export const ENV_DIR = "environment";

/** Write the result as environment/<UTC timestamp>-<kind>.yaml in `root`; the path relative to it. Earlier files are kept. */
export function saveResult(root: string, r: Result, now = new Date()): string {
  const dir = join(root, ENV_DIR);
  mkdirSync(dir, { recursive: true });
  const t = new Date(Math.floor(now.getTime() / 1000) * 1000);
  for (;;) {
    const stamp = t
      .toISOString()
      .replace(/\.\d+Z$/, "Z")
      .replaceAll(":", "-");
    const rel = `${ENV_DIR}/${stamp}-${r.kind}.yaml`;
    if (!existsSync(join(root, rel))) {
      writeFileSync(join(root, rel), stringify(r));
      return rel;
    }
    t.setSeconds(t.getSeconds() + 1);
  }
}

/** The latest saved result of `kind`, or undefined. */
export function lastResult(root: string, kind: Kind): Result | undefined {
  try {
    const names = readdirSync(join(root, ENV_DIR))
      .filter((n) => n.endsWith(`-${kind}.yaml`))
      .sort();
    for (const n of names.reverse()) {
      const r = cleanResult(parse(readFileSync(join(root, ENV_DIR, n), "utf8")));
      if (r) return r;
    }
  } catch {}
  return undefined;
}

/** The result as lines for a person. */
export function formatResult(r: Result): string {
  const lines = [
    `${r.kind} run, ${r.ran_at}: flume ${r.flume}, Claude Code ${r.claude_code}, node ${r.node}, ${r.os}`,
  ];
  for (const c of r.checks) {
    lines.push(`${c.status.toUpperCase().padEnd(10)}${c.name}: ${c.reason}`);
    if (c.status !== "ok") lines.push(`          flume loses: ${c.loses}`);
    if (c.config) lines.push(`          suggestion: ${c.config}`);
  }
  return `${lines.join("\n")}\n`;
}
