import { resolve } from "node:path";
import { Command } from "@commander-js/extra-typings";
import { inRepo } from "../core/git.ts";
import { readDir } from "../core/index.ts";
import { version } from "../core/version.ts";
import {
  type Daemon,
  daemonPort,
  daemonUrl,
  findWorkspace,
  isWorkspace,
  liveDaemon,
  NO_WORKSPACE,
  outsideWorkspace,
  type PushFacts,
  removeRecord,
  request,
  startDaemon,
  writeRecord,
} from "../daemon/index.ts";
import { migrate } from "../migrations/run.ts";
import { act, Usage } from "./program.ts";
import { taskRootOf } from "./root.ts";
import { uiNotes } from "./ui.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);

/** The line every serve help carries: agents must not start the server. */
const HUMAN_ONLY = "Only the human runs flume serve, in its own pane. Agents never start it.";

/** `flume serve`: run the daemon in the foreground until stopped. */
export async function serve(cwd: string, asked: number | undefined): Promise<number> {
  // The workspace is the folder serve runs in; its .flume/ holds daemon.json and config.yaml.
  const ws = resolve(cwd);
  if (!isWorkspace(ws)) {
    const above = findWorkspace(ws);
    err(`flume: ${above ? `run flume serve in the workspace folder: ${above}` : NO_WORKSPACE}`);
    return 1;
  }
  const running = await liveDaemon(ws);
  if (running) {
    err(`flume: a daemon is already running at ${running.url}`);
    return 1;
  }
  // --port is for one run; else the workspace's daemon_port, else any free port (fl-vfyf).
  const setting = asked === undefined ? daemonPort(ws) : { port: asked };
  if (setting.problem) {
    err(`flume: ${setting.problem}`);
    return 1;
  }
  const port = setting.port ?? 0;
  const taskRoot = taskRootOf(ws);
  if (!taskRoot) {
    err(
      "flume: no task root: run flume init --root PATH, or run flume init inside a git repository",
    );
    return 1;
  }
  if (!inRepo(taskRoot)) {
    err(`flume: the task root is not a git repository: ${taskRoot}`);
    return 1;
  }
  try {
    readDir(taskRoot);
  } catch (e) {
    err(`flume: ${(e as Error).message}`);
    return 1;
  }
  try {
    migrate(taskRoot, (line) => err(`flume: ${line}`));
  } catch (e) {
    err(`flume: ${(e as Error).message}`);
    return 1;
  }
  let stopped: () => void = () => {};
  const done = new Promise<void>((r) => {
    stopped = r;
  });
  let daemon: Daemon;
  try {
    daemon = await startDaemon({
      root: taskRoot,
      workspace: ws,
      port,
      onStop: () => stopped(),
    });
  } catch (e) {
    const { code, message } = e as NodeJS.ErrnoException;
    const from = asked === undefined ? "daemon_port in .flume/config.yaml" : "--port";
    const why = code === "EADDRINUSE" ? "is already in use" : `cannot be used: ${message}`;
    err(`flume: port ${port} (${from}) ${why}`);
    return 1;
  }
  writeRecord(ws, { url: daemon.url, pid: process.pid, root: taskRoot });
  // Before anything is printed: who reads the address may stop the daemon at once.
  const onSignal = () => stopped();
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);
  // Version line, then address line (the one starting http://).
  process.stdout.write(`${version()}\n${daemon.url}\n`);
  const notes = uiNotes(ws);
  for (const problem of notes.problems) err(`flume: ${problem}`);
  if (notes.address) err(`flume: the web UI's address to open on the phone: ${notes.address}`);
  if (notes.login?.message) err(`flume: ${notes.login.message}`);
  await done;
  removeRecord(ws, process.pid);
  await daemon.close();
  return 0;
}

/** The line of `flume status` about pushing the tasks repo. */
function pushLine(p: PushFacts): string {
  if (p.state === "off")
    return `push off${p.reason ? `: ${p.reason}` : " (push_tasks_repo: false in .flume/config.yaml)"}`;
  if (p.state === "flume_yaml") return `push held: ${p.reason}`;
  if (p.state === "no_remote") return "push nowhere: the tasks repo has no remote origin";
  const last = p.last_pushed ? `last pushed ${p.last_pushed}` : "nothing pushed yet";
  if (p.state === "ok") return `push ${last}, nothing waiting`;
  const n = `${p.waiting} ${p.waiting === 1 ? "commit" : "commits"} waiting`;
  return `push ${n}: ${p.reason}${p.since ? ` (since ${p.since})` : ""}; ${last}`;
}

/** `flume status [--json]`: running or not, the address and the root; exit 1 when not running. */
export async function status(cwd: string, json: boolean): Promise<number> {
  if (outsideWorkspace(cwd)) {
    err(`flume: ${NO_WORKSPACE}`);
    return 1;
  }
  const d = await liveDaemon(cwd);
  if (json) {
    const j = d
      ? {
          running: true,
          address: d.url,
          root: d.root,
          version: d.version,
          commit: d.commit,
          push: d.push,
        }
      : { running: false, address: null, root: null };
    process.stdout.write(`${JSON.stringify(j)}\n`);
  } else if (!d) process.stdout.write("not running\n");
  else
    process.stdout.write(
      `running at ${d.url}\nroot ${d.root}\nversion ${d.version} (${d.commit})\n${d.push ? `${pushLine(d.push)}\n` : ""}`,
    );
  return d ? 0 : 1;
}

/** `flume serve stop`: ask the daemon to exit and wait until it has. */
export async function stop(cwd: string): Promise<number> {
  if (outsideWorkspace(cwd)) {
    err(`flume: ${NO_WORKSPACE}`);
    return 1;
  }
  const url = daemonUrl(cwd);
  const r = url ? await request(url, "POST", "/api/stop") : undefined;
  if (!url || !r) {
    process.stdout.write("not running\n");
    return 1;
  }
  for (let i = 0; i < 100; i++) {
    if (!(await request(url, "GET", "/api/status"))) return 0;
    await new Promise((r) => setTimeout(r, 50));
  }
  err("flume: the daemon did not exit");
  return 1;
}

/** The `flume serve` (with its `stop` subcommand) and `flume status` commands. */
export function daemonCommands(): Command[] {
  const serveCmd = new Command("serve")
    .description("run the daemon in the foreground (the human runs this; agents never do)")
    .option(
      "--port <n>",
      "the port to listen on (default: daemon_port of .flume/config.yaml, else any free port)",
    )
    .addHelpText("after", `\n${HUMAN_ONLY}`)
    .action(function (o) {
      return act(this, () => {
        if (o.port !== undefined && (!/^\d+$/.test(o.port) || Number(o.port) > 65535))
          throw new Usage("--port needs a port number");
        return serve(process.cwd(), o.port === undefined ? undefined : Number(o.port));
      });
    });
  const statusCmd = new Command("status")
    .description("show whether the daemon runs, its address and root")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => status(process.cwd(), o.json === true));
    });
  serveCmd.addCommand(
    new Command("stop").description("ask the daemon to exit").action(function () {
      return act(this, () => stop(process.cwd()));
    }),
  );
  return [serveCmd, statusCmd];
}
