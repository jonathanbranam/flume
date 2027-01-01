import { Command, type CommandUnknownOpts } from "@commander-js/extra-typings";
import { configuredWorkflows, listWorkflows } from "../core/index.ts";
import { workflowSteps } from "../core/steps.ts";
import { workflowNames } from "../core/workflows.ts";
import { act } from "./program.ts";
import { currentProject, defaultHelp } from "./project-scope.ts";
import { findRoot } from "./root.ts";
import { type Doc, showLayers } from "./show-layers.ts";
import { printTable } from "./table.ts";

const err = (s: string) => process.stderr.write(`${s}\n`);
const out = (s: string) => process.stdout.write(`${s}\n`);

interface ShowOptions {
  project?: string;
  json?: boolean;
  header?: boolean;
  step?: string;
  template?: string;
}

/** `flume workflow show NAME`: its merged text, or one step's instructions or one template. */
function showOne(cwd: string, name: string | undefined, o: ShowOptions): number {
  const refuse = (why: string) => {
    err(`flume: ${why}`);
    return 1;
  };
  if (name === undefined) return refuse("--step and --template need the name of a workflow");
  if (o.step !== undefined && o.template !== undefined)
    return refuse("use --step or --template, not both");
  const project = currentProject(cwd, o);
  try {
    const root = findRoot(cwd);
    const names = workflowNames(root, project);
    if (!names.includes(name))
      return refuse(`no workflow named '${name}'; the workflows are ${names.join(", ")}`);
    if (o.step !== undefined) {
      const steps = workflowSteps(root, project, name).map((s) => s.name);
      if (!steps.includes(o.step))
        return refuse(
          `workflow ${name} has no step '${o.step}'; ${steps.length > 0 ? `its steps are ${steps.join(", ")}` : "it has no steps"}`,
        );
    }
  } catch (e) {
    return refuse((e as Error).message);
  }
  const doc: Doc =
    o.step !== undefined
      ? { key: "step", target: "step", arg: o.step, workflow: name }
      : o.template !== undefined
        ? { key: "template", target: "template", arg: o.template, workflow: name }
        : { key: "workflow", target: "workflow", workflow: name };
  return showLayers([doc], { project, json: o.json });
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
    const kinds = Object.entries(configured.kinds);
    const unknown = [...new Set([...list, ...kinds.map(([, name]) => name)])]
      .filter((n) => !available.some((w) => w.name === n))
      .map((name) => ({ name, description: "no such workflow (see flume check)" }));
    const choice = (n: string) => (n === list[0] ? "default" : list.includes(n) ? "listed" : "");
    const kindsOf = (n: string) =>
      kinds
        .filter(([, name]) => name === n)
        .map(([kind]) => kind)
        .join(", ");
    printTable(
      // The KINDS column is there only when a kind has a workflow.
      ["NAME", "CHOICE", ...(kinds.length > 0 ? ["KINDS"] : []), "DESCRIPTION"],
      [...available, ...unknown].map((w) => [
        w.name,
        choice(w.name),
        ...(kinds.length > 0 ? [kindsOf(w.name)] : []),
        w.description,
      ]),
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
    .description(
      "print the chosen and the available workflows (flume workflow does the same); with a name, that workflow's text",
    )
    .argument("[name]", "print this workflow's merged text, with the file each section came from")
    .option("--step <step>", "with a name: only this step's instructions")
    .option("--template <part>", "with a name: only the template it uses for this part")
    .option("--project <project>", "this project's choice and files, from any folder")
    .addHelpText("after", defaultHelp())
    .addHelpText(
      "after",
      "\nflume.yaml chooses, for the workspace (workflows) or a project (projects.NAME.workflows):\n  workflows: { default: [standard, light] }   # the first is the default\n  workflows: { kinds: { bug: light } }         # the workflow for one kind of task\nflume help layers says how to write a workflow.\n\nWith a name, this is for writing and checking workflows: an agent gets its workflow with its task\n(flume task claim ID).",
    )
    .option("--no-header", "print the rows without the header row")
    .option("--json", "print JSON")
    .action(function (name, o) {
      const one = name !== undefined || o.step !== undefined || o.template !== undefined;
      return act(this, () => (one ? showOne(process.cwd(), name, o) : show(process.cwd(), o)));
    });
  return group;
}
