// `flume agent remove` and `flume agent prune` (fl-fcut): delete finished agents' entries.
import { readdirSync, rmSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { agentsDir, type Entry, entryFile, isRunning, readEntry } from "../core/agents.ts";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { daemonUrl, noDaemon, request } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { currentProject, defaultHelp, notBoth } from "./project-scope.ts";

/** The names of agents that hold an open task (assignee, task not resolved), or undefined with the reason printed. */
async function busyNames(): Promise<Set<string> | undefined> {
  const url = daemonUrl(process.cwd());
  const r = url ? await request(url, "GET", "/api/tasks?state=open") : undefined;
  if (!r) {
    process.stderr.write(noDaemon(process.cwd()));
    return undefined;
  }
  if (r.status !== 200) {
    process.stderr.write(`flume: ${r.body?.error ?? `request failed (${r.status})`}\n`);
    return undefined;
  }
  return new Set((r.body as { assignee?: string }[]).map((t) => t.assignee ?? ""));
}

/** Delete the entry and the handover note (through the daemon, which owns the note); false on failure. */
async function drop(name: string): Promise<boolean> {
  const url = daemonUrl(process.cwd());
  const r = url ? await request(url, "DELETE", `/api/agents/${name}/handover`) : undefined;
  if (!r || r.status !== 200) {
    process.stderr.write(
      r ? `flume: ${r.body?.error ?? `request failed (${r.status})`}\n` : noDaemon(process.cwd()),
    );
    return false;
  }
  rmSync(entryFile(name), { force: true });
  return true;
}

async function remove(name: string, o: { force?: boolean }): Promise<number> {
  if (!AGENT_NAME_RE.test(name))
    throw new Usage(`agent name '${name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  const e = readEntry(name);
  if (!e) {
    process.stderr.write(`flume: no agent '${name}'\n`);
    return 1;
  }
  const busy = await busyNames();
  if (!busy) return 1;
  if (o.force !== true) {
    const why = isRunning(e) ? "is live" : busy.has(name) ? "holds an open task" : "";
    if (why) {
      process.stderr.write(`flume: agent '${name}' ${why}; use --force to remove it anyway\n`);
      return 1;
    }
  }
  if (!(await drop(name))) return 1;
  process.stdout.write(`removed agent ${name}\n`);
  return 0;
}

const UNITS: Record<string, number> = { m: 60e3, h: 3600e3, d: 86400e3 };

/** A duration like 7d, 12h or 30m in milliseconds. */
function parseDuration(s: string): number {
  const m = /^(\d+)([mhd])$/.exec(s);
  if (!m) throw new Usage(`--older-than '${s}' is not a duration; use a number and m, h or d (7d)`);
  return Number(m[1]) * (UNITS[m[2] as string] as number);
}

async function prune(o: {
  olderThan?: string;
  dryRun?: boolean;
  json?: boolean;
  project?: string;
  allProjects?: boolean;
}): Promise<number> {
  notBoth(o);
  const only = o.allProjects ? "" : currentProject(process.cwd(), { project: o.project });
  const cutoff = o.olderThan === undefined ? undefined : Date.now() - parseDuration(o.olderThan);
  const busy = await busyNames();
  if (!busy) return 1;
  let files: string[] = [];
  try {
    files = readdirSync(agentsDir()).filter((f) => f.endsWith(".yaml"));
  } catch {}
  const names: string[] = [];
  for (const f of files.sort()) {
    const e = readEntry(f.slice(0, -5)) as Entry | undefined;
    if (!e || (only && e.project !== only) || isRunning(e) || busy.has(e.name)) continue;
    const seen = Date.parse(e.last_seen ?? e.last_launch);
    if (cutoff !== undefined && !(seen < cutoff)) continue;
    names.push(e.name);
  }
  if (o.dryRun !== true) for (const n of names) if (!(await drop(n))) return 1;
  if (o.json) process.stdout.write(`${JSON.stringify({ dry_run: o.dryRun === true, names })}\n`);
  else
    for (const n of names)
      process.stdout.write(`${o.dryRun ? "would remove" : "removed"} agent ${n}\n`);
  return 0;
}

export function removeCommands(): CommandUnknownOpts[] {
  const rm = new Command("remove")
    .helpOption("-h, --help")
    .description("delete an agent's entry and its handover note")
    .argument("<name>")
    .option("--force", "remove although the agent is live or holds an open task")
    .addHelpText(
      "after",
      `
Refused (exit 1) when the agent is live or holds an open task (assigned to it, not closed);
--force removes it anyway. It never stops a live session (flume agent stop does). Tasks the
agent worked keep its name as text. The name picks the entry, whatever its project.`,
    )
    .action(function (name, o) {
      return act(this, () => remove(name, o));
    });
  const pr = new Command("prune")
    .helpOption("-h, --help")
    .description("remove every agent entry that is not live and holds no open task")
    .option("--older-than <duration>", "only entries last seen before then (7d, 12h, 30m)")
    .option("--dry-run", "list what would be removed; remove nothing")
    .option("--project <p>", "only this project's agents, from any folder")
    .option("--all-projects", "every project's agents, from any folder")
    .option("--json", "print JSON: dry_run and the names")
    .addHelpText("after", defaultHelp("every agent is a candidate"))
    .action(function (o) {
      return act(this, () => prune(o));
    });
  return [rm, pr];
}
