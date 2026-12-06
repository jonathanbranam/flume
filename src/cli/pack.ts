import { readFileSync, writeFileSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { isMap, isSeq, parseDocument } from "yaml";
import { listPacks, packsFile, packsFolder, readPacks, rel, SEGMENT_RE } from "../core/index.ts";
import { commitPaths } from "../daemon/index.ts";
import { act, Usage } from "./program.ts";
import { locate } from "./project.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

function root(cwd: string, project: string | undefined): string | undefined {
  if (project !== undefined && !SEGMENT_RE.test(project))
    throw new Usage(`project '${project}' is not a plain name`);
  const loc = locate(cwd);
  if (typeof loc === "string") {
    err(`flume: ${loc}`);
    return undefined;
  }
  return loc.taskRoot;
}

/** `flume pack list [--project P] [--json]`. */
function list(cwd: string, o: { project?: string; json?: boolean }): number {
  const taskRoot = root(cwd, o.project);
  if (taskRoot === undefined) return 1;
  const rows = listPacks(taskRoot, o.project === undefined ? [] : [o.project]);
  if (o.json) out(JSON.stringify(rows));
  else
    for (const r of rows) {
      const note =
        r.status === "unlisted"
          ? "folder not listed in packs.yaml (not merged)"
          : r.status === "missing"
            ? "listed, but its folder is missing"
            : "";
      out(
        [r.layer, r.name, r.enabled ? "enabled" : "disabled", r.source ?? "", r.version ?? "", note]
          .join("\t")
          .replace(/\t+$/, ""),
      );
    }
  return 0;
}

/** `flume pack enable|disable NAME [--project P]`. */
function toggle(cwd: string, name: string, project: string | undefined, on: boolean): number {
  const taskRoot = root(cwd, project);
  if (taskRoot === undefined) return 1;
  const layer = project ?? "";
  const verb = on ? "enable" : "disable";
  const entry = readPacks(taskRoot, layer).entries.find((e) => e.name === name);
  if (!entry) {
    err(
      `flume: no pack '${name}' in packs.yaml of ${project ? `project ${project}` : "workspace"}`,
    );
    return 1;
  }
  if (entry.enabled === on) {
    out(`pack ${name} is already ${on ? "enabled" : "disabled"}`);
    return 0;
  }
  const file = packsFile(taskRoot, layer);
  const doc = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" });
  const seq = doc.get("packs", true);
  const item = isSeq(seq) ? seq.items.find((i) => isMap(i) && i.get("name") === name) : undefined;
  if (!isMap(item)) throw new Error(`cannot find pack '${name}' in ${file}`);
  if (on) item.delete("enabled");
  else item.set("enabled", "false");
  writeFileSync(file, String(doc));
  const path = rel(taskRoot, packsFolder(layer), "packs.yaml");
  commitPaths(
    taskRoot,
    [path],
    `flume pack ${verb}: ${name} in ${project ? `projects/${project}` : "workspace"}`,
  );
  out(`pack ${name} ${on ? "enabled" : "disabled"}`);
  return 0;
}

/** The `flume pack` command. */
export function packCommand(): CommandUnknownOpts {
  const group = new Command("pack").description("list, enable and disable installed packs");
  group
    .command("list")
    .description("list the installed packs, layer by layer, in merge order, disabled ones too")
    .option("--project <project>", "also list this project's packs")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => list(process.cwd(), o));
    });
  for (const on of [true, false]) {
    group
      .command(on ? "enable" : "disable")
      .description(`${on ? "turn on" : "turn off"} an installed pack and commit packs.yaml`)
      .argument("<name>", "the pack's local name")
      .option("--project <project>", "the project's pack (default: the workspace's)")
      .action(function (name, o) {
        return act(this, () => toggle(process.cwd(), name, o.project, on));
      });
  }
  return group;
}
