import { version } from "../core/version.ts";
import { actorName } from "./actor.ts";
import type { PushFacts } from "./push.ts";
import { findWorkspace, NO_WORKSPACE, readRecord } from "./record.ts";

export const NOT_RUNNING =
  "flume: the flume daemon is not running for this workspace.\nAsk the human to start it: flume serve (in its own pane).\n";

/** Whether `cwd` is outside every workspace and no FLUME_URL says where the daemon is. */
export function outsideWorkspace(cwd: string): boolean {
  return !process.env.FLUME_URL && findWorkspace(cwd) === undefined;
}

/** What a command that needs the daemon prints when none answers from `cwd`. */
export function noDaemon(cwd: string): string {
  return outsideWorkspace(cwd) ? `flume: ${NO_WORKSPACE}\n` : NOT_RUNNING;
}

/** The daemon address: FLUME_URL if set, else the one in the daemon.json of the workspace of `cwd`. */
export function daemonUrl(cwd: string): string | undefined {
  const env = process.env.FLUME_URL;
  if (env) return env.replace(/\/+$/, "");
  return readRecord(cwd)?.url;
}

let mismatch: string | undefined;
let checked = false;

/** The one-line warning when the daemon runs another flume than this CLI; undefined when none seen. */
export function daemonMismatch(): string | undefined {
  return mismatch;
}

/** Compare the daemon's version header with this flume's, once per command (fl-vdds). */
function checkDaemonVersion(theirs: string | null): void {
  if (checked || !theirs) return;
  checked = true;
  // FLUME_TEST_CLI_VERSION is a test seam: it stands in for this flume's own version.
  const ours = process.env.FLUME_TEST_CLI_VERSION || version();
  if (theirs === ours) return;
  mismatch = `flume: the daemon runs ${theirs} but this flume is ${ours}; restart flume serve (flume serve stop, then flume serve)`;
  process.stderr.write(`${mismatch}\n`);
}

export interface Reply {
  status: number;
  // biome-ignore lint/suspicious/noExplicitAny: JSON from the daemon
  body: any;
}

/** One JSON request. Returns undefined when nothing answers at `url`. */
export async function request(
  url: string,
  method: string,
  path: string,
  body?: unknown,
): Promise<Reply | undefined> {
  try {
    const res = await fetch(`${url}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        "x-flume-agent": actorName(),
        // The Claude session (fl-2b5x), so the daemon can find the transcript.
        ...(process.env.CLAUDE_CODE_SESSION_ID
          ? { "x-flume-session": process.env.CLAUDE_CODE_SESSION_ID }
          : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(5000),
    });
    // A notice owed to this agent (fl-22rj, e.g. its context is high) arrives as a header.
    const notice = res.headers.get("x-flume-notice");
    if (notice) process.stderr.write(`flume: ${notice}\n`);
    checkDaemonVersion(res.headers.get("x-flume-version"));
    return { status: res.status, body: await res.json().catch(() => null) };
  } catch {
    return undefined;
  }
}

/** The running daemon's address for `cwd`, verified by asking it; undefined when none answers. */
export async function liveDaemon(
  cwd: string,
): Promise<
  { url: string; root: string; version: string; commit: string; push?: PushFacts } | undefined
> {
  const url = daemonUrl(cwd);
  if (!url) return undefined;
  const r = await request(url, "GET", "/api/status");
  if (r?.status !== 200) return undefined;
  const { root, version, commit, push } = r.body;
  return { url, root, version, commit, push };
}
