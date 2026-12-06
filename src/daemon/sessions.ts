// Agent session management (fl-kwv4): start, stop and restart agents in tmux panes by typing into
// them. Only when the workspace's .flume/config.yaml says `agents: managed`.
import { readEntry } from "../core/agents.ts";
import { liveness, shq, tmux, tmuxPanes } from "../core/tmux.ts";

export class SessionError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const SHELLS = new Set(["bash", "zsh", "sh", "dash", "fish", "ksh"]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pollMs = () => Number(process.env.FLUME_SESSION_POLL_MS) || 500;

const lastLines = (pane: string, n: number): string[] =>
  (tmux(["capture-pane", "-p", "-t", pane]) ?? "")
    .split("\n")
    .filter((l) => l.trim() !== "")
    .slice(-n);

/**
 * Whether it is safe to type into `pane`, as a reason when it is not. Typing must never answer a
 * permission prompt nor clobber a line the human is typing: in a shell the last line must end
 * with a prompt and nothing after it; in claude no permission prompt may show and the input
 * line must be empty. (Claude's dim placeholder hint counts as text, so a fresh session may be
 * refused; the caller then says so and the human exits by hand.)
 */
export function typingRefusal(pane: string, into: "shell" | "claude"): string | undefined {
  const lines = lastLines(pane, 25);
  if (into === "shell") {
    const last = lines.at(-1) ?? "";
    return /[$#%>❯]\s*$/.test(last) ? undefined : "its shell line is not an empty prompt";
  }
  // Only the bottom of the pane counts: older conversation text may say anything.
  const bottom = lines.slice(-6);
  if (bottom.some((l) => /Do you want to|Esc to cancel|Enter to confirm|\d\. Yes\b/i.test(l)))
    return "it is waiting at a prompt";
  const input = [...bottom].reverse().find((l) => /^[\s│|]*[>❯](\s|$)/.test(l));
  const text = input?.replace(/^[\s│|]*[>❯]\s?/, "").replace(/[\s│|]*$/, "");
  return text ? "its input line has text in it" : undefined;
}

/** Type one line into the pane and press Enter. */
function typeLine(pane: string, text: string): void {
  if (tmux(["send-keys", "-t", pane, "-l", text]) === undefined)
    throw new SessionError(500, `tmux could not type into pane ${pane}`);
  tmux(["send-keys", "-t", pane, "Enter"]);
}

export function launchCommand(name: string): string {
  const e = readEntry(name);
  const parts = ["flume", "agent", "--name", name];
  if (e?.project) parts.push("--project", e.project);
  if (e?.role) parts.push("--role", e.role);
  return parts.map(shq).join(" ");
}

function known(name: string): { pane: string } {
  const e = readEntry(name);
  if (!e)
    throw new SessionError(
      404,
      `no agent '${name}'; launch it once by hand first: flume agent --name ${name}`,
    );
  return { pane: e.pane };
}

function panesNow() {
  const panes = tmuxPanes();
  if (!panes) throw new SessionError(500, "tmux did not answer; is it running?");
  return panes;
}

/** The pane to launch in: the saved one when it is the agent's idle shell, else a new window. */
function launch(name: string, cwd: string): string {
  const { pane: saved } = known(name);
  const p = saved ? panesNow().get(saved) : undefined;
  let pane = saved;
  if (p && (p.tag === name || p.tag === "") && SHELLS.has(p.command)) {
    const why = typingRefusal(pane, "shell");
    if (why) throw new SessionError(409, `not typing into pane ${pane}: ${why}`);
  } else {
    // A new window is ours alone, so there is no line to clobber; its shell buffers what we type.
    const id = tmux(["new-window", "-d", "-P", "-F", "#{pane_id}", "-n", name, "-c", cwd])?.trim();
    if (!id) throw new SessionError(500, "tmux could not open a window");
    pane = id;
  }
  tmux(["set-option", "-p", "-t", pane, "@flume_agent", name]);
  typeLine(pane, launchCommand(name));
  return pane;
}

function livePane(name: string): string | undefined {
  const { pane } = known(name);
  return liveness(name, pane, panesNow()) === "yes" ? pane : undefined;
}

/** Whether claude is in the middle of a turn (its "esc to interrupt" line shows at the bottom). */
const busy = (pane: string) => lastLines(pane, 6).some((l) => /esc to interrupt/i.test(l));

/**
 * In the background: wait until the agent's turn is over (up to FLUME_SESSION_IDLE_TIMEOUT_MS,
 * ten minutes by default), then run the guard and type /exit. Returns whether it typed it; a
 * refusal or timeout goes to the daemon's standard error and nothing is typed.
 */
async function exitWhenIdle(name: string, pane: string, text = "/exit"): Promise<boolean> {
  const limit = Date.now() + (Number(process.env.FLUME_SESSION_IDLE_TIMEOUT_MS) || 600_000);
  while (busy(pane)) {
    if (Date.now() > limit) {
      process.stderr.write(`flume: ${name} stayed busy; ${text} not typed in pane ${pane}\n`);
      return false;
    }
    await sleep(pollMs());
  }
  try {
    const why = typingRefusal(pane, "claude");
    if (why) throw new SessionError(409, `not typing for ${name} in pane ${pane}: ${why}`);
    typeLine(pane, text);
    return true;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return false;
  }
}

/** Type `text` into the agent's pane once its turn ends (fl-22rj notices); false when it could not. */
export async function typeWhenIdle(name: string, text: string): Promise<boolean> {
  try {
    const pane = livePane(name);
    return pane ? await exitWhenIdle(name, pane, text) : false;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return false;
  }
}

export function startAgent(name: string, cwd: string): { name: string; pane: string } {
  const live = livePane(name);
  if (live) throw new SessionError(409, `agent '${name}' is already running in pane ${live}`);
  return { name, pane: launch(name, cwd) };
}

/** Schedule /exit for after the agent's current turn; replies at once. */
export function stopAgent(name: string): { name: string; pane: string; scheduled: true } {
  const pane = livePane(name);
  if (!pane) throw new SessionError(409, `agent '${name}' is not running`);
  void exitWhenIdle(name, pane);
  return { name, pane, scheduled: true };
}

/**
 * Replies at once. In the background: wait for the agent's turn to end, type /exit, wait until the
 * pane is back at its shell (polled, up to a minute), then type the launch command. A failure
 * goes to the daemon's standard error. An agent not running is just started.
 */
export function restartAgent(
  name: string,
  cwd: string,
): { name: string; pane: string; started: boolean; scheduled: boolean } {
  const pane = livePane(name);
  if (!pane) return { ...startAgent(name, cwd), started: true, scheduled: false };
  void (async () => {
    if (!(await exitWhenIdle(name, pane))) return;
    for (let i = 0; i < 120; i++) {
      await sleep(pollMs());
      if (liveness(name, pane, tmuxPanes() ?? new Map()) !== "yes") break;
    }
    try {
      if (liveness(name, pane, tmuxPanes() ?? new Map()) === "yes")
        throw new SessionError(500, "the agent did not exit");
      launch(name, cwd);
    } catch (e) {
      process.stderr.write(`flume: restart of ${name} failed: ${(e as Error).message}\n`);
    }
  })();
  return { name, pane, started: false, scheduled: true };
}
