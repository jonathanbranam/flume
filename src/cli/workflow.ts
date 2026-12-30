import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { configuredWorkflows, listWorkflows } from "../core/index.ts";
import { act } from "./program.ts";
import { currentProject, defaultHelp } from "./project-scope.ts";
import { findRoot } from "./root.ts";
import { printTable } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

interface ShowOptions {
  project?: string;
  json?: boolean;
  header?: boolean;
}

/** `flume workflow`: the workflows flume.yaml chooses and those there are to choose. */
function show(cwd: string, o: ShowOptions): number {
  const project = currentProject(cwd, o);
  try {
    const root = findRoot(cwd);
    const configured = configuredWorkflows(root, project);
    const available = listWorkflows(root, project);
    if (o.json) {
      out(JSON.stringify({ project: project || null, workflows: configured, available }));
      return 0;
    }
    const list = configured.default;
    const unknown = list
      .filter((n) => !available.some((w) => w.name === n))
      .map((name) => ({ name, description: "no such workflow (see flume check)" }));
    const choice = (n: string) => (n === list[0] ? "default" : list.includes(n) ? "listed" : "");
    printTable(
      ["NAME", "CHOICE", "DESCRIPTION"],
      [...available, ...unknown].map((w) => [w.name, choice(w.name), w.description]),
      o.header,
    );
    return 0;
  } catch (e) {
    err(`flume: ${(e as Error).message}`);
    return 1;
  }
}

/** The `flume workflow` command. */
export function workflowCommand(): CommandUnknownOpts {
  const group = new Command("workflow").description(
    "the workflows agents can follow, and which are chosen",
  );
  group
    .command("show", { isDefault: true })
    .description("print the chosen and the available workflows (flume workflow does the same)")
    .option("--project <project>", "this project's choice, from any folder")
    .addHelpText("after", defaultHelp())
    .addHelpText(
      "after",
      "\nflume.yaml chooses, for the workspace (workflows) or a project (projects.NAME.workflows):\n  workflows: { default: [standard, light] }   # the first is the default\nflume help layers says how to write a workflow.",
    )
    .option("--no-header", "print the rows without the header row")
    .option("--json", "print JSON")
    .action(function (o) {
      return act(this, () => show(process.cwd(), o));
    });
  return group;
}
