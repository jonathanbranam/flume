// Agent session management (fl-kwv4): start, stop and restart agents in tmux panes by typing into
// them. Only when the workspace's .flume/config.yaml says `agents: managed`.
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  type Entry,
  isRunning,
  type Liveness,
  lastStart,
  listEntries,
  liveness,
  livenessOf,
  otherAgentIn,
  readEntry,
  writeEntry,
} from "../core/agents.ts";
import { type ClaudeStatus, claudeStatus } from "../core/claude-session.ts";
import { readHandover } from "../core/handover.ts";
import { BrokenLayers } from "../core/layers.ts";
import { FLUME_YAML } from "../core/layout.ts";
import { readNotifications } from "../core/notifications.ts";
import { readProjects } from "../core/projects.ts";
import { hasChildren, type Pane, parents, shq, tmux, tmuxPanes } from "../core/tmux.ts";
import { notifyOf } from "./notify.ts";
import { NoRole, primeAnswer } from "./prime.ts";
import { agentsManaged, foreignRefusal, isOwn, real, workspaceOf } from "./record.ts";
import { agentName, tasksInHand } from "./task-events.ts";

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
export const pollMs = () => Number(process.env.FLUME_SESSION_POLL_MS) || 500;

/**
 * A pause between two looks at an agent (dmqu): the first is `pollMs`, each next one half as long
 * again, at most 20 times the first, and none goes past `limit`.
 */
function pauses(limit: number, wait = sleep): () => Promise<unknown> {
  const first = pollMs();
  let next = first;
  return () => {
    const ms = Math.min(next, Math.max(limit - Date.now(), 1));
    next = Math.min(next * 1.5, 20 * first);
    return wait(ms);
  };
}

/** Look until `seen` is true, for `polls` first pauses of time at most; whether it was. */
async function seenWithin(polls: number, seen: () => boolean, wait = sleep): Promise<boolean> {
  const limit = Date.now() + polls * pollMs();
  for (const pause = pauses(limit, wait); !seen(); await pause())
    if (Date.now() >= limit) return false;
  return true;
}

/** How text is shown: dim, and inverted, as Claude Code shows the letter under its cursor. */
interface Style {
  dim: boolean;
  inverse: boolean;
}

/** The style after `params` of a styling sequence (ESC [ params m); `before` is how it was until then. */
function styleAfter(params: string, before: Style): Style {
  let { dim, inverse } = before;
  const codes = params.split(";");
  for (let i = 0; i < codes.length; i++) {
    const code = Number(codes[i]);
    // A colour's own numbers follow it (38;5;N or 38;2;R;G;B): a 2 or 7 among them is no style.
    if (code === 38 || code === 48 || code === 58) i += Number(codes[i + 1]) === 5 ? 2 : 4;
    else if (code === 2) dim = true;
    else if (code === 22) dim = false;
    else if (code === 7) inverse = true;
    else if (code === 27) inverse = false;
    else if (code === 0) dim = inverse = false;
  }
  return { dim, inverse };
}

/**
 * A line of a capture with styling (`capture-pane -e`). All three are equally long: in `bright` what
 * is dim is blank, and in `inverted` all but the inverted text that is not dim.
 */
interface StyledLine {
  all: string;
  bright: string;
  inverted: string;
}

