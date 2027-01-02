// `flume agent notifications` (4e5c): what flume told an agent, and whether the agent has read it.
import { randomUUID } from "node:crypto";
import { get } from "node:http";
import { Command } from "@commander-js/extra-typings";
import { type Entry, listEntries, readEntry } from "../core/agents.ts";
import { isUnread, type Notification } from "../core/notifications.ts";
import {
  callerHeaders,
  daemonUrl,
  findWorkspace,
  isOwn,
  NO_WORKSPACE,
  noDaemon,
  outsideWorkspace,
  type Reply,
  request,
} from "../daemon/index.ts";
import { act } from "./program.ts";
import { NO_HEADER, printTable } from "./table.ts";

export const READ = "flume agent notifications read";
export const WAIT = "flume agent notifications wait";

const say = (line: string) => process.stderr.write(`flume: ${line}\n`);

/** A time of the file in local form, to the second. */
export function localTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const two = (n: number) => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
  return `${day} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

/** Ask the daemon; says why on standard error and gives undefined when it has no good answer. */
async function ask(method: string, path: string, body?: unknown): Promise<Reply | undefined> {
  const url = daemonUrl(process.cwd());
  const r = url ? await request(url, method, path, body) : undefined;
  if (!r) process.stderr.write(noDaemon(process.cwd()));
  else if (r.status !== 200) say(r.body?.error ?? `request failed (${r.status})`);
  return r?.status === 200 ? r : undefined;
}

const pathOf = (name: string) => `/api/agents/${encodeURIComponent(name)}/notifications`;

/** The name of the agent that runs this; says what is wrong and gives undefined for anyone else. */
function self(what: string): string | undefined {
  const name = process.env.AGENT_NAME;
  if (!name) say(`only an agent can ${what} (a session started with flume agent)`);
  return name || undefined;
}

/** Print `text` and wait until it is written out; whether it was. */
const printed = (text: string) =>
  new Promise<boolean>((done) => {
    process.stdout.once("error", () => done(false));
    process.stdout.write(text, (e) => done(!e));
  });

async function read(json: boolean): Promise<number> {
  const name = self("read its notifications");
  if (!name) return 1;
  const got = await ask("GET", pathOf(name));
  if (!got) return 1;
  // What does not count any more is not in the answer, so "" alone says that it is unread.
  const list = (got.body.notifications as Notification[]).filter((n) => n.read === "");
  // Printed first and marked after: when it breaks off in between, they come again (4e5c).
  if (!json) {
    const text = list.map((n) => `${localTime(n.at)}  ${n.text}\n`).join("");
    if (!(await printed(text || "No notification waits for you.\n"))) return 1;
  }
  const mark = async () =>
    list.length === 0 ? got : ask("POST", `${pathOf(name)}/read`, { ids: list.map((n) => n.id) });
  if (json) {
    const body = { notifications: list, start_wait: got.body.start_wait };
    if (!(await printed(`${JSON.stringify(body)}\n`))) return 1;
    return (await mark()) ? 0 : 1;
  }
  const marked = await mark();
  if (marked?.body.start_wait) await printed(`Start the wait again in the background: ${WAIT}\n`);
  return marked ? 0 : 1;
}

/** With no line from the daemon for this long, which sends one every minute, the connection is broken. */
const SILENT_MS = 3 * 60_000;
const PAUSE_MAX_MS = 30_000;

/** What became of one connection: the daemon's last words, its refusal, or whether it held at all. */
interface Held {
  line?: string;
  refused?: string;
  connected: boolean;
}

/** Hold one wait open at the daemon until it ends. Node's fetch gives up after 5 minutes, this does not. */
function hold(url: string, path: string): Promise<Held> {
  return new Promise((done) => {
    let text = "";
    const req = get(`${url}${path}`, { headers: callerHeaders(), agent: false }, (res) => {
      res.setEncoding("utf8");
      res.on("data", (d) => {
        text += d;
      });
      // "close" comes after the end, and also when the connection breaks.
      res.on("close", () => {
        if (res.statusCode === 200) {
          const line = text.endsWith("\n") ? text.trim() : "";
          return done({ connected: true, ...(line ? { line } : {}) });
        }
        let refused: string | undefined;
        try {
          refused = JSON.parse(text).error;
        } catch {}
        const wrong = (res.statusCode ?? 500) < 500;
        done({
          connected: false,
          ...(wrong ? { refused: refused ?? `request failed (${res.statusCode})` } : {}),
        });
      });
      res.on("error", () => {});
    });
    req.setTimeout(SILENT_MS, () => req.destroy());
    req.on("error", () => done({ connected: false }));
  });
}

/** The waiter: ends when the daemon wakes the agent, which Claude Code then tells the agent. */
async function wait(): Promise<number> {
  const name = self("wait for its notifications");
  if (!name) return 1;
  if (outsideWorkspace(process.cwd())) {
    say(NO_WORKSPACE);
    return 1;
  }
  const query = new URLSearchParams({ id: randomUUID(), started: String(Date.now()) });
  let pause = 500;
  for (;;) {
    // Read anew each time: the daemon may come back at another address.
    const url = daemonUrl(process.cwd());
    const held: Held = url
      ? await hold(url, `${pathOf(name)}/wait?${query}`)
      : { connected: false };
    if (held.line) return (await printed(`${held.line}\n`)) ? 0 : 1;
    if (held.refused) {
      say(held.refused);
      return 1;
    }
    pause = held.connected ? 500 : Math.min(pause * 2, PAUSE_MAX_MS);
    await new Promise((r) => setTimeout(r, pause));
  }
}

interface ListOptions {
  name?: string;
  unread?: boolean;
  json?: boolean;
  header: boolean;
}

async function list(o: ListOptions): Promise<number> {
  const ws = findWorkspace(process.cwd());
  const one = o.name ?? process.env.AGENT_NAME;
  if (!one && !ws) {
    say(NO_WORKSPACE);
    return 1;
  }
  const entries: (Entry | undefined)[] = one
    ? [readEntry(one)]
    : listEntries().filter((e) => isOwn(ws, e));
  const rows: (Notification & { agent: string })[] = [];
  for (const e of entries) {
    const r = await ask("GET", pathOf(e?.name ?? (one as string)));
    if (!r) return 1;
    for (const n of r.body.notifications as Notification[])
      if (!o.unread || (e && isUnread(n, e))) rows.push({ agent: r.body.name, ...n });
  }
  if (o.json) {
    process.stdout.write(`${JSON.stringify(rows)}\n`);
    return 0;
  }
  printTable(
    ["AGENT", "CAME", "TASK", "READ", "TEXT"],
    rows.map((n) => [
      n.agent,
      localTime(n.at),
      n.task ?? "-",
      n.read === "" ? "unread" : `read ${localTime(n.read)}`,
      n.text,
    ]),
    o.header,
  );
  return 0;
}

export function notificationsCommand(): Command {
  const group = new Command("notifications")
    .helpOption("-h, --help")
    .description(
      "what flume told an agent: a task that came to it or was answered, a comment, a blocker that is gone, an agent it started that stopped. Each waits until the agent has read it (flume help notifications)",
    );
  group
    .command("read")
    .helpOption("-h, --help")
    .description("print your unread notifications and mark them read (only an agent, its own)")
    .option("--json", "print JSON: notifications and start_wait")
    .action(function (o) {
      return act(this, () => read(o.json === true));
    });
  group
    .command("wait")
    .helpOption("-h, --help")
    .description(
      "wait until a notification comes, then say so and end. Run it in the background (run_in_background) and end your turn: its end wakes you. It has no time limit, and goes on when the daemon is restarted",
    )
    .action(function () {
      return act(this, () => wait());
    });
  group
    .command("list")
    .helpOption("-h, --help")
    .description("show notifications, and whether and when each was read; marks nothing")
    .option("--name <name>", "this agent's (else your own; for the human, every agent's)")
    .option("--unread", "only the unread ones")
    .option(...NO_HEADER)
    .option("--json", "print JSON, with times in UTC")
    .action(function (o) {
      return act(this, () => list(o));
    });
  return group as unknown as Command;
}
