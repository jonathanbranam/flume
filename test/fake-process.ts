// Fake processes for liveness tests (fl-jhcr): real, harmless, killed in afterEach.
import { type ChildProcess, spawn } from "node:child_process";

const made: ChildProcess[] = [];

/**
 * Start a process that lives until killed. "leaf" has no children (a pane's shell at its
 * prompt); "parent" has one child (a pane's shell running vim or a dev server).
 */
export async function fakeProcess(shape: "leaf" | "parent" = "leaf"): Promise<number> {
  const c =
    shape === "leaf"
      ? spawn("sleep", ["300"], { stdio: "ignore" })
      : spawn("sh", ["-c", "sleep 300; sleep 300"], { stdio: "ignore" });
  made.push(c);
  if (shape === "parent") await new Promise((r) => setTimeout(r, 150));
  return c.pid as number;
}

/** Kill one fake process by pid (one this file made). */
export function killFake(pid: number): void {
  const c = made.find((m) => m.pid === pid);
  c?.kill("SIGKILL");
}

export function killAllFakes(): void {
  for (const c of made.splice(0)) c.kill("SIGKILL");
}

/** Wait until the process is gone (killed children linger as zombies for a moment). */
export async function gone(pid: number): Promise<void> {
  const c = made.find((m) => m.pid === pid);
  if (c && c.exitCode === null && c.signalCode === null)
    await new Promise((r) => c.once("exit", r));
}
