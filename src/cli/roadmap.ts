import { Command } from "@commander-js/extra-typings";
import { checkRoadmap, readRoadmap, roadmapPath } from "../core/index.ts";
import { daemonUrl, noDaemon, request } from "../daemon/index.ts";
import { printProblems } from "./check.ts";
import { act } from "./program.ts";
import { findRoot } from "./root.ts";
import { NO_HEADER, tableLines } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

/** `flume roadmap show|check [--json]`; returns the exit code. */
async function roadmapRun(
  cwd: string,
  sub: "show" | "check",
  json: boolean,
  header = true,
): Promise<number> {
  if (sub === "check") {
    try {
      const root = findRoot(cwd);
      if (readRoadmap(root) === undefined) {
        err(`flume: there is no ${roadmapPath(root)}`);
        return 1;
      }
      return printProblems(checkRoadmap(root), json);
    } catch (e) {
      err(`flume: ${(e as Error).message}`);
      return 1;
    }
  }

  const url = daemonUrl(cwd);
  const r = url ? await request(url, "GET", "/api/roadmap") : undefined;
  if (!r) {
    err(noDaemon(cwd).trimEnd());
    return 1;
  }
  if (r.status >= 400) {
    err(`flume: ${r.body?.error ?? `request failed (${r.status})`}`);
    return 1;
  }
  if (json) {
    out(JSON.stringify(r.body));
    return 0;
  }
  // One header and one set of column widths for the whole roadmap, with each section's heading
  // above its own rows.
  // biome-ignore lint/suspicious/noExplicitAny: JSON from the daemon
  const sections = r.body.sections as any[];
  const rows = sections.flatMap((s) =>
    // biome-ignore lint/suspicious/noExplicitAny: JSON from the daemon
    s.entries.map((e: any) => [
      ...(e.state === null ? ["-", "missing", `[[${e.link}]]`] : [e.id, e.state, e.title]),
      e.note ?? "",
    ]),
  );
  const [head, ...lines] = tableLines(["ID", "STATE", "TITLE", "NOTE"], rows);
  if (header) out(head as string);
  for (const s of sections) {
    out(s.heading);
    for (const line of lines.splice(0, s.entries.length)) out(line);
  }
  return 0;
}

/** The `flume roadmap` group. */
export function roadmapCommand(): Command {
  const group = new Command("roadmap")
    .description("show, check")
    .addHelpText(
      "after",
      "\nThe roadmap is roadmap.md in the flume-root folder (flume.yaml names it).",
    );
  group
    .command("show")
    .description("print the roadmap with each task's state (needs the daemon)")
    .option(...NO_HEADER)
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => roadmapRun(process.cwd(), "show", o.json === true, o.header));
    });
  group
    .command("check")
    .description("report links to no task and resolved tasks listed as upcoming")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => roadmapRun(process.cwd(), "check", o.json === true));
    });
  return group;
}
