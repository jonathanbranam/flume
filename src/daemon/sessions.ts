// Agent session management (fl-kwv4): start, stop and restart agents in tmux panes by typing into
// them. Only when the workspace's .flume/config.yaml says `agents: managed`.
import { existsSync } from "node:fs";
import { type Entry, isRunning, listEntries, readEntry, writeEntry } from "../core/agents.ts";
import { type ClaudeStatus, claudeStatus } from "../core/claude-session.ts";
import { readHandover } from "../core/handover.ts";
import { hasChildren, shq, tmux, tmuxPanes } from "../core/tmux.ts";
import { agentsManaged, foreignRefusal, isOwn, real } from "./record.ts";

export class SessionError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const idleLimitMs = () => Number(process.env.FLUME_SESSION_IDLE_TIMEOUT_MS) || 600_000;
const pollMs = () => Number(process.env.FLUME_SESSION_POLL_MS) || 500;

/** Whether `params` of a styling sequence (ESC [ params m) leave text dim; `dim` is how it was before. */
function dimAfter(params: string, dim: boolean): boolean {
  const codes = params.split(";");
  for (let i = 0; i < codes.length; i++) {
    const code = Number(codes[i]);
    // A colour's own numbers follow it (38;5;N or 38;2;R;G;B): a 2 among them is not "dim".
    if (code === 38 || code === 48 || code === 58) i += Number(codes[i + 1]) === 5 ? 2 : 4;
    else if (code === 2) dim = true;
    else if (code === 0 || code === 22) dim = false;
  }
  return dim;
}

