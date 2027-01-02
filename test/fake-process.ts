// Fake processes for liveness tests (fl-jhcr): real, harmless, killed in afterEach.
import { type ChildProcess, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const made: ChildProcess[] = [];

/** Each fake leads a process group of its own, so that killing it ends its children too. */
const begin = (cmd: string, args: string[]): ChildProcess => {
  const c = spawn(cmd, args, { stdio: ["ignore", "pipe", "ignore"], detached: true });
  made.push(c);
  return c;
};
const end = (c: ChildProcess) => {
  try {
    if (c.pid) process.kill(-c.pid, "SIGKILL");
  } catch {}
};

/**
 * Start a process that lives until killed. "leaf" has no children (a pane's shell at its
 * prompt); "parent" has one child (a pane's shell running vim or a dev server).
 */
export async function fakeProcess(shape: "leaf" | "parent" = "leaf"): Promise<number> {
  if (shape === "parent") return (await fakeLauncher()).launcher;
  return begin("sleep", ["300"]).pid as number;
}

/** Start a fake `flume agent` launcher with a live child process, in the place of claude. */
export async function fakeLauncher(): Promise<{ launcher: number; claude: number }> {
  const c = begin("sh", ["-c", "sleep 300 >/dev/null & echo $!; wait"]);
  const claude = await new Promise<number>((r) => c.stdout?.once("data", (x) => r(Number(x))));
  return { launcher: c.pid as number, claude };
}

/** Kill one fake process by pid (one this file made), with its children. */
export function killFake(pid: number): void {
  const c = made.find((m) => m.pid === pid);
  if (c) end(c);
}

export function killAllFakes(): void {
  for (const c of made.splice(0)) end(c);
}

/** Wait until the process is gone (killed children linger as zombies for a moment). */
export async function gone(pid: number): Promise<void> {
  const c = made.find((m) => m.pid === pid);
  if (c && c.exitCode === null && c.signalCode === null)
    await new Promise((r) => c.once("exit", r));
}

/** Write what Claude Code writes about its session `pid` into its config folder; `since`: when the status began. */
export function claudeState(
  configDir: string,
  pid: number,
  status: unknown,
  startedAt = Date.now(),
  since?: number,
): void {
  mkdirSync(join(configDir, "sessions"), { recursive: true });
  const text = JSON.stringify({
    pid,
    startedAt,
    version: "2.1.358",
    status,
    statusUpdatedAt: since,
  });
  writeFileSync(join(configDir, "sessions", `${pid}.json`), text);
}

/** A screen captured from the real Claude Code: a file of test/screens, without its ending. */
export const claudeScreen = (name: string): string =>
  readFileSync(new URL(`./screens/${name}.txt`, import.meta.url), "utf8");
