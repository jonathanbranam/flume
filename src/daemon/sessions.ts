// Agent session management (fl-kwv4): start, stop and restart agents in tmux panes. An agent is started
// by typing its launch into a shell, and ended by telling its Claude Code process to end (x8xw): nothing
// is typed to a running agent. Only when the workspace's .flume/config.yaml says `agents: managed`.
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
import {
  type ClaudeStatus,
  claudeProcess,
  claudeStateOf,
  claudeStatus,
} from "../core/claude-session.ts";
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

/** Claude Code's prompt sign, and the one it has in shell mode. */
const PROMPT = "\u276f";
const SHELL_SIGN = "!";

/** Claude Code's input box, as the pane shows it. */
interface InputBox {
  /** What was typed or pasted, line by line, without the sign, hints and suggestions. */
  typed: string[];
  /** Its first line is seen: it has the prompt sign, or that of shell mode. */
  sign: boolean;
  /** One of the box's rules says that lines are hidden: above the first, or below the last. */
  hidden: boolean;
  /** The pane is small: the box's lower rule is off the screen. */
  cut: boolean;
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
 * the words are the same. In a small pane one of the rules is off the screen. Without the upper one
 * the box starts on the screen's first line, with its sign or, when that is hidden too, a later line.
 */
function inputBox(pane: string): InputBox | undefined {
  const lines = styledLines(tmux(["capture-pane", "-e", "-p", "-t", pane]) ?? "");
  // A rule starts in the first column; typed text never does, so typed dashes are no rule.
  const rules = lines.flatMap((l, i) => (l.all.startsWith("\u2500\u2500") ? [i] : []));
  const hides = (rule: number) => /\u2191 \d+ more/.test(lines[rule]?.all ?? "");
  const hidesBelow = (rule: number) => /\u2193 \d+ more/.test(lines[rule]?.all ?? "");
  const signOf = (l?: StyledLine) => [PROMPT, SHELL_SIGN].find((sign) => l?.all.startsWith(sign));
  const last = rules.at(-1);
  if (last === undefined) return undefined;
  // Claude Code's hints always stand below the lower rule.
  const lowest = rules.length === 1 && lines.slice(last + 1).every((l) => l.all.trim() === "");
  const cut = !hidesBelow(last) && (hides(last) || signOf(lines[last + 1]) !== undefined || lowest);
  const lower = cut ? lines.length : last;
  const upper = cut ? last : (rules.at(-2) ?? -1);
  const box = lines.slice(upper + 1, lower);
  const sign = signOf(box[0]);
  // Below its upper rule a box starts with its sign, unless that is hidden. Above a single rule each
  // line but that with the sign is indented. Anything else is no box.
  const indented = box.slice(sign ? 1 : 0).every((l) => !/^\S/.test(l.all));
  if (upper < 0 ? !indented : !(sign || hides(upper))) return undefined;
  // In shell mode all that stands there counts, dim or not.
  const shown = (l: StyledLine) => (sign === SHELL_SIGN ? l.all : l.bright);
  const typed = box.map((l, i) => (i === 0 && sign ? shown(l).replace(sign, "") : shown(l)));
  return {
    typed: onlySuggestion(box) ? typed.map(() => "") : typed,
    sign: sign !== undefined,
    hidden: hides(upper) || hidesBelow(lower),
    cut,
  };
}

/**
 * What the human has in claude's input line (jyje, x8xw): nothing; words; or "unseen", when flume
 * sees no words but not the whole line either. Lines that a rule says are hidden, above or below,
 * are words, as an empty line hides none. A sign of a box in shell mode is no word.
 */
export function inputLine(pane: string): "empty" | "words" | "unseen" {
  const box = inputBox(pane);
  if (!box) return "unseen";
  if (box.hidden || box.typed.some((t) => t.trim() !== "")) return "words";
  return box.sign && !box.cut ? "empty" : "unseen";
}

/**
 * Why it is not safe to type into the shell of `pane`, or undefined when it is. Typing must never
 * clobber a line the human is typing: the last line must end with a prompt and nothing after it.
 */
export function typingRefusal(pane: string): string | undefined {
  const lines = (tmux(["capture-pane", "-p", "-t", pane]) ?? "").split("\n");
  const last = lines.findLast((l) => l.trim() !== "") ?? "";
  return /[$#%>\u276f]\s*$/.test(last) ? undefined : "its shell line is not an empty prompt";
}

/**
 * Throw when flume may not do `what` to agent `name`: "the end of ..." or "the launch command ...".
 * Asked right before it does it, as management may have been switched off meanwhile (fl-rnbb), or the
 * agent launched in another workspace (jvx5). `auto`: the daemon does it by itself, not for a
 * command, so an agent whose workspace is not known is left alone too.
 */
function checkMayAct(ws: string, name: string, what: string, auto: boolean): void {
  const entry = readEntry(name);
  const foreign =
    foreignRefusal(ws, entry) ??
    (auto && !(entry && isOwn(ws, entry))
      ? `agent '${name}' is no longer known to belong to this workspace (${real(ws)}).`
      : undefined);
  if (foreign) throw new SessionError(409, `${foreign} Dropped: ${what}`);
  if (!agentsManaged(ws))
    throw new SessionError(
      409,
      `agent management is off (no "agents: managed" in .flume/config.yaml). Dropped: ${what}`,
    );
}

const launchIn = (pane: string, command: string) =>
  `the launch command for pane ${pane || "-"}: ${command}`;

/** Type one line into agent `name`'s pane, which is at its shell, and press Enter. */
function typeLine(ws: string, name: string, pane: string, text: string, auto: boolean): void {
  checkMayAct(ws, name, launchIn(pane, text), auto);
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
  /** The session that was told to end (`sessionOf`), once one was. */
  told?: string;
  /** The automatic restart at a high context: nobody asked for it. */
  auto?: boolean;
  /** Who asked for it (4e5c); absent when flume does it by itself. */
  by?: string;
  /** The agent's `started_by` has asked for its end itself, so it need not hear of it (4e5c). */
  starterEnds?: boolean;
}

/**
 * The agents this process is starting, restarting or ending, by workspace and name. Each command has
 * a mark of its own; one that finds another in its place, or none, does and writes nothing more.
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
 * the note (twice the idle limit in all), the turn before the end, and then the launcher's or the session's
 * end and the pane's prompt. No pause goes past the limit of its wait, so growing pauses add nothing.
 * Some time is added for ps. A wait for an input line that cannot be seen has no limit: see `hold`.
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
    typingRefusal(id) !== undefined ||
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
  checkMayAct(workspace, name, launchIn(e.pane, command), auto);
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

/** Why flume cannot end the running agent, as it sees no input line of it, and what to do; undefined when it can. */
function paneProblem(e: Entry): string | undefined {
  if (!e.pane)
    return "it was launched outside tmux, so flume cannot see its input line; exit it by hand (/exit in its terminal)";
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

/** What is under way in the background for any agent. */
const jobs = new Set<Promise<void>>();
function inBackground(job: Promise<void>): void {
  jobs.add(job);
  void job.finally(() => jobs.delete(job));
}

/**
 * For tests, which are many in one process: give up what is being done with any agent, and wait until
 * nothing more is done. Each wait ends at its next look, which the growing pauses put off.
 */
export async function dropAllWork(): Promise<void> {
  doing.clear();
  await Promise.all(jobs);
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
  return shell && (hasChildren(shell) || typingRefusal(pane) !== undefined) ? pane : undefined;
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
  if (before?.what === "restart" && before.told) throw beingRestarted(name);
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

/**
 * What this process is doing with the session of the agent that runs now. An agent can have ended and
 * been launched again by hand before flume has looked (vdca): what was told to an earlier session is
 * not told to this one.
 */
function doingWith(ws: string, e: Entry): Mark | undefined {
  const mark = doing.get(key(ws, e.name));
  return mark?.told && mark.told !== sessionOf(e) && isRunning(e) ? undefined : mark;
}

/** Forget that an earlier restart or end failed, or is held. */
function clearFailure(name: string): void {
  const e = readEntry(name);
  if (!e?.restart_failed && !e?.end_failed && !e?.end_held) return;
  const { restart_failed: _r, end_failed: _e, end_held: _h, ...rest } = e;
  writeEntry(rest);
}

/**
 * Whether flume may write on the entry what became of its work: not when the agent is another
 * workspace's, or, for what the daemon does by itself, not known to be this one's.
 */
const mayWrite = (ws: string, e: Entry, auto: boolean) =>
  !foreignRefusal(ws, e) && (!auto || isOwn(ws, e));

/**
 * A restart or an end did not happen after the command was answered, or the automatic restart was
 * refused: say so on standard error and on the agent's entry, for flume agent list (i-2d82). Of a restart, whoever asked for it (`by`) and whoever started the agent are notified
 * (4e5c). The entry is left alone when it may not be written (`mayWrite`).
 */
export function saveFailure(
  ws: string,
  root: string,
  name: string,
  what: "restart" | "end",
  error: Error,
  { auto = false, by }: { auto?: boolean; by?: string } = {},
): void {
  const said = what === "restart" ? `restart of ${name} failed` : `${name} was not ended`;
  process.stderr.write(`flume: ${said}: ${error.message}\n`);
  const e = readEntry(name);
  if (!e || !mayWrite(ws, e, auto)) return;
  const reason = (error instanceof SessionError ? error.reason : error.message)
    .trim()
    .replace(/\s*\n\s*/g, " ");
  const { restart_failed: _r, end_failed: _e, end_held: _h, ...rest } = e;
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
  /** The session it is about (`sessionOf`). */
  session: string;
  /** Whether the job still has its mark, and nobody has launched the agent again; `now`: its entry, if just read. */
  mine: (now?: Entry) => boolean;
}

/** Thrown when a job cannot go on. */
class JobFailed extends SessionError {
  constructor(why: string) {
    super(500, why);
  }
}

function newJob(ws: string, root: string, e: Entry, mark: Mark): Job {
  const id = key(ws, e.name);
  doing.set(id, mark);
  const session = sessionOf(e);
  const relaunched = (now: Entry | undefined) => sessionOf(now) !== session && isRunning(now);
  const mine = (now = readEntry(e.name)) => doing.get(id) === mark && !relaunched(now);
  return { ws, root, name: e.name, pane: e.pane, mark, auto: mark.auto === true, session, mine };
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

const HELD = "flume cannot see its whole input line; it tries again until it can";

/** Whether an agent keeps its place and flume cannot see its whole input line: it is not ended then (i-1764). */
const heldBack = (e: Entry | undefined, pane: string) =>
  e?.flexible !== "true" && inputLine(pane) === "unseen";

/** Whether the process of the entry's launcher is there, without ps: it may have become another one. */
function launcherThere(e: Entry): boolean {
  try {
    return process.kill(Number(e.launcher_pid), 0);
  } catch {
    return false;
  }
}

/**
 * Hold while the agent keeps its place and its input line cannot be seen (x8xw), without a limit, and
 * say so on its entry. Comes back when the line can be seen, the agent has ended or the job is no
 * longer `mine`. Whether it had to wait. A look starts no ps, as it can go on for hours (i-0c53).
 */
async function hold({ ws, name, pane, auto, session, mine }: Job): Promise<boolean> {
  const pause = pauses(Number.POSITIVE_INFINITY);
  for (let held = false; ; held = true) {
    const e = readEntry(name);
    if (!e || !mine(e)) return held;
    const ended = (sessionOf(e) !== session || !launcherThere(e)) && liveness(e) === "no";
    if (ended || !heldBack(e, pane)) {
      if (held && e.end_held) {
        const { end_held: _h, ...rest } = e;
        writeEntry(rest);
      }
      return held;
    }
    if (!held && mayWrite(ws, e, auto)) writeEntry({ ...e, end_held: HELD });
    await pause();
  }
}

/**
 * At the daemon's start: what an earlier one held is forgotten, as any restart or end under way is, so
 * each agent of this workspace that says it is held says that it was not ended.
 */
export function forgetHolds(ws: string): void {
  for (const e of listEntries()) {
    if (!e.end_held || !isOwn(ws, e)) continue;
    const { end_held: _h, ...rest } = e;
    const end_failed =
      "flume serve was restarted before it could see the input line; give the command again";
    writeEntry({ ...rest, end_failed });
  }
}

/**
 * Give up the automatic restart of an agent, which starts to count its context again (x8xw), unless
 * its session was told to end: then only the launch brings it back. One that somebody asked for goes on.
 */
export function dropAutoRestart(ws: string, name: string): void {
  const id = key(ws, name);
  const mark = doing.get(id);
  if (!mark?.auto || mark.what !== "restart" || mark.told) return;
  doing.delete(id);
  clearFailure(name);
  dropRequest(ws, name);
}

/**
 * Tell the agent's Claude Code to end (x8xw) once its turn is over, unless this session was told
 * already. Waits for a turn as long as `idleLimitMs`, and `hold`s. Throws when it is not to be ended.
 * `check`: a reason not to, asked last. From the look at the input line on all is synchronous.
 * The process is looked up below the launcher on record right before the signal: a process ID that was
 * given to another process is never signalled.
 */
async function tellToEnd(job: Job, check?: () => string | undefined): Promise<void> {
  const { ws, name, pane, auto, mark, mine } = job;
  if (mark.told) return;
  let limit = Date.now() + idleLimitMs();
  let pause = pauses(limit);
  const turn = async () => {
    if (Date.now() > limit) throw new JobFailed("it stayed busy, so it was not ended");
    await pause();
  };
  while (mine()) {
    const status = statusNow(name, pane);
    if (status === "busy") {
      await turn();
      continue;
    }
    if (status === "waiting") throw new JobFailed("it is waiting for an answer");
    if (status === "unknown") throw new JobFailed("flume cannot tell whether it is working");
    const why = check?.();
    if (why) throw new JobFailed(why);
    checkMayAct(ws, name, `the end of agent '${name}'`, auto);
    const e = readEntry(name);
    const line = inputLine(pane);
    if (line === "words") throw new JobFailed("its input line has text in it");
    if (line === "unseen" && e?.flexible !== "true") {
      await hold(job);
      limit = Date.now() + idleLimitMs();
      pause = pauses(limit);
      continue;
    }
    if (signalled(job, e)) return;
    await turn();
  }
}

/**
 * Send SIGTERM to the Claude Code of this job's session, and note that on the mark. False when it is
 * no longer between turns. True too when the session is gone already, but then nothing is noted.
 */
function signalled({ session, mark }: Job, e: Entry | undefined): boolean {
  const start = e?.launcher_start;
  if (!start || sessionOf(e) !== session) return true;
  const live = liveness(e);
  if (live === "no") return true;
  if (live === "unknown") throw new JobFailed("flume cannot tell whether it is working");
  const claude = claudeProcess(Number(e.launcher_pid), start)?.pid;
  const status = claude && claudeStateOf(String(claude), start)?.status;
  if (!claude || (status !== "idle" && status !== "shell")) return false;
  mark.told = session;
  try {
    process.kill(claude, "SIGTERM");
  } catch (err) {
    mark.told = undefined;
    const { code, message } = err as NodeJS.ErrnoException;
    if (code !== "ESRCH")
      throw new JobFailed(`flume could not tell its Claude Code to end: ${code ?? message}`);
  }
  return true;
}

/** `askForNote`, once flume can see the input line: a note written before a long hold would be out of date. */
async function noteFirst(job: Job, then: string, skip: string): Promise<void> {
  const { root, name, pane, mine } = job;
  // An agent that waits for an answer shows no input line: that is no reason to hold.
  const held = statusNow(name, pane) !== "waiting" && (await hold(job));
  if (held && (hasFreshNote(root, name) || liveness(readEntry(name)) === "no")) return;
  if (mine()) await askForNote(job, then, skip);
}

/** After the signal: wait until the launcher is surely gone, a minute at most. Throws when it does not end. */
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
  const atPrompt = () => !hasChildren(shell) && typingRefusal(pane) === undefined;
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
 * The agent was not told to end: whether that is because the session is over, or just ending. Claude Code may have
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
        await noteFirst(
          job,
          "Your session will be ended, and you go on from your note when you are started again.",
          "done without --handover skips the note",
        );
      if (mine() && liveness(readEntry(name)) !== "no") await tellToEnd(job);
    } catch (e) {
      if (!(await justEnding(job))) throw e;
    }
    if (mine()) await sessionOver(job);
    if (mine() && mark.starterEnds) settleEnd(name);
    if (mark.what === "stop") return;
    if (mine()) await promptBack(job);
    if (mine()) markDone(name, was);
  } catch (e) {
    if (mine()) saveFailure(ws, job.root, name, "end", e as Error);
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
  const before = doingWith(ws, e);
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
  const told = before?.told;
  const ask = handover && !told && !hasFreshNote(root, name);
  const mark: Mark = { what: "end", told, by, starterEnds: starterEnds(e, by, before) };
  inBackground(end(newJob(ws, root, e, mark), e, ask));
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
  const before = doingWith(ws, e);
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
    told: before?.told,
    by,
    starterEnds: starterEnds(e, by, before),
  };
  inBackground(end(newJob(ws, root, e, mark), e, false));
  return { name, pane, scheduled: true };
}

/**
 * What a restart does after it has answered: with `ask`, get a handover note first; end the session,
 * and launch the agent once its pane is back at its prompt. At last wait until the launcher runs.
 */
async function restart(job: Job, ask: boolean, newWindow: boolean): Promise<void> {
  const { ws, root, name, mark, auto, mine } = job;
  const id = key(ws, name);
  // Nobody asked for the automatic restart: whoever ended the session meanwhile has decided that it ends.
  const leftAlone = () => auto && !mark.told && liveness(readEntry(name)) === "no";
  try {
    if (ask) await noteFirst(job, "You will be restarted.", "restart --no-handover skips the note");
    try {
      if (mine()) await tellToEnd(job, () => launchProblem(root, name));
    } catch (e) {
      // Asked for while a stop was ending the session: it comes back all the same (k8yw).
      if (!(await justEnding(job))) throw e;
    }
    if (mine()) await sessionOver(job);
    if (leftAlone()) return;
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
    if (mine() && !leftAlone())
      saveFailure(ws, root, name, "restart", e as Error, { auto, by: mark.by });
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
  const before = doingWith(cwd, e);
  // The automatic restart leaves alone what a command is doing with the agent (ypqk), and an agent
  // that does not run: nobody asked for it to come back (x8xw).
  if (auto && (before || !isRunning(e))) return { name, pane: "", ...nothing };
  if (!isRunning(e)) {
    // It takes a new place, like a start; one of which flume cannot tell may have its place already.
    const max = liveness(e) === "unknown" ? undefined : (opts.max ?? 12);
    return { ...begin(name, cwd, root, { newWindow, max, by }), ...nothing, started: true };
  }
  if (before?.what === "end") throw beingEnded(name);
  if (before?.what === "restart" && before.told) throw beingRestarted(name);
  const why = paneProblem(e) ?? launchProblem(root, name);
  if (why)
    throw new SessionError(
      409,
      `agent '${name}' was not restarted and is still running: ${why}.`,
      why,
    );
  const told = before?.told;
  const ask = !opts.noHandover && !told && !hasFreshNote(root, name);
  clearFailure(name);
  if (opts.noHandover) dropRequest(cwd, name);
  const mark: Mark = { what: "restart", told, auto, by };
  inBackground(restart(newJob(cwd, root, e, mark), ask, newWindow));
  return { name, pane: e.pane, ...nothing, scheduled: true, asked: ask };
}