/** The lines of a capture with styling (`capture-pane -e`): all the text, and the text that is not dim. */
function styledLines(capture: string): { all: string; bright: string }[] {
  let all = "";
  let bright = "";
  let dim = false;
  const [first = "", ...rest] = capture.split("\u001b");
  const add = (text: string) => {
    all += text;
    bright += dim ? text.replace(/[^\n]/g, "") : text;
  };
  add(first);
  for (const part of rest) {
    const styling = /^\[([\d;:]*)m/.exec(part);
    if (styling) dim = dimAfter(styling[1] as string, dim);
    // Any other sequence is only taken out: a link (ESC ] ... ESC \), or one that ends with a letter.
    if (part.startsWith("]")) continue;
    add(part.replace(/^(\[[\d;:?]*[A-Za-z]|\\)/, ""));
  }
  const brightLines = bright.split("\n");
  return all.split("\n").map((line, i) => ({ all: line, bright: brightLines[i] ?? "" }));
}

/**
 * Whether the human has text in claude's input line, as a reason not to type (jyje). The input box
 * is what stands between the last two horizontal rules; the upper one may hold the agent's name.
 * Claude Code's own hints there are dim and what the human typed is not, also when the words are
 * the same.
 */
function inputRefusal(pane: string): string | undefined {
  const lines = styledLines(tmux(["capture-pane", "-e", "-p", "-t", pane]) ?? "");
  // A rule starts in the first column; typed text never does, so typed dashes are no rule.
  const rules = lines.flatMap((l, i) => (l.all.startsWith("\u2500\u2500") ? [i] : []));
  const [upper, lower] = rules.slice(-2);
  const box = lower === undefined ? [] : lines.slice((upper as number) + 1, lower);
  if (!box[0]?.all.startsWith(PROMPT)) return "flume does not recognize its input line";
  const typed = box.map((l, i) => (i === 0 ? l.bright.replace(PROMPT, "") : l.bright));
  return typed.some((t) => t.trim() !== "") ? "its input line has text in it" : undefined;
}

/** Claude Code's prompt sign. In shell mode it is another. */
const PROMPT = "\u276f";

/**
 * Whether it is safe to type into `pane`, as a reason when it is not. Typing must never clobber a
 * line the human is typing: in a shell the last line must end with a prompt and nothing after it;
 * in claude the input line must hold nothing the human typed. Whether claude is in a turn or waits
 * for an answer is not seen here: see `exitWhenIdle`.
 */
export function typingRefusal(pane: string, into: "shell" | "claude"): string | undefined {
  if (into === "claude") return inputRefusal(pane);
  const lines = (tmux(["capture-pane", "-p", "-t", pane]) ?? "").split("\n");
  const last = lines.findLast((l) => l.trim() !== "") ?? "";
  return /[$#%>\u276f]\s*$/.test(last) ? undefined : "its shell line is not an empty prompt";
}

/** What was to be typed is dropped for good, not kept for later. */
class Dropped extends SessionError {}

/**
 * Type one line into agent `name`'s pane and press Enter. The only place keys are typed, so
 * management is read again here (fl-rnbb), and so is the agent's workspace (jvx5): typing may have
 * been queued before management was switched off or the agent was launched in another workspace.
 * `auto`: the daemon types it by itself, not for a command, so an agent whose workspace is not
 * known is left alone too.
 */
function typeLine(ws: string, name: string, pane: string, text: string, auto: boolean): void {
  const entry = readEntry(name);
  const foreign =
    foreignRefusal(ws, entry) ??
    (auto && !(entry && isOwn(ws, entry))
      ? `agent '${name}' is no longer known to belong to this workspace (${real(ws)}).`
      : undefined);
  if (foreign) throw new Dropped(409, `${foreign} Dropped, not typed in pane ${pane}: ${text}`);
  if (!agentsManaged(ws))
    throw new Dropped(
      409,
      `agent management is off (no "agents: managed" in .flume/config.yaml); dropped, not typed in pane ${pane}: ${text}`,
    );
  if (tmux(["send-keys", "-t", pane, "-l", text]) === undefined)
    throw new SessionError(500, `tmux could not type into pane ${pane}`);
  tmux(["send-keys", "-t", pane, "Enter"]);
}

export function launchCommand(name: string): string {
  const e = readEntry(name);
  const parts = ["flume", "agent", "--name", name];
  // No project is said out loud: the window's folder may be a project's.
  if (e?.project) parts.push("--project", e.project);
  else parts.push("--workspace");
  if (e?.role) parts.push("--role", e.role);
  return parts.map(shq).join(" ");
}

function known(name: string): Entry {
  const e = readEntry(name);
  if (!e)
    throw new SessionError(
      404,
      `no agent '${name}'; stage it with flume agent stage, or launch it once by hand: flume agent --name ${name}`,
    );
  return e;
}

function panesNow() {
  const panes = tmuxPanes();
  if (!panes) throw new SessionError(500, "tmux did not answer; is it running?");
  return panes;
}

/** Most panes in one agent window (6-up, fl-g8xa). */
const PER_WINDOW = 6;

/**
 * Where a staged, never-launched agent goes (fl-g8xa), in order: an idle shell pane in a window of
 * its epic; a window of the epic with room (split, then tiled); a new window for the epic. With no
 * epic the windows are the asking pane's own, then the epic-less agent windows. All of it is
 * synchronous and the pane is tagged before the daemon takes another request, so two starts
 * cannot choose the same pane. Returns the pane, already tagged.
 */
function place(name: string, cwd: string, epic: string, askPane: string | undefined): string {
  const panes = panesNow();
  const asker = askPane ? panes.get(askPane) : undefined;
  const session = asker?.session ?? "";
  const byWindow = new Map<string, string[]>();
  for (const [id, p] of panes)
    if (p.window) byWindow.set(p.window, [...(byWindow.get(p.window) ?? []), id]);
  // The asker's session is looked at first; other sessions' windows still count (no new window
  // while one has room), so the order of the windows is by session.
  const sessionOf = (w: string) => panes.get(byWindow.get(w)?.[0] ?? "")?.session;
  const mine = (w: string) => (sessionOf(w) === session ? 0 : 1);
  const own = (w: string) => (epic ? panes.get(byWindow.get(w)?.[0] ?? "")?.epic === epic : false);
  const windows: string[] = [];
  if (epic) windows.push(...[...byWindow.keys()].filter(own).sort((a, b) => mine(a) - mine(b)));
  else {
    if (asker?.window && byWindow.has(asker.window)) windows.push(asker.window);
    for (const w of [...byWindow.keys()].sort((a, b) => mine(a) - mine(b))) {
      const p = panes.get(byWindow.get(w)?.[0] ?? "");
      if (p?.agentWindow && p.epic === "" && !windows.includes(w)) windows.push(w);
    }
  }
  let pane: string | undefined;
  for (const w of windows) {
    pane = byWindow
      .get(w)
      ?.find(
        (id) =>
          id !== askPane &&
          panes.get(id)?.tag === "" &&
          !hasChildren(panes.get(id)?.pid ?? 0) &&
          typingRefusal(id, "shell") === undefined,
      );
    if (pane) break;
  }
  if (!pane) {
    const w = windows.find((x) => (byWindow.get(x)?.length ?? 0) < PER_WINDOW);
    const first = w ? byWindow.get(w)?.[0] : undefined;
    if (w && first) {
      pane = tmux(["split-window", "-d", "-P", "-F", "#{pane_id}", "-t", first, "-c", cwd])?.trim();
      if (!pane) throw new SessionError(500, "tmux could not split a pane");
      tmux(["select-layout", "-t", w, "tiled"]);
    }
  }
  if (!pane) {
    // A new window is ours alone, so there is no line to clobber; its shell buffers what we type.
    const target = session ? ["-t", `${session}:`] : [];
    pane = tmux([
      "new-window",
      "-d",
      "-P",
      "-F",
      "#{pane_id}",
      ...target,
      "-n",
      epic || "agents",
      "-c",
      cwd,
    ])?.trim();
    if (!pane) throw new SessionError(500, "tmux could not open a window");
    tmux(["set-option", "-w", "-t", pane, "@flume_agents", "1"]);
    if (epic) tmux(["set-option", "-w", "-t", pane, "@flume_epic", epic]);
  }
  tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  return pane;
}

interface Where {
  newWindow?: boolean;
  /** The epic the agent works under (its id), "" for none. */
  epic?: string;
  /** The pane of whoever asked (their TMUX_PANE). */
  askPane?: string;
  /** The daemon launches it by itself, not for a command. */
  auto?: boolean;
}

/**
 * The pane to launch in (fl-jhcr): the agent's registered pane, when it is there and at its
 * shell (its own process has no children, so nothing is typed into vim or a dev server). A new
 * window opens only with `newWindow`; otherwise a pane that is gone or busy is explained. The
 * window opens in the folder the agent was launched in, else the workspace folder (fl-dsny).
 * An agent that was staged and never launched has no pane to reuse: `place` picks one (fl-g8xa).
 */
function launch(name: string, workspace: string, where: Where): string {
  const { pane: saved, folder } = known(name);
  const { newWindow = false, auto = false } = where;
  if (!saved && !folder) {
    const pane = place(name, workspace, where.epic ?? "", where.askPane);
    typeLine(workspace, name, pane, launchCommand(name), auto);
    return pane;
  }
  const p = saved ? panesNow().get(saved) : undefined;
  let pane = saved;
  let problem: string | undefined;
  if (!saved)
    problem = `${name} has no registered pane (it was launched outside tmux), so nothing can be typed for it`;
  else if (!p) problem = `its registered pane ${saved} is gone`;
  else if (p.tag !== name && p.tag !== "")
    problem = `its registered pane ${saved} now belongs to agent ${p.tag}`;
  else if (hasChildren(p.pid))
    problem = `its registered pane ${saved} is busy: something is running in it (not at a shell)`;
  const usable = problem === undefined;
  if (usable) {
    const why = typingRefusal(pane, "shell");
    if (why) throw new SessionError(409, `not typing into pane ${pane}: ${why}`);
  } else if (newWindow) {
    // A new window is ours alone, so there is no line to clobber; its shell buffers what we type.
    const cwd = folder && existsSync(folder) ? folder : workspace;
    const id = tmux(["new-window", "-d", "-P", "-F", "#{pane_id}", "-n", name, "-c", cwd])?.trim();
    if (!id) throw new SessionError(500, "tmux could not open a window");
    pane = id;
  } else {
    throw new SessionError(
      409,
      `${problem}. Nothing was started. Launch it by hand (flume agent --name ${name}) in a shell pane, or use --new-window to open a window`,
    );
  }
  tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  typeLine(workspace, name, pane, launchCommand(name), auto);
  return pane;
}

/** The pane the running agent's launcher recorded; throws when the agent is not running or has none. */
function runningPane(name: string): string | undefined {
  const e = known(name);
  if (!isRunning(e)) return undefined;
  if (!e.pane)
    throw new SessionError(
      409,
      `agent '${name}' is running but was launched outside tmux, so there is no pane to type into; exit it by hand (/exit in its terminal)`,
    );
  if (!panesNow().has(e.pane))
    throw new SessionError(409, `agent '${name}' is running but its pane ${e.pane} is gone`);
  return e.pane;
}

/** Claude Code's state for the agent, from its entry as it is now: it may have been launched again. */
function statusNow(name: string, pane: string): ClaudeStatus {
  const e = readEntry(name);
  // Running in another pane now: its state says nothing about this one.
  if (!e?.launcher_start || e.pane !== pane) return "unknown";
  return claudeStatus(Number(e.launcher_pid), e.launcher_start);
}

type Outcome = "typed" | "dropped" | "refused";

/** Wait until the agent's turn is over, at most until `limit`, then run the guards and type `text`. */
async function typeAfterTurn(
  ws: string,
  name: string,
  pane: string,
  { text, auto, limit }: { text: string; auto: boolean; limit: number },
): Promise<Outcome> {
  let status = statusNow(name, pane);
  while (status === "busy") {
    if (Date.now() > limit) {
      process.stderr.write(`flume: ${name} stayed busy; ${text} not typed in pane ${pane}\n`);
      return "refused";
    }
    await sleep(pollMs());
    status = statusNow(name, pane);
  }
  try {
    const why =
      status === "waiting"
        ? "it is waiting for an answer"
        : status === "unknown"
          ? "flume cannot tell whether it is working"
          : typingRefusal(pane, "claude");
    if (why) throw new SessionError(409, `not typing for ${name} in pane ${pane}: ${why}`);
    typeLine(ws, name, pane, text, auto);
    return "typed";
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return e instanceof Dropped ? "dropped" : "refused";
  }
}

/** Wait until Claude Code has taken what was typed: its state changes or its session ends. */
async function typedTaken(name: string, pane: string): Promise<void> {
  const before = statusNow(name, pane);
  if (before !== "idle" && before !== "shell") return;
  for (const end = Date.now() + 2000; Date.now() < end; ) {
    await sleep(Math.min(pollMs(), 100));
    if (statusNow(name, pane) !== before) return;
  }
}

/** The last message in line for each agent that has one; it settles when the next may be typed. */
const queues = new Map<string, Promise<void>>();

/**
 * In the background: wait until the agent's turn is over (up to FLUME_SESSION_IDLE_TIMEOUT_MS,
 * ten minutes by default), then run the guards and type /exit. A refusal, a timeout, management
 * switched off or an agent that `typeLine` leaves alone goes to the daemon's standard error and nothing is typed.
 * Messages for one agent go one at a time (jyje): Claude Code is busy only a moment after Enter,
 * so a second one could still see it idle and land in the turn that the first one started.
 */
function exitWhenIdle(
  ws: string,
  name: string,
  pane: string,
  { text = "/exit", auto = false }: { text?: string; auto?: boolean } = {},
): Promise<Outcome> {
  const limit = Date.now() + idleLimitMs();
  const outcome = (queues.get(name) ?? Promise.resolve()).then(() =>
    typeAfterTurn(ws, name, pane, { text, auto, limit }),
  );
  const done = outcome
    .then((o) => (o === "typed" ? typedTaken(name, pane) : undefined))
    .catch(() => {})
    .then(() => {
      if (queues.get(name) === done) queues.delete(name);
    });
  queues.set(name, done);
  return outcome;
}

/**
 * Type `text` into the agent's pane once its turn ends (fl-22rj notices). True when the notice is
 * finished with: typed, or dropped (management switched off, or the agent no longer this workspace's). False when it could not be typed.
 */
export async function typeWhenIdle(ws: string, name: string, text: string): Promise<boolean> {
  try {
    const pane = runningPane(name);
    return pane ? (await exitWhenIdle(ws, name, pane, { text, auto: true })) !== "refused" : false;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return false;
  }
}

/** Launch a not-running agent with no cap check, and mark it not done. */
function begin(name: string, cwd: string, where: Where): { name: string; pane: string } {
  const e = known(name);
  if (isRunning(e))
    throw new SessionError(
      409,
      `agent '${name}' is already running${e.pane ? ` in pane ${e.pane}` : " (launched outside tmux)"}`,
    );
  const pane = launch(name, cwd, where);
  const now = readEntry(name);
  if (now?.done) {
    const { done: _d, ...rest } = now;
    writeEntry(rest);
  }
  return { name, pane };
}

/**
 * Start an agent (fl-g8xa: capped). The cap counts the agents of the workspace `cwd` that are not
 * done (ascq), and the one being started whatever its state; past `max` nothing is started.
 */
export function startAgent(
  name: string,
  cwd: string,
  where: Where & { max?: number } = {},
): { name: string; pane: string } {
  const e = known(name);
  const others = listEntries().filter((x) => x.done !== "true" && x.name !== name && isOwn(cwd, x));
  const count = others.length + 1;
  const max = where.max ?? 12;
  if (!isRunning(e) && count > max)
    throw new SessionError(
      409,
      `this workspace's cap of ${max} agents (agents_max in .flume/config.yaml) is reached: ${count} of its agents are registered and not done, counting ${name}. Nothing was started. Make room with flume agent done (an agent that has finished) or flume agent prune (removes agents that are not running)`,
    );
  return begin(name, cwd, where);
}

/**
 * `flume agent done` (fl-g8xa): end the agent's session as stop does, then clear its pane's tag
 * (the pane stays open at its shell) and mark it done. An agent that is not running is marked at
 * once. Replies at once; the rest follows the end of the agent's turn.
 */
export function doneAgent(
  name: string,
  ws: string,
): { name: string; pane: string; scheduled: boolean } {
  const e = known(name);
  const pane = runningPane(name);
  const finish = () => {
    const p = e.pane ? tmuxPanes()?.get(e.pane) : undefined;
    if (e.pane && p?.tag === name) tmux(["set-option", "-p", "-u", "-t", e.pane, "@flume_agent"]);
    const now = readEntry(name);
    if (now) writeEntry({ ...now, done: "true" });
  };
  if (!pane) {
    finish();
    return { name, pane: e.pane, scheduled: false };
  }
  void (async () => {
    if ((await exitWhenIdle(ws, name, pane)) !== "typed") return;
    for (let i = 0; i < 120; i++) {
      await sleep(pollMs());
      if (!isRunning(readEntry(name))) break;
    }
    if (isRunning(readEntry(name)))
      process.stderr.write(`flume: ${name} did not exit; not marked done\n`);
    else finish();
  })();
  return { name, pane, scheduled: true };
}

/** Schedule /exit for after the agent's current turn; replies at once. */
export function stopAgent(
  name: string,
  ws: string,
): { name: string; pane: string; scheduled: true } {
  const pane = runningPane(name);
  if (!pane) throw new SessionError(409, `agent '${name}' is not running`);
  void exitWhenIdle(ws, name, pane);
  return { name, pane, scheduled: true };
}

/** Whether the agent has a handover note nobody has read yet. */
export function hasUnreadNote(root: string, name: string): boolean {
  try {
    return readHandover(root, name)?.read === "";
  } catch {
    return false;
  }
}

const HANDOVER_REQUEST =
  "Write your handover note now with `flume agent handover write`, then end your turn. You will be restarted.";

/**
 * Replies at once. In the background: with no unread handover note (and not `noHandover`), wait
 * for the agent's turn to end, ask it for a note and wait up to the idle limit for the note to
 * appear; no note means no restart. Then wait for the turn to end, type /exit, wait until the
 * pane is back at its shell (polled, up to a minute), then type the launch command. A failure
 * goes to the daemon's standard error. An agent not running is just started.
 */
export function restartAgent(
  name: string,
  cwd: string,
  root: string,
  opts: { newWindow?: boolean; noHandover?: boolean; auto?: boolean } = {},
): { name: string; pane: string; started: boolean; scheduled: boolean; asked: boolean } {
  const { newWindow = false, auto = false } = opts;
  const pane = runningPane(name);
  // A done agent is not expected to restart: the automatic restart leaves it alone (fl-g8xa).
  if (!pane && auto && readEntry(name)?.done === "true")
    return { name, pane: "", started: false, scheduled: false, asked: false };
  if (!pane)
    return {
      ...begin(name, cwd, { newWindow, auto }),
      started: true,
      scheduled: false,
      asked: false,
    };
  const ask = !opts.noHandover && !hasUnreadNote(root, name);
  void (async () => {
    if (ask) {
      if ((await exitWhenIdle(cwd, name, pane, { text: HANDOVER_REQUEST, auto })) !== "typed")
        return;
      const limit = Date.now() + idleLimitMs();
      while (!hasUnreadNote(root, name)) {
        if (Date.now() > limit) {
          process.stderr.write(
            `flume: ${name} wrote no handover note in time; not restarting it (restart --no-handover to skip the note)\n`,
          );
          return;
        }
        await sleep(pollMs());
      }
    }
    if ((await exitWhenIdle(cwd, name, pane, { auto })) !== "typed") return;
    for (let i = 0; i < 120; i++) {
      await sleep(pollMs());
      if (!isRunning(readEntry(name))) break;
    }
    try {
      if (isRunning(readEntry(name))) throw new SessionError(500, "the agent did not exit");
      // It may have become done while we waited: do not launch it again.
      if (readEntry(name)?.done === "true") return;
      // The launcher is gone; the pane's shell may take a moment to be at its prompt.
      const shell = tmuxPanes()?.get(pane)?.pid;
      for (let i = 0; i < 40 && shell !== undefined && hasChildren(shell); i++)
        await sleep(pollMs());
      launch(name, cwd, { newWindow, auto });
    } catch (e) {
      process.stderr.write(`flume: restart of ${name} failed: ${(e as Error).message}\n`);
    }
  })();
  return { name, pane, started: false, scheduled: true, asked: ask };
}
