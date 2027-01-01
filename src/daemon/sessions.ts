// Agent session management (fl-kwv4): start, stop and restart agents in tmux panes by typing into
// them. Only when the workspace's .flume/config.yaml says `agents: managed`.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  type Entry,
  isRunning,
  listEntries,
  liveness,
  otherAgentIn,
  readEntry,
  writeEntry,
} from "../core/agents.ts";
import { type ClaudeStatus, claudeStatus } from "../core/claude-session.ts";
import { readHandover } from "../core/handover.ts";
import { BrokenLayers } from "../core/layers.ts";
import { FLUME_YAML } from "../core/layout.ts";
import { readProjects } from "../core/projects.ts";
import { childrenOf, hasChildren, type Pane, parents, shq, tmux, tmuxPanes } from "../core/tmux.ts";
import { NoRole, primeAnswer } from "./prime.ts";
import { agentsManaged, foreignRefusal, isOwn, real, workspaceOf } from "./record.ts";

export class SessionError extends Error {
  readonly status: number;
  /** The reason alone, for a message that says more around it. */
  readonly reason: string;
  constructor(status: number, message: string, reason = message) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const idleLimitMs = () => Number(process.env.FLUME_SESSION_IDLE_TIMEOUT_MS) || 600_000;
const pollMs = () => Number(process.env.FLUME_SESSION_POLL_MS) || 500;

/**
 * A pause between two looks at an agent (dmqu): the first is `pollMs`, each next one half as long
 * again, at most 20 times the first, and none goes past `limit`.
 */
function pauses(limit: number): () => Promise<unknown> {
  const first = pollMs();
  let next = first;
  return () => {
    const ms = Math.min(next, Math.max(limit - Date.now(), 1));
    next = Math.min(next * 1.5, 20 * first);
    return sleep(ms);
  };
}

/** Look until `seen` is true, for `polls` first pauses of time at most; whether it was. */
async function seenWithin(polls: number, seen: () => boolean): Promise<boolean> {
  const limit = Date.now() + polls * pollMs();
  for (const pause = pauses(limit); !seen(); await pause()) if (Date.now() >= limit) return false;
  return true;
}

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

/** Claude Code's input box, as the pane shows it. */
interface InputBox {
  /** What was typed or pasted, line by line, without the prompt sign, hints and suggestions. */
  typed: string[];
  /** Its first line has the prompt sign. */
  prompt: boolean;
  /** The pane is small: the box's first lines are hidden. */
  hidden: boolean;
  /** The pane is small: the box's lower rule is off the screen. */
  cut: boolean;
  /** The lines below the box. */
  below: string[];
}

/**
 * The input box is what stands between the last two horizontal rules; the upper one may hold the
 * agent's name. Claude Code's own hints there are dim and what the human typed is not, also when
 * the words are the same.
 */
function inputBox(pane: string): InputBox | undefined {
  const lines = styledLines(tmux(["capture-pane", "-e", "-p", "-t", pane]) ?? "");
  // A rule starts in the first column; typed text never does, so typed dashes are no rule.
  const rules = lines.flatMap((l, i) => (l.all.startsWith("\u2500\u2500") ? [i] : []));
  const hides = (rule: number) => /\u2191 \d+ more/.test(lines[rule]?.all ?? "");
  const last = rules.at(-1);
  if (last === undefined) return undefined;
  const cut = hides(last) || lines[last + 1]?.all.startsWith(PROMPT) === true;
  const [upper, lower] = cut ? [last, lines.length] : rules.slice(-2);
  if (upper === undefined || lower === undefined) return undefined;
  const box = lines.slice(upper + 1, lower);
  return {
    typed: box.map((l, i) => (i === 0 ? l.bright.replace(PROMPT, "") : l.bright)),
    prompt: box[0]?.all.startsWith(PROMPT) === true,
    hidden: hides(upper),
    cut,
    below: lines.slice(lower + 1).map((l) => l.all),
  };
}

/** Whether the human has text in claude's input line, as a reason not to type (jyje). */
function inputRefusal(pane: string): string | undefined {
  const box = inputBox(pane);
  if (!box?.prompt || box.cut) return "flume does not recognize its input line";
  return box.typed.some((t) => t.trim() !== "") ? "its input line has text in it" : undefined;
}

/**
 * Whether the input line holds `text`: nothing else ("only"), among other text, or not at all. The
 * box wraps, so blanks do not count. Of a box whose first lines are hidden, the end is compared.
 */
function lineHolds(pane: string, text: string): "only" | "among" | "no" {
  const box = inputBox(pane);
  if (!box || !(box.prompt || box.hidden)) return "no";
  const bare = (t: string) => t.replace(/\s+/g, "");
  const [shown, whole] = [bare(box.typed.join("")), bare(text)];
  if (box.hidden ? shown !== "" && whole.endsWith(shown) : shown === whole) return "only";
  return shown.includes(whole) ? "among" : "no";
}

/** Whether the input line is in vim's VISUAL or VISUAL LINE mode, which Claude Code says below it. */
const inVisualMode = (pane: string) =>
  inputBox(pane)?.below.some((l) => l.trimStart().startsWith("-- VISUAL")) === true;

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
 * Throw when flume may not type `text` for agent `name`. Called before the first key of whatever is
 * typed, so management is read again here (fl-rnbb), and so is the agent's workspace (jvx5): typing
 * may have been queued before management was switched off or the agent was launched in another
 * workspace. `auto`: the daemon types it by itself, not for a command, so an agent whose workspace
 * is not known is left alone too.
 */
function checkMayType(ws: string, name: string, pane: string, text: string, auto: boolean): void {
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
}

const cannotType = (pane: string) => new SessionError(500, `tmux could not type into pane ${pane}`);

/** Type one line into agent `name`'s pane, which is at its shell, and press Enter. */
function typeLine(ws: string, name: string, pane: string, text: string, auto: boolean): void {
  checkMayType(ws, name, pane, text, auto);
  if (tmux(["send-keys", "-t", pane, "-l", text]) === undefined) throw cannotType(pane);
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

type Panes = Map<string, Pane>;

/** The agents this process is restarting, from "/exit" until the launch is typed: workspace and name. */
const restarting = new Set<string>();
const key = (ws: string, name: string) => `${real(ws)}\n${name}`;

/**
 * Whether `pane` is in use for anyone but `name` at a shell (jbzp): another agent is there, or is
 * just then being restarted in it, something runs in it, or its last line is not an empty prompt.
 * The label does not count.
 */
function inUse(ws: string, name: string, id: string, pane: Pane, busy = hasChildren): boolean {
  return (
    busy(pane.pid) ||
    typingRefusal(id, "shell") !== undefined ||
    otherAgentIn(name, id) !== undefined ||
    listEntries().some((e) => e.name !== name && e.pane === id && restarting.has(key(ws, e.name)))
  );
}

/** Whether the label `tag` of pane `id` keeps it for nobody: none, or its agent is not at home there. */
const freeLabel = (tag: string, id: string) => tag === "" || readEntry(tag)?.pane !== id;

/**
 * The windows an agent may go to, in order. With an epic, the epic's. Without one: its own pane's
 * window, the asking pane's, those flume opened for agents with no epic, and every other window that
 * holds agents, but none in which an agent of another workspace runs, except the first two. In each
 * group the windows of the asker's tmux session come first.
 */
function windowsFor(ws: string, name: string, panes: Panes, where: Where): string[] {
  const asker = where.askPane ? panes.get(where.askPane) : undefined;
  const own = panes.get(known(name).pane);
  const session = (asker ?? own)?.session;
  const all = new Map<string, Pane>();
  for (const p of panes.values()) if (p.window && !all.has(p.window)) all.set(p.window, p);
  const other = (p: Pane) => (p.session === session ? 0 : 1);
  const found = [...all.values()].sort((a, b) => other(a) - other(b));
  if (where.epic) return found.filter((p) => p.epic === where.epic).map((p) => p.window);
  const ours = new Set<string>();
  const foreign = new Set<string>();
  for (const e of listEntries()) {
    const window = panes.get(e.pane)?.window;
    const its = window ? workspaceOf(e) : undefined;
    if (!window || !its) continue;
    const live = liveness(e);
    if (its !== real(ws)) {
      if (live !== "no") foreign.add(window);
    } else if (live === "yes") ours.add(window);
  }
  const open = found.filter((p) => !foreign.has(p.window));
  const windows = [
    own?.window,
    asker?.window,
    ...open.filter((p) => p.agentWindow && p.epic === "").map((p) => p.window),
    ...open.filter((p) => p.agentWindow || ours.has(p.window)).map((p) => p.window),
  ];
  return [...new Set(windows.filter((w) => w !== undefined && w !== ""))] as string[];
}

/** Open a window for an agent, marked as one and for its epic, in the asker's tmux session if there is one. */
function openWindow(panes: Panes, windows: string[], where: Where, cwd: string): string {
  const { epic = "", askPane } = where;
  const first = [...panes.values()].find((p) => p.window === windows[0]);
  const session = ((askPane ? panes.get(askPane) : undefined) ?? first)?.session;
  // A new window is ours alone, so there is no line to clobber; its shell buffers what we type.
  const pane = tmux([
    "new-window",
    "-d",
    "-P",
    "-F",
    "#{pane_id}",
    ...(session ? ["-t", `${session}:`] : []),
    "-n",
    epic || "agents",
    "-c",
    cwd,
  ])?.trim();
  if (!pane) throw new SessionError(500, "tmux could not open a window");
  tmux(["set-option", "-w", "-t", pane, "@flume_agents", "1"]);
  if (epic) tmux(["set-option", "-w", "-t", pane, "@flume_epic", epic]);
  return pane;
}

/**
 * A place for an agent whose own pane cannot be used, or that has none (fl-g8xa, jbzp), in order: a
 * free pane in one of its windows; a split of the first of them with room, then tiled; a new window.
 */
function place(
  ws: string,
  name: string,
  panes: Panes,
  where: Where,
  cwd: string,
): { pane: string; free: boolean } {
  const windows = windowsFor(ws, name, panes, where);
  const inWindow = (w: string) => [...panes].filter(([, p]) => p.window === w);
  // Read once for all panes, and only when one has to be checked. Without an answer all are busy.
  let read: { parents: Set<number> | undefined } | undefined;
  const busy = (pid: number) => {
    read ??= { parents: parents() };
    return read.parents?.has(pid) ?? true;
  };
  for (const w of windows)
    for (const [id, p] of inWindow(w))
      if (id !== where.askPane && freeLabel(p.tag, id) && !inUse(ws, name, id, p, busy))
        return { pane: id, free: true };
  for (const w of windows) {
    const [first, ...rest] = inWindow(w);
    if (!first || rest.length + 1 >= PER_WINDOW) continue;
    // tmux refuses to split a pane that is too small: the next window may have room.
    const args = ["split-window", "-d", "-P", "-F", "#{pane_id}", "-t", first[0], "-c", cwd];
    const pane = tmux(args)?.trim();
    if (!pane) continue;
    tmux(["select-layout", "-t", w, "tiled"]);
    return { pane, free: false };
  }
  return { pane: openWindow(panes, windows, where, cwd), free: false };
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

/** When flume last typed a launch command for an agent: a launcher needs a moment to record itself. */
const launchedAt = new Map<string, number>();
const LAUNCH_MS = 60_000;

/**
 * Launch the agent (jbzp): in its own pane when that is there and not in use, whatever its label
 * says; else in a new window with `newWindow`; else where `place` says. All of it is synchronous and
 * the pane is labelled and saved before anything is typed, so two starts cannot choose the same pane.
 */
function launch(name: string, workspace: string, where: Where): string {
  const e = known(name);
  const { newWindow = false, auto = false } = where;
  const command = launchCommand(name);
  // Before a pane or a window is made for a line that will not be typed.
  checkMayType(workspace, name, e.pane || "-", command, auto);
  // Without ps every pane looks busy, and the agent may be running: another pane could run it twice.
  const ranBefore = e.pane !== "" || e.folder !== undefined;
  if (liveness(e) === "unknown" || (ranBefore && childrenOf(process.pid) === undefined))
    throw new SessionError(
      409,
      `flume cannot tell whether agent '${name}' is running (ps gave no answer), so it was not started`,
    );
  const panes = panesNow();
  const own = panes.get(e.pane);
  const cwd = e.folder && existsSync(e.folder) ? e.folder : workspace;
  let pane = e.pane;
  let free = false;
  if (!own || inUse(workspace, name, pane, own)) {
    if (newWindow) pane = openWindow(panes, windowsFor(workspace, name, panes, where), where, cwd);
    else ({ pane, free } = place(workspace, name, panes, where, cwd));
  }
  tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  if (pane !== e.pane) {
    writeEntry({ ...e, pane });
    if (own?.tag === name) tmux(["set-option", "-p", "-u", "-t", e.pane, "@flume_agent"]);
  }
  const at = free ? panes.get(pane)?.folder : undefined;
  const cd = free && (!at || real(at) !== real(cwd)) ? `cd ${shq(cwd)} && ` : "";
  typeLine(workspace, name, pane, cd + command, auto);
  launchedAt.set(key(workspace, name), Date.now());
  return pane;
}

/**
 * Why the agent could not be launched in any pane, and what to do (jbzp): what can be known before
 * anything is ended or opened. Its saved project must be in flume.yaml, and its instructions must be
 * built; any other error there does not stop `flume agent`.
 */
function launchProblem(root: string, name: string): string | undefined {
  const { project, role } = known(name);
  try {
    if (
      project &&
      existsSync(join(root, FLUME_YAML)) &&
      !readProjects(root).some((p) => p.name === project)
    )
      return `its project ${project} is not in flume.yaml. Add it there, or launch it once by hand with another --project`;
  } catch (e) {
    return `${(e as Error).message}. Correct that file`;
  }
  try {
    primeAnswer(root, project, role);
  } catch (e) {
    if (e instanceof NoRole)
      return `${e.message}. Restore the role, or launch it once by hand with another --role`;
    if (e instanceof BrokenLayers) return `${e.message}. Correct that file`;
  }
  return undefined;
}

/** Why nothing can be typed to the running agent, and what to do; undefined when it can. */
function paneProblem(e: Entry): string | undefined {
  if (!e.pane)
    return "it was launched outside tmux, so there is no pane to type into; exit it by hand (/exit in its terminal)";
  return panesNow().has(e.pane) ? undefined : `its pane ${e.pane} is gone; exit it by hand`;
}

/** The pane the running agent's launcher recorded; throws when the agent is not running or has none. */
function runningPane(name: string): string | undefined {
  const e = known(name);
  if (!isRunning(e)) return undefined;
  const why = paneProblem(e);
  if (why) throw new SessionError(409, `agent '${name}' is running but ${why}`);
  return e.pane;
}

/** Claude Code's state for the agent, from its entry as it is now: it may have been launched again. */
function statusNow(name: string, pane: string): ClaudeStatus {
  const e = readEntry(name);
  // Running in another pane now: its state says nothing about this one.
  if (!e?.launcher_start || e.pane !== pane) return "unknown";
  return claudeStatus(Number(e.launcher_pid), e.launcher_start);
}

/** What became of a line: typed; dropped for good; or refused, as it could not be typed now. */
type Outcome = { is: "typed" } | { is: "dropped" | "refused"; why: string };

const notTyping = (name: string, pane: string, why: string) =>
  new SessionError(409, `not typing for ${name} in pane ${pane}: ${why}`, why);
const NOT_TAKEN = "its input line did not take the text";
const NOT_SENT = "the text was not sent";

/** What to type to an agent. */
interface Message {
  text: string;
  /** As for `checkMayType`. */
  auto: boolean;
  /** The time to wait until. */
  limit: number;
  /** Asked before the first key, and again before Enter: a reason not to. */
  check?: () => string | undefined;
  /** Called right before Enter is pressed. */
  sending?: () => void;
}

/** Look until `seen` is true, for `ms` at most; whether it was. */
async function within(ms: number, seen: () => boolean): Promise<boolean> {
  for (const end = Date.now() + ms; Date.now() < end; await sleep(25)) if (seen()) return true;
  return seen();
}

/** Wait until the agent's turn is over, at most until `limit`; throw when the text may not be typed then. */
async function turnOver(
  ws: string,
  name: string,
  pane: string,
  { text, auto, limit, check }: Message,
): Promise<void> {
  let status = statusNow(name, pane);
  const pause = pauses(limit);
  while (status === "busy") {
    if (Date.now() > limit)
      throw new SessionError(
        409,
        `${name} stayed busy; ${text} not typed in pane ${pane}`,
        `it stayed busy; ${text} was not typed`,
      );
    await pause();
    status = statusNow(name, pane);
  }
  const why =
    status === "waiting"
      ? "it is waiting for an answer"
      : status === "unknown"
        ? "flume cannot tell whether it is working"
        : (typingRefusal(pane, "claude") ?? check?.());
  if (why) throw notTyping(name, pane, why);
  checkMayType(ws, name, pane, text, auto);
}

/**
 * Take flume's text out of the input line, while the agent's state is still `status` and the line
 * holds nothing else. Ctrl-C empties the line, but on an empty one a second Ctrl-C ends Claude Code:
 * look each time.
 */
async function takeOut(
  name: string,
  pane: string,
  text: string,
  status: ClaudeStatus,
): Promise<void> {
  const only = () => lineHolds(pane, text) === "only";
  for (let i = 0; i < 2 && statusNow(name, pane) === status && only(); i++) {
    tmux(["send-keys", "-t", pane, "C-c"]);
    await within(1000, () => !only());
  }
}

/**
 * After the paste, wait until Enter may be pressed: the agent is between turns and its line holds
 * exactly the text. A turn or a question for the human can begin just after the paste. The text then
 * stays in the line until that is over, as the keys that take it out could interrupt the turn or
 * answer the question. Returns the agent's state; throws when the text may not be sent, and leaves
 * it, as the human's words may be in the line with it. Only when `check` fails is it taken out.
 */
async function readyToSend(
  ws: string,
  name: string,
  pane: string,
  { text, auto, limit, check }: Message,
): Promise<ClaudeStatus> {
  const resting = (s: ClaudeStatus) => s === "idle" || s === "shell";
  const pause = pauses(limit);
  for (;;) {
    // While it works or asks, the line is left alone: it is looked at many times in a second.
    const before = statusNow(name, pane);
    const shown = resting(before) && (await within(1000, () => lineHolds(pane, text) === "only"));
    const status = statusNow(name, pane);
    if (status === "unknown")
      throw notTyping(name, pane, `flume cannot tell whether it is working; ${NOT_SENT}`);
    if (resting(status)) {
      if (!resting(before)) continue;
      checkMayType(ws, name, pane, text, auto);
      const why = check?.();
      if (why) {
        await takeOut(name, pane, text, status);
        throw notTyping(name, pane, why);
      }
      // The line is looked at last, so that little time is left for the human to type in.
      if (shown && lineHolds(pane, text) === "only") return status;
      throw notTyping(name, pane, NOT_TAKEN);
    }
    if (Date.now() > limit)
      throw notTyping(
        name,
        pane,
        `it ${status === "busy" ? "stayed busy" : "is waiting for an answer"}; ${NOT_SENT}`,
      );
    await pause();
  }
}

/**
 * Put `text` in agent `name`'s empty input line and press Enter (8psb). It is pasted, marked as
 * such, as Claude Code then takes it as text in vim's NORMAL mode too, where typed keys are
 * commands. Throws when the line does not show it, or still holds it after Enter.
 */
async function pasteLine(ws: string, name: string, pane: string, message: Message): Promise<void> {
  const { text } = message;
  // A buffer of flume's own: the human's stay as they are.
  const buffer = `flume-${pane}`;
  if (
    tmux(["set-buffer", "-b", buffer, "--", text]) === undefined ||
    tmux(["paste-buffer", "-p", "-d", "-b", buffer, "-t", pane]) === undefined
  ) {
    tmux(["delete-buffer", "-b", buffer]);
    throw cannotType(pane);
  }
  const before = await readyToSend(ws, name, pane, message);
  message.sending?.();
  tmux(["send-keys", "-t", pane, "Enter"]);
  const same = () => statusNow(name, pane) === before;
  if (await within(2000, () => !same() || inputRefusal(pane) === undefined)) return;
  if (lineHolds(pane, text) === "no") return;
  await takeOut(name, pane, text, before);
  throw notTyping(name, pane, NOT_TAKEN);
}

/** Wait until the agent's turn is over, at most until `limit`, then run the guards and send it `text`. */
async function typeAfterTurn(
  ws: string,
  name: string,
  pane: string,
  message: Message,
): Promise<Outcome> {
  try {
    await turnOver(ws, name, pane, message);
    if (inVisualMode(pane)) {
      // Enter does not send in VISUAL mode. Escape also interrupts a turn, but none is running.
      tmux(["send-keys", "-t", pane, "Escape"]);
      await within(1000, () => !inVisualMode(pane));
      await turnOver(ws, name, pane, message);
      if (inVisualMode(pane)) throw notTyping(name, pane, "its input line is in VISUAL mode");
    }
    await pasteLine(ws, name, pane, message);
    return { is: "typed" };
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    const why = e instanceof SessionError ? e.reason : (e as Error).message;
    return { is: e instanceof Dropped ? "dropped" : "refused", why };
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
 * ten minutes by default), then run the guards and send `text`. A refusal, a timeout, management
 * switched off or an agent that `checkMayType` leaves alone goes to the daemon's standard error and nothing is typed.
 * Messages for one agent go one at a time (jyje): Claude Code is busy only a moment after Enter,
 * so a second one could still see it idle and land in the turn that the first one started.
 */
function exitWhenIdle(
  ws: string,
  name: string,
  pane: string,
  { text = "/exit", auto = false, ...more }: Partial<Omit<Message, "limit">> = {},
): Promise<Outcome> {
  const limit = Date.now() + idleLimitMs();
  const outcome = (queues.get(name) ?? Promise.resolve()).then(() =>
    typeAfterTurn(ws, name, pane, { ...more, text, auto, limit }),
  );
  const done = outcome
    .then((o) => (o.is === "typed" ? typedTaken(name, pane) : undefined))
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
    return pane
      ? (await exitWhenIdle(ws, name, pane, { text, auto: true })).is !== "refused"
      : false;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return false;
  }
}

/** Launch a not-running agent with no cap check, and mark it not done. */
function begin(
  name: string,
  cwd: string,
  root: string,
  where: Where,
): { name: string; pane: string } {
  const e = known(name);
  const id = key(cwd, name);
  if (restarting.has(id))
    throw new SessionError(
      409,
      `agent '${name}' is being restarted; it starts again by itself. Nothing was done`,
    );
  if (isRunning(e))
    throw new SessionError(
      409,
      `agent '${name}' is already running${e.pane ? ` in pane ${e.pane}` : " (launched outside tmux)"}`,
    );
  // A second start right after the first would find the pane in use and go to another one. The shell
  // of a pane just made may still be starting: nothing runs in it yet, and it has no prompt either.
  const shell = e.pane ? tmuxPanes()?.get(e.pane)?.pid : undefined;
  if (
    Date.now() - (launchedAt.get(id) ?? 0) < LAUNCH_MS &&
    shell &&
    (childrenOf(shell) || typingRefusal(e.pane, "shell") !== undefined)
  )
    throw new SessionError(
      409,
      `agent '${name}' is just being started in pane ${e.pane}. Nothing was done`,
    );
  const why = launchProblem(root, name);
  if (why) throw new SessionError(409, `agent '${name}' was not started: ${why}.`, why);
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
  root: string,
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
  return begin(name, cwd, root, where);
}

/** The session of an agent, by its launcher. */
const sessionOf = (e: Entry | undefined) => `${e?.launcher_pid} ${e?.launcher_start}`;

/** The sessions that `flume agent stop` or `done` was asked to end, by agent: a restart that then fails is no failure. */
const endAsked = new Map<string, string>();

/** Type /exit for `flume agent stop` or `done`; whether it was typed. */
async function endSession(ws: string, name: string, pane: string): Promise<boolean> {
  const id = key(ws, name);
  const session = sessionOf(readEntry(name));
  endAsked.set(id, session);
  if ((await exitWhenIdle(ws, name, pane)).is === "typed") return true;
  // Refused, and the agent runs on: it was not ended after all.
  if (endAsked.get(id) === session && isRunning(readEntry(name))) endAsked.delete(id);
  return false;
}

/** Forget that an earlier restart failed. */
function clearFailure(name: string): void {
  const e = readEntry(name);
  if (!e?.restart_failed) return;
  const { restart_failed: _f, ...rest } = e;
  writeEntry(rest);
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
  clearFailure(name);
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
    if (!(await endSession(ws, name, pane))) return;
    if (!(await seenWithin(120, () => !isRunning(readEntry(name)))))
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
  clearFailure(name);
  void endSession(ws, name, pane);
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
 * A restart did not happen after the command was answered, or the automatic one was refused: say so
 * on standard error (unless `printed`) and on the agent's entry, for flume agent list (i-2d82). The
 * entry is left alone when the agent is another workspace's, or, for what the daemon does by itself,
 * not known to be this one's.
 */
export function restartFailed(
  ws: string,
  name: string,
  error: Error,
  { auto = false, printed = false }: { auto?: boolean; printed?: boolean } = {},
): void {
  if (!printed) process.stderr.write(`flume: restart of ${name} failed: ${error.message}\n`);
  const e = readEntry(name);
  if (!e || foreignRefusal(ws, e) || (auto && !isOwn(ws, e))) return;
  const reason = error instanceof SessionError ? error.reason : error.message;
  writeEntry({ ...e, restart_failed: reason.trim().replace(/\s*\n\s*/g, " ") });
}

/**
 * What a restart does after it has answered. With `ask`, wait for the agent's turn to end, ask it for
 * a handover note and wait up to the idle limit for the note to appear; no note means no restart. Then
 * wait for the turn to end, type /exit, wait (polled, up to a minute) until the launcher is surely
 * gone and the pane is back at its prompt, and launch. At last wait until the launcher runs.
 */
async function restart(
  ws: string,
  root: string,
  name: string,
  pane: string,
  { ask, newWindow, auto }: { ask: boolean; newWindow: boolean; auto: boolean },
): Promise<void> {
  const was = readEntry(name);
  /** Someone launched it again meanwhile: it runs, so there is nothing left to do or to report. */
  const relaunched = () => {
    const e = readEntry(name);
    const same = e?.launcher_pid === was?.launcher_pid && e?.launcher_start === was?.launcher_start;
    return !same && isRunning(e);
  };
  /** It is done, or was stopped on purpose: nobody waits for it to come back. */
  const ended = () => {
    const e = readEntry(name);
    return (
      e?.done === "true" ||
      (endAsked.get(key(ws, name)) === sessionOf(was) && liveness(e) !== "yes")
    );
  };
  const fail = (why: string, printed = false) => {
    if (!relaunched() && !ended())
      restartFailed(ws, name, new SessionError(500, why), { auto, printed });
  };
  if (ask) {
    const asked = await exitWhenIdle(ws, name, pane, { text: HANDOVER_REQUEST, auto });
    if (asked.is !== "typed") return fail(asked.why, true);
    const limit = Date.now() + idleLimitMs();
    const pause = pauses(limit);
    while (!hasUnreadNote(root, name)) {
      if (Date.now() > limit)
        return fail(
          `it wrote no handover note in time and ${liveness(readEntry(name)) === "no" ? "its session has ended" : "is still running"} (restart --no-handover skips the note)`,
        );
      await pause();
    }
  }
  const check = () => launchProblem(root, name);
  const id = key(ws, name);
  // Marked as Enter is pressed: the session may be gone before flume has seen that "/exit" was taken.
  let marked = false;
  const sending = () => {
    restarting.add(id);
    marked = true;
  };
  try {
    const exit = await exitWhenIdle(ws, name, pane, { auto, check, sending });
    if (exit.is !== "typed") return fail(exit.why, true);
    let live = liveness(readEntry(name));
    await seenWithin(120, () => {
      live = liveness(readEntry(name));
      return live === "no";
    });
    if (relaunched()) return;
    if (live !== "no")
      throw new SessionError(
        500,
        live === "yes"
          ? "the agent did not exit"
          : "flume cannot tell whether the agent has exited",
      );
    // It may have become done while we waited: do not launch it again.
    if (readEntry(name)?.done === "true") return;
    // The launcher is gone; the pane's shell may take a moment to be at its prompt.
    const shell = tmuxPanes()?.get(pane)?.pid;
    if (shell !== undefined)
      await seenWithin(40, () => !hasChildren(shell) && typingRefusal(pane, "shell") === undefined);
    if (relaunched()) return;
    pane = launch(name, ws, { newWindow, auto });
  } catch (e) {
    return fail(e instanceof SessionError ? e.reason : (e as Error).message);
  } finally {
    // Another restart of it may be the one that is under way.
    if (marked) restarting.delete(id);
  }
  if (await seenWithin(120, () => liveness(readEntry(name)) !== "no")) return;
  fail(`the launch command was typed in pane ${pane}, but the agent did not start`);
}

/**
 * Restart an agent: replies at once, and the rest follows in the background (`restart`). What is
 * known not to work is refused before anything is ended (i-543e). One not running is just started.
 */
export function restartAgent(
  name: string,
  cwd: string,
  root: string,
  opts: { newWindow?: boolean; noHandover?: boolean; auto?: boolean } = {},
): { name: string; pane: string; started: boolean; scheduled: boolean; asked: boolean } {
  const { newWindow = false, auto = false } = opts;
  const e = known(name);
  const nothing = { started: false, scheduled: false, asked: false };
  if (!isRunning(e)) {
    // A done agent is not expected to restart: the automatic restart leaves it alone (fl-g8xa).
    if (auto && e.done === "true") return { name, pane: "", ...nothing };
    return { ...begin(name, cwd, root, { newWindow, auto }), ...nothing, started: true };
  }
  const why = paneProblem(e) ?? launchProblem(root, name);
  if (why)
    throw new SessionError(
      409,
      `agent '${name}' was not restarted and is still running: ${why}.`,
      why,
    );
  const ask = !opts.noHandover && !hasUnreadNote(root, name);
  clearFailure(name);
  // Asked for after a stop: this is what the human wants now.
  if (!auto) endAsked.delete(key(cwd, name));
  void restart(cwd, root, name, e.pane, { ask, newWindow, auto });
  return { name, pane: e.pane, ...nothing, scheduled: true, asked: ask };
}