function styledLines(capture: string): StyledLine[] {
  let all = "";
  let bright = "";
  let inverted = "";
  let style: Style = { dim: false, inverse: false };
  const [first = "", ...rest] = capture.split("\u001b");
  const add = (text: string) => {
    const blank = text.replace(/[^\n]/g, " ");
    all += text;
    bright += style.dim ? blank : text;
    inverted += style.inverse && !style.dim ? text : blank;
  };
  add(first);
  for (const part of rest) {
    const styling = /^\[([\d;:]*)m/.exec(part);
    if (styling) style = styleAfter(styling[1] as string, style);
    // Any other sequence is only taken out: a link (ESC ] ... ESC \), or one that ends with a letter.
    if (part.startsWith("]")) continue;
    add(part.replace(/^(\[[\d;:?]*[A-Za-z]|\\)/, ""));
  }
  const [brightLines, invertedLines] = [bright.split("\n"), inverted.split("\n")];
  return all.split("\n").map((line, i) => ({
    all: line,
    bright: brightLines[i] ?? "",
    inverted: invertedLines[i] ?? "",
  }));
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
 * Whether the input box `box` shows only a suggestion of Claude Code's with the cursor on its first
 * letter (qssc). That letter is inverted and not dim, so it looks typed; the rest is dim. Claude Code
 * shows no dim text behind a single typed letter that has the cursor on it, so the letter belongs to
 * a suggestion when it stands right after the prompt sign and its blank, nothing else in the box is
 * bright, and dim text follows it on its line. Anything else counts as typed.
 */
function onlySuggestion(box: StyledLine[]): boolean {
  const first = box[0];
  if (!first?.all.startsWith(PROMPT)) return false;
  const start = PROMPT.length + 1;
  const [letter = ""] = first.inverted.slice(start);
  const bright = box.map((l) => l.bright).join("");
  return (
    letter.trim() !== "" &&
    bright.replace(PROMPT, "").trim() === letter &&
    first.all.slice(start + letter.length).trim() !== ""
  );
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
  const typed = box.map((l, i) => (i === 0 ? l.bright.replace(PROMPT, "") : l.bright));
  return {
    typed: onlySuggestion(box) ? typed.map(() => "") : typed,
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

/** Whoever wanted it typed no longer does (ypqk): dropped without a word. */
class Unwanted extends Dropped {
  constructor() {
    super(409, "it is no longer wanted");
  }
}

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

/** What runs, asked once for all that choosing a place needs (e5mr). */
interface Look {
  /** Every agent's entry, with its liveness. */
  live: Map<Entry, Liveness>;
  /** The processes that have child processes; undefined when ps gave no answer. */
  parents: Set<number> | undefined;
}

/** The agent's entry in the look: the map's key, which an entry read anew is not. */
const entryIn = (look: Look, name: string): Entry | undefined =>
  [...look.live.keys()].find((e) => e.name === name);
/** The liveness of an entry of the look; one that is not in it cannot be told. */
const liveIn = (look: Look, e: Entry | undefined): Liveness => (e && look.live.get(e)) ?? "unknown";

/** What this process is doing with an agent (ypqk). */
interface Mark {
  /**
   * "start": its launch is typed, and it does not run yet. "restart": from the command until its
   * launch is typed. "stop": `flume agent stop`, until the session has ended. "end": `flume agent
   * done`, until it is marked done.
   */
  what: "start" | "restart" | "stop" | "end";
  /** "/exit" was typed for it. */
  exiting?: boolean;
  /** Who asked for it (4e5c); absent when flume does it by itself. */
  by?: string;
  /** The agent's `started_by` has asked for its end itself, so it need not hear of it (4e5c). */
  starterEnds?: boolean;
}

/**
 * The agents this process is starting, restarting or ending, by workspace and name. Each command has
 * a mark of its own; one that finds another in its place, or none, types and writes nothing more.
 */
const doing = new Map<string, Mark>();
const key = (ws: string, name: string) => `${real(ws)}\n${name}`;
const release = (id: string, mark: Mark) => {
  if (doing.get(id) === mark) doing.delete(id);
};
/** Whether this process is just starting or restarting the agent, so that it has a place and a pane. */
const comesUp = (ws: string, name: string) => {
  const what = doing.get(key(ws, name))?.what;
  return what === "start" || what === "restart";
};

/** Whether this process is doing anything with the agent, so that what it sees of it is not the end of it (4e5c). */
export const inHand = (ws: string, name: string): boolean => doing.has(key(ws, name));

/** For `seenWithin`: until a session has ended or a launched agent runs; and until its pane has a prompt. */
const RUN_POLLS = 120;
const PROMPT_POLLS = 40;
/** For `seenWithin`: until the launcher has followed a Claude Code that has ended. */
const LAUNCHER_POLLS = 10;
/**
 * The longest time `flume agent done` can take, for whoever waits for it: the turn that is under way and
 * the note (twice the idle limit in all), the turn before "/exit", and then the launcher's or the session's end and the
 * pane's prompt. No pause goes past the limit of its wait, so growing pauses add nothing. Some time is
 * added for ps, and some seconds in which flume looks whether what it pasted was taken.
 */
export const longestEndMs = () =>
  3 * idleLimitMs() + (RUN_POLLS + PROMPT_POLLS + LAUNCHER_POLLS) * (pollMs() + 50) + 15_000;

/**
 * Whether `pane` is in use for anyone but `name` at a shell (jbzp): another agent is there, or is
 * just then being started or restarted in it, something runs in it, or its last line is not an empty prompt.
 * The label does not count.
 */
function inUse(ws: string, name: string, id: string, pane: Pane, look: Look): boolean {
  return (
    // Without an answer of ps every pane is busy, so nothing is typed.
    (look.parents?.has(pane.pid) ?? true) ||
    typingRefusal(id, "shell") !== undefined ||
    otherAgentIn(name, id, look.live) !== undefined ||
    [...look.live.keys()].some((e) => e.name !== name && e.pane === id && comesUp(ws, e.name))
  );
}

/**
 * Whether the label `tag` of pane `id` keeps it for nobody: none, its agent is not at home there, or
 * it is a flexible one that does not run and that flume is doing nothing with (ypqk).
 */
function freeLabel(ws: string, tag: string, id: string, look: Look): boolean {
  const e = tag === "" ? undefined : entryIn(look, tag);
  if (e?.pane !== id) return true;
  return e.flexible === "true" && !doing.has(key(ws, tag)) && liveIn(look, e) === "no";
}

/**
 * The windows an agent may go to, in order: the epic's, if it has one; its own pane's window; the
 * asking pane's; those flume opened for agents with no epic; and every other window that holds
 * agents. Of the last two, none in which an agent of another workspace runs. In each group the
 * windows of the asker's tmux session come first.
 */
function windowsFor(ws: string, name: string, panes: Panes, where: Where, look: Look): string[] {
  const asker = where.askPane ? panes.get(where.askPane) : undefined;
  const own = panes.get(known(name).pane);
  const session = (asker ?? own)?.session;
  const all = new Map<string, Pane>();
  for (const p of panes.values()) if (p.window && !all.has(p.window)) all.set(p.window, p);
  const other = (p: Pane) => (p.session === session ? 0 : 1);
  const found = [...all.values()].sort((a, b) => other(a) - other(b));
  const ours = new Set<string>();
  const foreign = new Set<string>();
  for (const [e, live] of look.live) {
    const window = panes.get(e.pane)?.window;
    const its = window ? workspaceOf(e) : undefined;
    if (!window || !its) continue;
    if (its !== real(ws)) {
      if (live !== "no") foreign.add(window);
    } else if (live === "yes") ours.add(window);
  }
  const open = found.filter((p) => !foreign.has(p.window));
  const windows = [
    ...found.filter((p) => where.epic && p.epic === where.epic).map((p) => p.window),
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
  look: Look,
): { pane: string; free: boolean } {
  const windows = windowsFor(ws, name, panes, where, look);
  const inWindow = (w: string) => [...panes].filter(([, p]) => p.window === w);
  for (const w of windows)
    for (const [id, p] of inWindow(w))
      if (id !== where.askPane && freeLabel(ws, p.tag, id, look) && !inUse(ws, name, id, p, look))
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
  /** Who asked for the start: an agent's name or "human"; absent when nobody did (4e5c). */
  by?: string;
}

/** The entry of an agent that `by` starts now (4e5c): only another agent is told what becomes of it. */
function startedBy(e: Entry, by: string): Entry {
  const { started_by: _b, started_at: _a, ...rest } = e;
  return by === "human" || by === e.name
    ? rest
    : { ...rest, started_by: by, started_at: new Date().toISOString() };
}

/**
 * Launch the agent (jbzp): in its own pane when that is there and not in use, whatever its label
 * says; else in a new window with `newWindow`; else where `place` says. A flexible agent's own pane
 * has to be free by its label too, as any other agent may have been given it (ypqk). One look at
 * the processes serves all of it (e5mr). From the look on, all is synchronous and the pane is labelled
 * and saved before anything is typed, so two starts cannot choose the same pane.
 */
function launch(name: string, workspace: string, where: Where): string {
  const e = known(name);
  const { newWindow = false, auto = false } = where;
  const command = launchCommand(name);
  // Before a pane or a window is made for a line that will not be typed.
  checkMayType(workspace, name, e.pane || "-", command, auto);
  const panes = panesNow();
  // After the list of panes: a pane opened between the two would look free with something in it.
  const look: Look = { live: livenessOf(listEntries()), parents: parents() };
  // Without ps every pane looks busy, and the agent may be running: another pane could run it twice.
  const ranBefore = e.pane !== "" || e.folder !== undefined;
  if (liveIn(look, entryIn(look, name)) === "unknown" || (ranBefore && !look.parents))
    throw new SessionError(
      409,
      `flume cannot tell whether agent '${name}' is running (ps gave no answer), so it was not started`,
    );
  const own = panes.get(e.pane);
  const cwd = e.folder && existsSync(e.folder) ? e.folder : workspace;
  let pane = e.pane;
  let free = false;
  const kept =
    e.flexible === "true" && own?.tag !== name && !freeLabel(workspace, own?.tag ?? "", pane, look);
  if (!own || kept || inUse(workspace, name, pane, own, look)) {
    if (newWindow)
      pane = openWindow(panes, windowsFor(workspace, name, panes, where, look), where, cwd);
    else ({ pane, free } = place(workspace, name, panes, where, cwd, look));
  }
  tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  if (pane !== e.pane) {
    writeEntry({ ...e, pane });
    if (own?.tag === name) tmux(["set-option", "-p", "-u", "-t", e.pane, "@flume_agent"]);
  }
  const at = free ? panes.get(pane)?.folder : undefined;
  const cd = free && (!at || real(at) !== real(cwd)) ? `cd ${shq(cwd)} && ` : "";
  typeLine(workspace, name, pane, cd + command, auto);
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
  /** Whether it is still to be typed; when not, it is dropped without a word. */
  wanted?: () => boolean;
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
  { text, auto, limit, check, wanted }: Message,
): Promise<void> {
  let status = statusNow(name, pane);
  const pause = pauses(limit);
  while (status === "busy") {
    if (wanted?.() === false) throw new Unwanted();
    if (Date.now() > limit)
      throw new SessionError(
        409,
        `${name} stayed busy; ${text} not typed in pane ${pane}`,
        `it stayed busy; ${text} was not typed`,
      );
    await pause();
    status = statusNow(name, pane);
  }
  if (wanted?.() === false) throw new Unwanted();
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
 * it, as the human's words may be in the line with it. Only when `check` fails, or when it is no
 * longer wanted, is it taken out.
 */
async function readyToSend(
  ws: string,
  name: string,
  pane: string,
  { text, auto, limit, check, wanted }: Message,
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
      if (wanted?.() === false) {
        await takeOut(name, pane, text, status);
        throw new Unwanted();
      }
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
    if (!(e instanceof Unwanted)) process.stderr.write(`flume: ${(e as Error).message}\n`);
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
 * For tests, which are many in one process: give up what is being done with any agent, and wait until
 * nothing more is typed. Each wait ends at its next look, which the growing pauses put off.
 */
export async function dropAllWork(): Promise<void> {
  doing.clear();
  await Promise.all(queues.values());
}

/**
 * In the background: wait until the agent's turn is over (up to FLUME_SESSION_IDLE_TIMEOUT_MS,
 * ten minutes by default), then run the guards and send "/exit". A refusal, a timeout, management
 * switched off or an agent that `checkMayType` leaves alone goes to the daemon's standard error and nothing is typed.
 * Messages for one agent go one at a time (jyje): Claude Code is busy only a moment after Enter,
 * so a second one could still see it idle and land in the turn that the first one started.
 */
function exitWhenIdle(
  ws: string,
  name: string,
  pane: string,
  { auto = false, ...more }: Partial<Omit<Message, "limit" | "text">> = {},
): Promise<Outcome> {
  const limit = Date.now() + idleLimitMs();
  const outcome = (queues.get(name) ?? Promise.resolve()).then(() =>
    typeAfterTurn(ws, name, pane, { ...more, text: "/exit", auto, limit }),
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

/** Wait until the agent, whose launch was typed, runs; a minute at most. */
const cameUp = (id: string, name: string, mark: Mark, wait = sleep) =>
  seenWithin(RUN_POLLS, () => doing.get(id) !== mark || liveness(readEntry(name)) !== "no", wait);

/** This wait does not keep a daemon that stops alive. */
const lightSleep = (ms: number) => new Promise((r) => setTimeout(r, ms).unref());

/**
 * Refuse to launch the agent past the workspace's limit (fl-g8xa, ypqk): only agents that run hold a
 * place, and one that is just being started or restarted has its own already.
 */
function checkLimit(ws: string, name: string, max: number): void {
  if (comesUp(ws, name)) return;
  const entries = listEntries();
  const live = livenessOf(entries);
  const others = entries.filter(
    (e) => e.name !== name && (comesUp(ws, e.name) || (isOwn(ws, e) && live.get(e) !== "no")),
  );
  if (others.length < max) return;
  const who = others.map((e) => `${e.name}${e.flexible === "true" ? " (flexible)" : ""}`);
  throw new SessionError(
    409,
    `this workspace's limit of ${max} running agents (agents_max in .flume/config.yaml) is reached: ${who.join(", ")} ${who.length === 1 ? "runs" : "run"}. Nothing was started. Free a place by ending a flexible agent that has finished or only waits: flume agent done --name NAME, with --handover when its work may come back to it. An agent not marked flexible keeps its place: do not end it to make room`,
  );
}

const beingEnded = (name: string) =>
  new SessionError(
    409,
    `agent '${name}' is being ended. Nothing was done; start it again once it has ended`,
  );
const beingRestarted = (name: string) =>
  new SessionError(
    409,
    `agent '${name}' is being restarted; it starts again by itself. Nothing was done`,
  );

/**
 * The pane in which the launch of an agent that does not run is still under way: it was typed, and the
 * shell runs something or has no prompt. The shell of a pane just made may still be starting: nothing
 * runs in it yet, and it has no prompt either. Undefined once the launch has failed.
 */
function startingIn(ws: string, name: string): string | undefined {
  const pane = readEntry(name)?.pane;
  if (!pane || doing.get(key(ws, name))?.what !== "start") return undefined;
  const shell = tmuxPanes()?.get(pane)?.pid;
  return shell && (hasChildren(shell) || typingRefusal(pane, "shell") !== undefined)
    ? pane
    : undefined;
}

const beingStarted = (name: string, pane: string, what = "Nothing was done") =>
  new SessionError(409, `agent '${name}' is just being started in pane ${pane}. ${what}`);

/** Launch a not-running agent, and mark it not done. With `max`, refuse past that many agents. */
function begin(
  name: string,
  cwd: string,
  root: string,
  where: Where & { max?: number },
): { name: string; pane: string } {
  const e = known(name);
  const id = key(cwd, name);
  const before = doing.get(id);
  if (before?.what === "restart" && before.exiting) throw beingRestarted(name);
  // Before the next: an agent that still runs, but not for long, is no reason to leave it at that.
  if (before?.what === "end") throw beingEnded(name);
  if (isRunning(e))
    throw new SessionError(
      409,
      `agent '${name}' is already running${e.pane ? ` in pane ${e.pane}` : " (launched outside tmux)"}`,
    );
  // A second start right after the first would find the pane in use and go to another one.
  const starting = startingIn(cwd, name);
  if (starting) throw beingStarted(name, starting);
  // From here to the mark nothing waits, so two starts cannot both take the last place.
  if (where.max !== undefined) checkLimit(cwd, name, where.max);
  const why = launchProblem(root, name);
  if (why) throw new SessionError(409, `agent '${name}' was not started: ${why}.`, why);
  // Before the launch is typed: the launcher's last_launch is then later.
  if (where.by !== undefined) writeEntry(startedBy(e, where.by));
  let pane: string;
  try {
    pane = launch(name, cwd, where);
  } catch (err) {
    const { started_by: _b, started_at: _a, ...rest } = readEntry(name) ?? e;
    const { started_by, started_at } = e;
    writeEntry({ ...rest, ...(started_by && { started_by }), ...(started_at && { started_at }) });
    throw err;
  }
  const mark: Mark = { what: "start", by: where.by };
  doing.set(id, mark);
  void cameUp(id, name, mark, lightSleep).finally(() => release(id, mark));
  const now = readEntry(name);
  if (now?.done) {
    const { done: _d, ...rest } = now;
    writeEntry(rest);
  }
  return { name, pane };
}

/** Start an agent, unless as many others as `max` hold a place already. */
export function startAgent(
  name: string,
  cwd: string,
  root: string,
  where: Where & { max?: number } = {},
): { name: string; pane: string } {
  return begin(name, cwd, root, { ...where, max: where.max ?? 12 });
}

/** The session of an agent, by its launcher. */
const sessionOf = (e: Entry | undefined) => `${e?.launcher_pid} ${e?.launcher_start}`;

/** Whether the agent runs in another session than `was`: somebody launched it again. */
function relaunched(name: string, was: Entry): boolean {
  const e = readEntry(name);
  return sessionOf(e) !== sessionOf(was) && isRunning(e);
}

/** Forget that an earlier restart or end failed. */
function clearFailure(name: string): void {
  const e = readEntry(name);
  if (!e?.restart_failed && !e?.end_failed) return;
  const { restart_failed: _r, end_failed: _e, ...rest } = e;
  writeEntry(rest);
}

/**
 * A restart or an end did not happen after the command was answered, or the automatic restart was
 * refused: say so on standard error (unless `printed`) and on the agent's entry, for flume agent
 * list (i-2d82). Of a restart, whoever asked for it (`by`) and whoever started the agent are notified
 * (4e5c). The entry is left alone when the agent is another workspace's, or, for what the
 * daemon does by itself, not known to be this one's.
 */
export function saveFailure(
  ws: string,
  root: string,
  name: string,
  what: "restart" | "end",
  error: Error,
  { auto = false, printed = false, by }: { auto?: boolean; printed?: boolean; by?: string } = {},
): void {
  const said = what === "restart" ? `restart of ${name} failed` : `${name} was not ended`;
  if (!printed) process.stderr.write(`flume: ${said}: ${error.message}\n`);
  const e = readEntry(name);
  if (!e || foreignRefusal(ws, e) || (auto && !isOwn(ws, e))) return;
  const reason = (error instanceof SessionError ? error.reason : error.message)
    .trim()
    .replace(/\s*\n\s*/g, " ");
  const { restart_failed: _r, end_failed: _e, ...rest } = e;
  const saved = { ...rest, [`${what}_failed`]: reason };
  writeEntry(saved);
  if (what === "restart") tellNotRestarted(ws, root, saved, reason, by);
}

/** Notify those who wait for the agent that its restart has failed. */
function tellNotRestarted(
  ws: string,
  root: string,
  e: Entry,
  reason: string,
  by: string | undefined,
): void {
  const over = liveness(e) === "no";
  // They hear of it here, so the look at ended agents (watch.ts) does not tell of this end again.
  if (over) writeEntry({ ...e, end_seen: lastStart(e).at });
  const task = tasksInHand(root, e.name)[0];
  const text = `${agentName(e.name, task)} was not restarted${over ? " and does not run" : ""}: ${reason}. See: flume agent list`;
  // The agent itself, when it asked and its session has ended, would read this when it is back.
  for (const to of new Set([e.started_by, by]))
    if (to && !(to === e.name && over))
      notifyOf(ws)?.notify(to, { kind: "not-started", task: task?.id, by: "flume", text });
}

/** Whether the agent has a fresh note: nobody has read it, and it was written after the last launch. */
export function hasFreshNote(root: string, name: string): boolean {
  try {
    const note = readHandover(root, name);
    if (note?.read !== "") return false;
    // False too when one of them is not a time: then any unread note will do.
    return !(Date.parse(note.written) < Date.parse(readEntry(name)?.last_launch ?? ""));
  } catch {
    return false;
  }
}

/** A session that flume restarts or ends in the background. */
interface Job {
  ws: string;
  root: string;
  name: string;
  pane: string;
  mark: Mark;
  auto: boolean;
  /** Whether the job still has its mark, and nobody has launched the agent again. */
  mine: () => boolean;
}

/** Thrown when a job cannot go on; `printed`: the reason was written on standard error already. */
class JobFailed extends SessionError {
  readonly printed: boolean;
  constructor(why: string, printed = false) {
    super(500, why);
    this.printed = printed;
  }
}

function newJob(ws: string, root: string, e: Entry, mark: Mark, auto: boolean): Job {
  const id = key(ws, e.name);
  doing.set(id, mark);
  const mine = () => doing.get(id) === mark && !relaunched(e.name, e);
  return { ws, root, name: e.name, pane: e.pane, mark, auto, mine };
}

/** Take back a request for a handover note that the agent has not read, as it no longer holds. */
const dropRequest = (ws: string, name: string) => notifyOf(ws)?.drop(name, "handover");

/** Whether the agent has read notification `id`, for the reason why no note came. */
function whenRead(ws: string, name: string, id: number): string {
  const read = readNotifications(ws, name).find((n) => n.id === id)?.read;
  return read
    ? `it read the request at ${new Date(read).toTimeString().slice(0, 5)}`
    : "it has not read the request";
}

/**
 * Notify the agent that a handover note is wanted, and wait until a fresh one is there: as long as its
 * turn may take, and then as long again for the note. Throws when none comes; comes back early when the
 * job is no longer `mine`.
 */
async function askForNote(job: Job, then: string, skip: string): Promise<void> {
  const { ws, root, name, mine } = job;
  const text = `Write your handover note now with \`flume agent handover write\`, then end your turn. ${then}`;
  // By flume, also when the agent asked for its own restart: nobody is told of what they did themselves.
  const id = notifyOf(ws)?.notify(name, { kind: "handover", by: "flume", text });
  if (id === undefined)
    throw new JobFailed(
      `flume cannot notify it, so it was not asked for a handover note (${skip})`,
    );
  const limit = Date.now() + 2 * idleLimitMs();
  const pause = pauses(limit);
  while (!hasFreshNote(root, name)) {
    const ended = liveness(readEntry(name)) === "no";
    if (ended || Date.now() > limit) {
      const why = ended
        ? "it wrote no handover note and its session has ended"
        : `it wrote no handover note in time and is still running; ${whenRead(ws, name, id)} (${skip})`;
      if (mine()) dropRequest(ws, name);
      throw new JobFailed(why);
    }
    await pause();
    if (!mine()) return;
  }
}

/** Type "/exit" once the agent's turn is over, unless that was done already. Throws when it cannot be typed. */
async function typeExit(job: Job, check?: () => string | undefined): Promise<void> {
  const { ws, name, pane, auto, mark, mine } = job;
  if (mark.exiting) return;
  // Marked as Enter is pressed: the session may be gone before flume has seen that "/exit" was taken.
  const sending = () => {
    mark.exiting = true;
  };
  const exit = await exitWhenIdle(ws, name, pane, { auto, check, wanted: mine, sending });
  if (exit.is === "typed") return;
  mark.exiting = false;
  if (mine()) throw new JobFailed(exit.why, true);
}

/** After "/exit": wait until the launcher is surely gone, a minute at most. Throws when it does not end. */
async function sessionOver({ name, mine }: Job): Promise<void> {
  let live = liveness(readEntry(name));
  await seenWithin(RUN_POLLS, () => {
    live = liveness(readEntry(name));
    return live === "no" || !mine();
  });
  if (!mine()) return;
  if (live !== "no")
    throw new JobFailed(
      live === "yes" ? "the agent did not exit" : "flume cannot tell whether the agent has exited",
    );
}

/** Once the session is over: wait until its pane is back at its prompt, which may take its shell a moment. */
async function promptBack({ pane, mine }: Job): Promise<void> {
  const shell = tmuxPanes()?.get(pane)?.pid;
  if (shell === undefined) return;
  const atPrompt = () => !hasChildren(shell) && typingRefusal(pane, "shell") === undefined;
  await seenWithin(PROMPT_POLLS, () => atPrompt() || !mine());
}

/**
 * Free the pane of an agent that does not run, which stays open at its shell, and mark the agent done.
 * False, with nothing marked, when it was launched again since its entry was `was`.
 */
function markDone(name: string, was: Entry): boolean {
  /** The entry as it is now, unless a launch has written to it. */
  const now = () => {
    const e = readEntry(name);
    const launched =
      e?.last_launch !== was.last_launch || (e.launcher_pid && sessionOf(e) !== sessionOf(was));
    return launched ? undefined : e;
  };
  const pane = now()?.pane;
  if (pane && tmuxPanes()?.get(pane)?.tag === name) {
    tmux(["set-option", "-p", "-u", "-t", pane, "@flume_agent"]);
    // With no label left, this alone says that the window holds agents (ypqk).
    tmux(["set-option", "-w", "-t", pane, "@flume_agents", "1"]);
  }
  // Read again right before it is written: a launcher may have recorded itself during the tmux calls.
  const e = now();
  if (e) writeEntry({ ...e, done: "true" });
  else if (pane && readEntry(name)?.pane === pane)
    tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  return e !== undefined;
}

/**
 * Typing was refused: whether that is because the session is over, or just ending. Claude Code may have
 * ended while its launcher has not yet, which is given a moment. True too when the job is not `mine` any more.
 */
async function justEnding({ name, pane, mine }: Job): Promise<boolean> {
  const gone = () => liveness(readEntry(name)) === "no";
  if (statusNow(name, pane) !== "unknown") return gone();
  return seenWithin(LAUNCHER_POLLS, () => gone() || !mine());
}

/** The agent's session is over as its `started_by` wanted, which therefore need not hear of it (4e5c). */
function settleEnd(name: string): void {
  const e = readEntry(name);
  if (e?.started_by) writeEntry({ ...e, end_seen: lastStart(e).at });
}

/** Whether the agent's `started_by` has asked for its end, by this command or by the one it takes over from. */
const starterEnds = (e: Entry, by: string | undefined, before?: Mark) =>
  (by !== undefined && by === e.started_by) || before?.starterEnds === true;

/**
 * What `flume agent done` and `flume agent stop` do after they have answered. A session that ends by
 * itself is ended too. For a stop it is then over: only done waits for the prompt and marks the agent.
 */
async function end(job: Job, was: Entry, ask: boolean): Promise<void> {
  const { ws, name, mark, mine } = job;
  try {
    try {
      if (ask)
        await askForNote(
          job,
          "Your session will be ended, and you go on from your note when you are started again.",
          "done without --handover skips the note",
        );
      if (mine() && liveness(readEntry(name)) !== "no") await typeExit(job);
    } catch (e) {
      if (!(await justEnding(job))) throw e;
    }
    if (mine()) await sessionOver(job);
    if (mine() && mark.starterEnds) settleEnd(name);
    if (mark.what === "stop") return;
    if (mine()) await promptBack(job);
    if (mine()) markDone(name, was);
  } catch (e) {
    if (mine())
      saveFailure(ws, job.root, name, "end", e as Error, {
        printed: e instanceof JobFailed && e.printed,
      });
  } finally {
    release(key(ws, name), mark);
  }
}

/** As `runningPane`, for an agent that is to be ended; throws too when flume cannot tell whether it runs. */
function paneToEnd(e: Entry): string | undefined {
  if (liveness(e) === "unknown")
    throw new SessionError(
      409,
      `flume cannot tell whether agent '${e.name}' is running (ps gave no answer), so it was not ended`,
    );
  return runningPane(e.name);
}

/** Whether "/exit" was typed already for the session that a new command is to end. */
const toldToExit = (before: Mark | undefined) =>
  before?.exiting === true && before.what !== "start";

/**
 * `flume agent done` (fl-g8xa): end the agent's session, with `handover` only once it has written a
 * fresh note, then free its pane and mark it done. An agent that is not running is marked at once.
 * Replies at once; the rest follows the end of the agent's turn. It takes the place of whatever
 * flume was doing to restart or end the agent.
 */
export function doneAgent(
  name: string,
  ws: string,
  root: string,
  { handover = false, by }: { handover?: boolean; by?: string } = {},
): { name: string; pane: string; scheduled: boolean; asked: boolean } {
  const e = known(name);
  const pane = paneToEnd(e);
  const id = key(ws, name);
  const before = doing.get(id);
  if (!handover) dropRequest(ws, name);
  if (!pane) {
    // A launch that was typed already is not taken back: the agent runs in a moment.
    const starting = startingIn(ws, name);
    if (starting) throw beingStarted(name, starting, "Nothing was done; try again once it runs");
    doing.delete(id);
    clearFailure(name);
    if (!markDone(name, e))
      throw new SessionError(409, `agent '${name}' was just launched again, so it was not ended`);
    if (starterEnds(e, by, before)) settleEnd(name);
    return { name, pane: e.pane, scheduled: false, asked: false };
  }
  clearFailure(name);
  const exiting = toldToExit(before);
  const ask = handover && !exiting && !hasFreshNote(root, name);
  const mark: Mark = { what: "end", exiting, by, starterEnds: starterEnds(e, by, before) };
  void end(newJob(ws, root, e, mark, false), e, ask);
  return { name, pane, scheduled: true, asked: ask };
}

/**
 * `flume agent stop`: end the agent's session once its current turn is over (k8yw). Replies at once.
 * It takes the place of whatever flume was doing to restart or end the agent; a done that is not over
 * then still marks it done, but waits for no note. Of a restart whose old session has ended already
 * only the launch is left, and that is given up: `scheduled` is false only then.
 */
export function stopAgent(
  name: string,
  ws: string,
  root: string,
  { by }: { by?: string } = {},
): { name: string; pane: string; scheduled: boolean } {
  const e = known(name);
  const pane = paneToEnd(e);
  const id = key(ws, name);
  const before = doing.get(id);
  dropRequest(ws, name);
  if (!pane) {
    if (before?.what === "restart") {
      doing.delete(id);
      clearFailure(name);
      if (starterEnds(e, by)) settleEnd(name);
      return { name, pane: e.pane, scheduled: false };
    }
    const starting = startingIn(ws, name);
    if (starting) throw beingStarted(name, starting, "Nothing was stopped; try again once it runs");
    throw new SessionError(409, `agent '${name}' is not running`);
  }
  clearFailure(name);
  const what = before?.what === "end" ? "end" : "stop";
  const mark: Mark = {
    what,
    exiting: toldToExit(before),
    by,
    starterEnds: starterEnds(e, by, before),
  };
  void end(newJob(ws, root, e, mark, false), e, false);
  return { name, pane, scheduled: true };
}

/**
 * What a restart does after it has answered: with `ask`, get a handover note first; end the session,
 * and launch the agent once its pane is back at its prompt. At last wait until the launcher runs.
 */
async function restart(job: Job, ask: boolean, newWindow: boolean): Promise<void> {
  const { ws, root, name, mark, auto, mine } = job;
  const id = key(ws, name);
  try {
    if (ask)
      await askForNote(job, "You will be restarted.", "restart --no-handover skips the note");
    try {
      if (mine()) await typeExit(job, () => launchProblem(root, name));
    } catch (e) {
      // Asked for while a stop was ending the session: it comes back all the same (k8yw).
      if (!(await justEnding(job))) throw e;
    }
    if (mine()) await sessionOver(job);
    if (mine()) await promptBack(job);
    // It may have become done while we waited: do not launch it again.
    if (!mine() || readEntry(name)?.done === "true") return;
    const pane = launch(name, ws, { newWindow, auto });
    mark.what = "start";
    if (!(await cameUp(id, name, mark)))
      throw new JobFailed(
        `the launch command was typed in pane ${pane}, but the agent did not start`,
      );
  } catch (e) {
    const printed = e instanceof JobFailed && e.printed;
    if (mine()) saveFailure(ws, root, name, "restart", e as Error, { auto, printed, by: mark.by });
  } finally {
    release(id, mark);
  }
}

/**
 * Restart an agent: replies at once, and the rest follows in the background (`restart`). What is
 * known not to work is refused before anything is ended (i-543e). One not running is just started,
 * within the limit `max`.
 */
export function restartAgent(
  name: string,
  cwd: string,
  root: string,
  opts: {
    newWindow?: boolean;
    noHandover?: boolean;
    auto?: boolean;
    max?: number;
    by?: string;
  } = {},
): { name: string; pane: string; started: boolean; scheduled: boolean; asked: boolean } {
  const { newWindow = false, auto = false, by } = opts;
  const e = known(name);
  const nothing = { started: false, scheduled: false, asked: false };
  const before = doing.get(key(cwd, name));
  // The automatic restart leaves alone what a command is doing with the agent (ypqk).
  if (auto && before) return { name, pane: "", ...nothing };
  if (!isRunning(e)) {
    // A done agent is not expected to restart: the automatic restart leaves it alone (fl-g8xa).
    if (auto && e.done === "true") return { name, pane: "", ...nothing };
    // It takes a new place, like a start; one of which flume cannot tell may have its place already.
    const max = auto || liveness(e) === "unknown" ? undefined : (opts.max ?? 12);
    return { ...begin(name, cwd, root, { newWindow, auto, max, by }), ...nothing, started: true };
  }
  if (before?.what === "end") throw beingEnded(name);
  if (before?.what === "restart" && before.exiting) throw beingRestarted(name);
  const why = paneProblem(e) ?? launchProblem(root, name);
  if (why)
    throw new SessionError(
      409,
      `agent '${name}' was not restarted and is still running: ${why}.`,
      why,
    );
  const ask = !opts.noHandover && !hasFreshNote(root, name);
  clearFailure(name);
  if (opts.noHandover) dropRequest(cwd, name);
  void restart(newJob(cwd, root, e, { what: "restart", by }, auto), ask, newWindow);
  return { name, pane: e.pane, ...nothing, scheduled: true, asked: ask };
}
