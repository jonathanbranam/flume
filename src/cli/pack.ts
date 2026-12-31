import { readFileSync, writeFileSync } from "node:fs";
import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { isMap, isSeq, parseDocument } from "yaml";
import { commitPaths } from "../core/git.ts";
import { listPacks, packsFile, packsFolder, readPacks, rel, SEGMENT_RE } from "../core/index.ts";
import { Fail, install, remove, update } from "./pack-install.ts";
import { act, Usage } from "./program.ts";
import { locate } from "./project.ts";
import {
  currentProject,
  defaultHelp,
  notBoth,
  registeredProjects,
  WORKSPACE_OPTION,
} from "./project-scope.ts";
import { NO_HEADER, printTable } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

interface Scope {
  project?: string;
  workspace?: boolean;
  changes?: "--workspace";
}

/** The task root and the project whose layer the command works on ("" the workspace's). */
function root(cwd: string, o: Scope): { taskRoot: string; project: string } | undefined {
  if (o.project !== undefined && !SEGMENT_RE.test(o.project))
    throw new Usage(`project '${o.project}' is not a plain name`);
  const loc = locate(cwd);
  if (typeof loc === "string") {
    err(`flume: ${loc}`);
    return undefined;
  }
  return { taskRoot: loc.taskRoot, project: currentProject(cwd, o) };
}

/** `flume pack list`. */
function list(
  cwd: string,
  o: { project?: string; allProjects?: boolean; json?: boolean; header?: boolean },
): number {
  notBoth(o);
  const at = root(cwd, o.allProjects ? { workspace: true } : o);
  if (at === undefined) return 1;
  const projects = o.allProjects
    ? (registeredProjects(cwd) ?? []).map((p) => p.name)
    : at.project
      ? [at.project]
      : [];
  const rows = listPacks(at.taskRoot, projects);
  if (o.json) out(JSON.stringify(rows));
  else
    printTable(
      ["LAYER", "NAME", "STATE", "SOURCE", "VERSION", "NOTE"],
      rows.map((r) => [
        r.layer,
        r.name,
        r.enabled ? "enabled" : "disabled",
        r.source ?? "",
        r.version ?? "",
        r.status === "unlisted"
          ? "folder not listed in packs.yaml (not merged)"
          : r.status === "missing"
            ? "listed, but its folder is missing"
            : "",
      ]),
      o.header,
    );
  return 0;
}

/** `flume pack enable|disable NAME [--project P | --workspace]`. */
function toggle(cwd: string, name: string, o: Scope, on: boolean): number {
  const at = root(cwd, { ...o, changes: "--workspace" });
  if (at === undefined) return 1;
  const { taskRoot, project } = at;
  const layer = project;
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

/** Run an install, update or remove; a refusal prints its message and is exit 1. */
async function run(
  cwd: string,
  o: Scope,
  fn: (taskRoot: string, project: string | undefined) => Promise<number>,
) {
  const at = root(cwd, o);
  if (at === undefined) return 1;
  try {
    // The pack functions take no project for the workspace's layer.
    return await fn(at.taskRoot, at.project || undefined);
  } catch (e) {
    if (e instanceof Fail) {
      err(`flume: ${e.message}`);
      return 1;
    }
    throw e;
  }
}

/** The `flume pack` command. */
export function packCommand(): CommandUnknownOpts {
  const group = new Command("pack").description(
    "install, update, remove, list, enable and disable packs",
  );
  group
    .command("list")
    .description("list the installed packs, layer by layer, in merge order, disabled ones too")
    .option("--project <project>", "the workspace's packs and this project's, from any folder")
    .option("--all-projects", "the workspace's packs and every project's")
    .addHelpText("after", defaultHelp("the workspace's packs only"))
    .option(...NO_HEADER)
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => list(process.cwd(), o));
    });
  const project = ["--project <project>", "this project's packs, from any folder"] as const;
  const help = defaultHelp("the workspace", true);
  const force = ["--force", "do not ask for confirmation"] as const;
  group
    .command("install")
    .description(
      "install a pack from a git URL or a local folder, or --builtin; no path lists the packs",
    )
    .argument("[source]", "git URL or folder (with --builtin: the pack's name)")
    .argument("[path]", "the pack's path in the source")
    .option("--ref <ref>", "branch or tag (git sources)")
    .option("--builtin", "a pack shipped with flume")
    .option("--no-header", "with no path, print the rows without the header row")
    .option("--json", "with no path, print the list as JSON")
    .option(...project)
    .option(...WORKSPACE_OPTION)
    .addHelpText("after", help)
    .option(...force)
    .action(function (source, path, o) {
      // With no pack named it only lists the source's packs.
      const listing = (o.builtin ? source : path) === undefined;
      const scope: Scope = listing ? o : { ...o, changes: "--workspace" };
      return act(this, () =>
        run(process.cwd(), scope, (r, p) => install(r, source, path, { ...o, project: p })),
      );
    });
  group
    .command("update")
    .description("fetch an installed pack again and overwrite its folder")
    .argument("<name>", "the pack's local name")
    .option("--ref <ref>", "move to another branch or tag")
    .option(...project)
    .option(...WORKSPACE_OPTION)
    .addHelpText("after", help)
    .option(...force)
    .action(function (name, o) {
      return act(this, () =>
        run(process.cwd(), { ...o, changes: "--workspace" }, (r, p) =>
          update(r, name, { ...o, project: p }),
        ),
      );
    });
  group
    .command("remove")
    .description("delete an installed pack's folder and entry")
    .argument("<name>", "the pack's local name")
    .option(...project)
    .option(...WORKSPACE_OPTION)
    .addHelpText("after", help)
    .option(...force)
    .action(function (name, o) {
      return act(this, () =>
        run(process.cwd(), { ...o, changes: "--workspace" }, (r, p) =>
          remove(r, name, { ...o, project: p }),
        ),
      );
    });
  for (const on of [true, false]) {
    group
      .command(on ? "enable" : "disable")
      .description(`${on ? "turn on" : "turn off"} an installed pack and commit packs.yaml`)
      .argument("<name>", "the pack's local name")
      .option(...project)
      .option(...WORKSPACE_OPTION)
      .addHelpText("after", help)
      .action(function (name, o) {
        return act(this, () => toggle(process.cwd(), name, o, on));
      });
  }
  group.addHelpText("after", "\nFor what a pack is and how to write one, see flume help packs.\n");
  return group;
}
