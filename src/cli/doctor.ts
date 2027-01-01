// `flume doctor` (fl-hjfb): see src/core/doctor.ts. Spec: design/specs/cli.md.
import { existsSync } from "node:fs";
import { Command } from "@commander-js/extra-typings";
import {
  type Context,
  formatResult,
  KINDS,
  lastResult,
  makeResult,
  type Result,
  runChecks,
  saveResult,
} from "../core/doctor.ts";
import { version } from "../core/version.ts";
import { isAgent } from "../daemon/actor.ts";
import {
  daemonUrl,
  findWorkspace,
  liveDaemon,
  NO_WORKSPACE,
  outsideWorkspace,
  request,
  UI_BUILD_COMMANDS,
  uiBuild,
} from "../daemon/index.ts";
import { act } from "./program.ts";
import { findRoot, taskRootOf } from "./root.ts";
import { uiNotes } from "./ui.ts";

const out = (s: string) => process.stdout.write(s);

/** Each check's time limit in ms; FLUME_DOCTOR_TIMEOUT_MS is a test seam. */
const limit = () => Number(process.env.FLUME_DOCTOR_TIMEOUT_MS) || 5000;

type Saved = "committed" | "uncommitted" | "not saved";

/**
 * Save through the daemon, which commits. Only when no daemon answers, write the file uncommitted;
 * a daemon that answers but refuses is not worked around. Otherwise say it was not saved.
 */
async function save(cwd: string, r: Result, root: string | undefined) {
  const url = daemonUrl(cwd);
  const reply = url ? await request(url, "POST", "/api/environment", r) : undefined;
  if (reply?.status === 200)
    return { saved: "committed" as Saved, file: reply.body.file as string, why: "" };
  if (reply)
    return {
      saved: "not saved" as Saved,
      file: undefined,
      why: "the daemon refused it (an older daemon needs a restart by the human: flume serve stop, then flume serve)",
    };
  if (root && existsSync(root)) {
    try {
      return { saved: "uncommitted" as Saved, file: saveResult(root, r), why: "" };
    } catch {}
  }
  return {
    saved: "not saved" as Saved,
    file: undefined,
    why: "no daemon answers and the tasks repo cannot be written",
  };
}

export async function doctor(cwd: string, o: { json: boolean; last: boolean }): Promise<number> {
  if (o.last) {
    let root: string;
    try {
      root = findRoot(cwd, { anyForm: true });
    } catch (e) {
      process.stderr.write(`flume: ${(e as Error).message}\n`);
      return 1;
    }
    const found = Object.fromEntries(KINDS.map((k) => [k, lastResult(root, k) ?? null]));
    if (o.json) out(`${JSON.stringify(found)}\n`);
    else
      for (const k of KINDS) {
        const r = found[k];
        out(r ? formatResult(r) : `no saved ${k} result\n`);
      }
    return 0;
  }
  const ws = findWorkspace(cwd);
  const root = ws ? taskRootOf(ws) : undefined;
  const ctx: Context = {
    kind: isAgent() ? "agent" : "shell",
    ws,
    root,
    env: process.env,
    timeoutMs: limit(),
    daemon: async () =>
      outsideWorkspace(cwd) ? "no-workspace" : (await liveDaemon(cwd)) ? "up" : "down",
    ui: () => ({ build: uiBuild(), commands: UI_BUILD_COMMANDS }),
  };
  if (!ws && !process.env.FLUME_URL)
    process.stderr.write(`flume: ${NO_WORKSPACE}; running the checks anyway\n`);
  const result = makeResult(ctx, version(), await runChecks(ctx));
  const s = await save(cwd, result, root);
  // The UI's address belongs to this computer (i-48be): printed, never part of the saved result.
  const ui = uiNotes(ws);
  if (o.json) out(`${JSON.stringify({ ...result, saved: s.saved, file: s.file ?? null, ui })}\n`);
  else {
    out(formatResult(result));
    if (ui.address) out(`web UI: open on the phone: ${ui.address}\n`);
    for (const problem of ui.problems) out(`web UI: ${problem}\n`);
    if (ui.login?.message) out(`web UI: ${ui.login.message}\n`);
    out(s.file ? `saved (${s.saved}): ${s.file}\n` : `not saved: ${s.why}\n`);
  }
  return 0;
}

export function doctorCommand(): Command {
  return new Command("doctor")
    .description(
      "test which capabilities work in this environment or sandbox (node, git, the daemon, files, tmux, the agent's name, session and transcript, the web UI's build) and save the result in the tasks repo; run it once in your shell and once as an agent. Not project-scoped",
    )
    .option("--json", "print JSON")
    .option(
      "--last",
      "print the latest saved result of each kind (shell, agent) without running anything",
    )
    .action(function (o) {
      return act(this, () =>
        doctor(process.cwd(), { json: o.json === true, last: o.last === true }),
      );
    });
}
