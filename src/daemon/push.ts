// The daemon pushes the tasks repo (fl-ecce): every 5 minutes and at its start it pushes the tasks
// branch to origin when the remote lacks commits of it. It never pulls, merges or forces. What went
// wrong is kept in <workspace>/.flume/push.json, so that every command the human runs can say it.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { commitsAhead, currentBranch, originHead, originUrl, pushBranch } from "../core/git.ts";
import { readBranch } from "../core/layout.ts";
import { ensureFlumeDir, pushSetting } from "./record.ts";

// FLUME_TEST_PUSH_* are test seams: the times are not the human's to set (fl-ecce).
const time = (name: string, dflt: number) => Number(process.env[`FLUME_TEST_PUSH_${name}`]) || dflt;
const interval = () => time("INTERVAL_MS", 5 * 60_000);
const timeout = () => time("TIMEOUT_MS", 60_000);
/** How long a network or login failure lasts before the human is told. */
const patience = () => time("PATIENCE_MS", 60 * 60_000);

interface Saved {
  last_pushed?: string;
  /** The last push failed; `since` is the first failure in a row. */
  problem?: { branch: string; conflict: boolean; reason: string; since: string };
}

const file = (ws: string) => join(ws, ".flume", "push.json");

function load(ws: string): Saved {
  try {
    const j = JSON.parse(readFileSync(file(ws), "utf8"));
    return j && typeof j === "object" ? j : {};
  } catch {
    return {};
  }
}

function save(ws: string, s: Saved): void {
  ensureFlumeDir(ws);
  writeFileSync(file(ws), `${JSON.stringify(s)}\n`);
}

/** The branch the tasks repo's record is kept on. */
export const tasksBranch = (root: string): string => readBranch(root) ?? originHead(root) ?? "main";

export interface PushFacts {
  /**
   * off; no_remote; ok (nothing waits); waiting (for the next look); flume_yaml (it cannot be
   * read); branch (another branch is checked out); conflict; failed.
   */
  state: "off" | "no_remote" | "ok" | "waiting" | "flume_yaml" | "branch" | "conflict" | "failed";
  /** The tasks branch. */
  branch: string | null;
  /** The branch checked out; "" when none is. */
  checked_out: string | null;
  last_pushed: string | null;
  /** How many commits the remote lacks. */
  waiting: number;
  reason: string | null;
  /** When the failures began. */
  since: string | null;
}

/** What `flume status` says about pushing, read from the files and the clone (no network). */
export function pushFacts(ws: string, root: string): PushFacts {
  const saved = load(ws);
  const facts: PushFacts = {
    state: "off",
    branch: null,
    checked_out: null,
    last_pushed: saved.last_pushed ?? null,
    waiting: 0,
    reason: null,
    since: null,
  };
  const setting = pushSetting(ws);
  if (!setting.on) return { ...facts, reason: setting.why ?? null };
  if (originUrl(root) === undefined) return { ...facts, state: "no_remote" };
  let branch: string;
  try {
    branch = tasksBranch(root);
  } catch (e) {
    // Conflict markers during the merge we ask for do this: status must still answer.
    return { ...facts, state: "flume_yaml", reason: (e as Error).message };
  }
  const here = currentBranch(root);
  const at = { ...facts, branch, checked_out: here };
  if (here !== branch) {
    const reason = `${here ? `branch ${here}` : "no branch"} is checked out, not the tasks branch ${branch}`;
    return { ...at, state: "branch", waiting: commitsAhead(root, branch, "HEAD"), reason };
  }
  const waiting = commitsAhead(root, branch);
  if (waiting === 0) return { ...at, state: "ok" };
  const p = saved.problem?.branch === branch ? saved.problem : undefined;
  if (!p) return { ...at, state: "waiting", waiting, reason: "not pushed yet" };
  const state = p.conflict ? "conflict" : "failed";
  return { ...at, state, waiting, reason: p.reason, since: p.since };
}

/** The warning every command of the human's prints; undefined when there is nothing to tell them. */
export function pushWarning(ws: string, root: string): string | undefined {
  const f = pushFacts(ws, root);
  const git = `git -C ${root}`;
  const head = "flume: warning: the tasks repo is not being pushed:";
  if (f.state === "flume_yaml") return `${head} ${f.reason}; fix flume.yaml in ${root}`;
  if (f.state === "branch")
    return `${head} ${f.reason}; check it out (${git} checkout ${f.branch})`;
  if (f.state === "conflict")
    return `${head} ${f.reason}; merge them (${git} pull --no-rebase origin ${f.branch}) and flume serve pushes the result`;
  if (f.state === "failed" && Date.now() - Date.parse(f.since as string) >= patience())
    return `${head} failing since ${f.since}: ${f.reason}; check the network and your git login (${git} push origin ${f.branch})`;
  return undefined;
}

/** Look now and every 5 minutes, pushing what waits. `say` prints to the flume serve pane. */
export function startPusher(ws: string, root: string, say: (line: string) => void) {
  let running: { stop: () => void } | undefined;
  let closed = false;
  /** The problem the pane was last told of. */
  let told: PushFacts["state"] | undefined;

  const tell = (f: Pick<PushFacts, "state" | "reason">) => {
    const bad = ["flume_yaml", "branch", "conflict", "failed"].includes(f.state);
    if (bad && told !== f.state) {
      say(`the tasks repo is not being pushed: ${f.reason}`);
      told = f.state;
    } else if (!bad && told !== undefined) {
      say("the tasks repo is no longer held back from pushing");
      told = undefined;
    }
  };

  const look = async () => {
    if (running || closed) return;
    const f = pushFacts(ws, root);
    // Nothing is tried: forget a failure that no longer holds anything back.
    if (f.state === "off" || f.state === "no_remote" || f.state === "ok") {
      const { problem, ...rest } = load(ws);
      if (problem) save(ws, rest);
      return tell(f);
    }
    if (f.state === "flume_yaml" || f.state === "branch") return tell(f);
    const branch = f.branch as string;
    const push = pushBranch(root, branch, timeout());
    running = push;
    const r = await push.done;
    running = undefined;
    if (closed) return;
    const { problem, ...rest } = load(ws);
    const now = new Date().toISOString();
    if (r.ok) {
      save(ws, { ...rest, last_pushed: now });
      tell({ state: "ok", reason: null });
    } else {
      const since = problem?.branch === branch ? problem.since : now;
      const next = { branch, conflict: r.conflict === true, reason: r.reason as string, since };
      save(ws, { ...rest, problem: next });
      tell({ state: r.conflict ? "conflict" : "failed", reason: next.reason });
    }
  };

  const safely = () =>
    void look().catch((e) => {
      running = undefined;
      say(`cannot push the tasks repo: ${(e as Error).message}`);
    });
  const timer = setInterval(safely, interval());
  timer.unref();
  safely();

  return {
    close() {
      closed = true;
      clearInterval(timer);
      running?.stop();
    },
  };
}
