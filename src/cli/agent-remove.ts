// `flume agent remove` and `flume agent prune` (fl-fcut): delete finished agents' entries.
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { AGENT_NAME_RE } from "../core/handover.ts";
import { daemonUrl, noDaemon, request } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { currentProject, defaultHelp, notBoth } from "./project-scope.ts";

/** Print a daemon failure (or that none answered); true when the reply was a 200. */
function ok(r: Awaited<ReturnType<typeof request>>): r is NonNullable<typeof r> {
  if (r?.status === 200) return true;
  process.stderr.write(
    r ? `flume: ${r.body?.error ?? `request failed (${r.status})`}\n` : noDaemon(process.cwd()),
  );
  return false;
}

/** The daemon does the work (it runs outside a sandbox and owns the handover notes): fl-6wzr. */
async function remove(name: string, o: { force?: boolean }): Promise<number> {
  if (!AGENT_NAME_RE.test(name))
    throw new Usage(`agent name '${name}' is not allowed (pattern ${AGENT_NAME_RE.source})`);
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, "DELETE", `/api/agents/${name}${o.force ? "?force=1" : ""}`)
    : undefined;
  if (!ok(r)) return 1;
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
  const only = o.allProjects
    ? ""
    : currentProject(process.cwd(), {
        project: o.project,
        changes: o.dryRun ? undefined : "--all-projects",
      });
  const cutoff = o.olderThan === undefined ? undefined : parseDuration(o.olderThan);
  const url = daemonUrl(process.cwd());
  const r = url
    ? await request(url, "POST", "/api/agents/prune", {
        project: only,
        dry_run: o.dryRun === true,
        ...(cutoff === undefined ? {} : { older_than_ms: cutoff }),
      })
    : undefined;
  if (!ok(r)) return 1;
  const { names, skipped_unknown: skipped } = r.body as {
    names: string[];
    skipped_unknown: string[];
  };
  if (o.json)
    process.stdout.write(
      `${JSON.stringify({ dry_run: o.dryRun === true, names, skipped_unknown: skipped })}\n`,
    );
  else
    for (const n of names)
      process.stdout.write(`${o.dryRun ? "would remove" : "removed"} agent ${n}\n`);
  if (skipped.length)
    process.stderr.write(
      `flume: skipped ${skipped.length} agent${skipped.length === 1 ? "" : "s"} whose liveness could not be checked (${skipped.join(", ")}); remove one with --force if it is not running\n`,
    );
  return 0;
}

export function removeCommands(): CommandUnknownOpts[] {
  const rm = new Command("remove")
    .helpOption("-h, --help")
    .description("delete an agent's entry and its handover note")
    .argument("<name>")
    .option(
      "--force",
      "remove although the agent is live, or holds an open task or the note of one",
    )
    .addHelpText(
      "after",
      `
Refused (exit 1) when the agent is live, may be live (its process could not be checked) or holds an open task (assigned to it, not closed),
or has the handover note of an open task it once held, with which it can come back;
--force removes it anyway. It never stops a live session (flume agent stop does). Tasks the
agent worked keep its name as text. The name picks the entry, whatever its project.
An agent of another workspace is refused too, with --force as well: run the command there.`,
    )
    .action(function (name, o) {
      return act(this, () => remove(name, o));
    });
  const pr = new Command("prune")
    .helpOption("-h, --help")
    .description(
      "remove every agent entry of this workspace that is not live and holds no open task",
    )
    .option("--older-than <duration>", "only entries last seen before then (7d, 12h, 30m)")
    .option("--dry-run", "list what would be removed; remove nothing")
    .option("--project <p>", "only this project's agents, from any folder of the workspace")
    .option("--all-projects", "the agents of every project of this workspace")
    .option("--json", "print JSON: dry_run and the names")
    .addHelpText("after", defaultHelp("every agent of this workspace is a candidate"))
    .addHelpText(
      "after",
      `
An agent with the handover note of an open task it once held stays too, as it can come back with that note
(flume agent start); once the task is closed, both go.`,
    )
    .action(function (o) {
      return act(this, () => prune(o));
    });
  return [rm, pr];
}
