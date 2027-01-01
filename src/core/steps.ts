// The steps a workflow declares in workflows/NAME/workflow.yaml, and their instructions (fl-fa59).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";
import { documentFiles, documentText, listFiles, projectNames, SHIPPED_DIR } from "./documents.ts";
import { BrokenLayers } from "./layers.ts";
import { flumeRoot, rel } from "./layout.ts";
import { chainFolders } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";
import { deleteField, setField, type TaskFile } from "./taskfile.ts";
import { lostWorkflow, type WorkflowFrom, workflowForKind, workflowNames } from "./workflows.ts";

export interface Step {
  name: string;
  /** The steps immediately before it, which must be complete for it to start. */
  needs: string[];
  /** The parts it writes. */
  writes: string[];
}

const stepsDoc = (workflow: string) => `workflows/${workflow}/workflow.yaml`;
/** The instructions of a step of `workflow`. */
export const instructionsDoc = (workflow: string, step: string) =>
  `workflows/${workflow}/instructions/${step}.md`;

/** A workflow.yaml that is not of the form. */
export class BrokenSteps extends BrokenLayers {
  readonly file: string;
  readonly problem: string;
  constructor(file: string, problem: string) {
    super([]);
    this.message = `${file}: ${problem}`;
    this.file = file;
    this.problem = problem;
  }
}

const names = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" && SEGMENT_RE.test(x));

/** The steps one file declares, in its order; undefined when it has no `steps` key. */
function parseSteps(file: string, text: string): Step[] | undefined {
  const bad = (problem: string) => new BrokenSteps(file, problem);
  const doc = parseDocument(text, { schema: "failsafe" });
  if (doc.errors[0]) throw bad(`not YAML: ${doc.errors[0].message.split("\n")[0]}`);
  // Maps keep the file's order, also for step names that look like numbers.
  const top: unknown = doc.toJS({ mapAsMap: true });
  if (top === null || top === "") return undefined;
  if (!(top instanceof Map)) throw bad("must hold the key steps");
  for (const key of top.keys())
    if (key !== "steps") throw bad(`unknown key ${key}; the key is steps`);
  if (!top.has("steps")) return undefined;
  const steps: unknown = top.get("steps");
  if (steps === "" || steps === null) return [];
  if (!(steps instanceof Map)) throw bad("steps must be a map from step name to needs and writes");
  return [...steps].map(([name, value]) => {
    if (!SEGMENT_RE.test(String(name))) throw bad(`step '${name}' is not a plain name`);
    const step: Step = { name: String(name), needs: [], writes: [] };
    if (value === "" || value === null) return step;
    if (!(value instanceof Map)) throw bad(`step ${name} must hold needs or writes`);
    for (const [key, list] of value) {
      if (key !== "needs" && key !== "writes")
        throw bad(`step ${name}: unknown key ${key}; the keys are needs and writes`);
      if (!names(list)) throw bad(`step ${name}: ${key} must be a list of names, such as [plan]`);
      step[key as "needs" | "writes"] = list;
    }
    return step;
  });
}

/**
 * The steps that apply, the file that declares them and that file's place in the chain (-1 when
 * no layer declares any): the highest layer with a `steps` key replaces the whole map.
 */
function declared(root: string, project: string, workflow: string) {
  let out = { steps: [] as Step[], file: "", level: -1 };
  const chain = [
    SHIPPED_DIR,
    ...chainFolders(root, project).map((f) => join(flumeRoot(root), f)),
  ].map((dir) => join(dir, stepsDoc(workflow)));
  for (const f of documentFiles(root, project, stepsDoc(workflow))) {
    const steps = parseSteps(f.file, readFileSync(f.path, "utf8"));
    if (steps) out = { steps, file: f.file, level: chain.indexOf(f.path) };
  }
  return out;
}

/**
 * The steps of `workflow` for `project` ("" for the workspace), in the file's order; [] for a
 * workflow that is text only. Throws BrokenSteps.
 */
export function workflowSteps(root: string, project: string, workflow: string): Step[] {
  return declared(root, project, workflow).steps;
}

/** The steps not complete whose needs all are, in the file's order. */
export function startableSteps(steps: Step[], complete: Iterable<string>): Step[] {
  const done = new Set(complete);
  return steps.filter((s) => !done.has(s.name) && s.needs.every((n) => done.has(n)));
}

/** The merged instructions of a step, as Markdown. Throws BrokenLayers. */
export function stepInstructions(
  root: string,
  project: string,
  workflow: string,
  step: string,
): string {
  return documentText(root, project, instructionsDoc(workflow, step));
}

/** The first step of `workflow` in the file that needs none; undefined when it has no steps. */
export function firstStep(root: string, project: string, workflow: string): Step | undefined {
  const steps = workflowSteps(root, project, workflow);
  const first = startableSteps(steps, [])[0];
  if (!first && steps.length > 0)
    throw new BrokenSteps(stepsDoc(workflow), "no step can start; run flume check");
  return first;
}

/** How a task starts: its workflow, what that came from, and its first step, "" when it has none. */
export interface Start {
  workflow: string;
  from: WorkflowFrom;
  step: string;
}

export interface Unstarted {
  id: string;
  project: string;
  kind: string;
  /** The workflow chosen for the task; "" when none is. */
  chosen: string;
}

/** The workflow a task that has not started would follow; undefined for an epic. */
export function workflowFor(
  root: string,
  t: Unstarted,
): { workflow: string; from: WorkflowFrom } | undefined {
  if (t.kind === "epic") return undefined;
  if (t.chosen === "") return workflowForKind(root, t.project, t.kind);
  const names = workflowNames(root, t.project);
  if (!names.includes(t.chosen)) throw lostWorkflow(t.id, t.chosen, names);
  return { workflow: t.chosen, from: "task" };
}

/** What a task gets when it is first held; undefined for an epic. Throws when it cannot start. */
export function startOf(root: string, t: Unstarted): Start | undefined {
  const w = workflowFor(root, t);
  return w && { ...w, step: firstStep(root, t.project, w.workflow)?.name ?? "" };
}

/** Put the task at the start of a workflow, with no step complete. */
export function recordStart(file: TaskFile, start: Start): void {
  setField(file, "workflow", start.workflow);
  if (start.from === "default") deleteField(file, "workflow_from");
  else setField(file, "workflow_from", start.from);
  if (start.step === "") deleteField(file, "step");
  else setField(file, "step", start.step);
  deleteField(file, "complete");
  deleteField(file, "chosen_workflow");
}

/** The workflow chosen for a task that has not started; "" when none is. */
export const chosenOf = (f: Record<string, unknown>): string =>
  typeof f.chosen_workflow === "string" ? f.chosen_workflow : "";

/** Whether a task with these fields has started: it records the workflow it follows. */
export const hasStarted = (f: Record<string, unknown>): boolean =>
  typeof f.workflow === "string" && f.workflow !== "";

/** Each circle of steps that need each other, as their names in the file's order. */
function circles(steps: Step[]): string[][] {
  const byName = new Map(steps.map((s) => [s.name, s]));
  const reach = (from: string) => {
    const seen = new Set<string>();
    const stack = [...(byName.get(from)?.needs ?? [])];
    while (stack.length > 0) {
      const n = stack.pop() as string;
      if (seen.has(n)) continue;
      seen.add(n);
      stack.push(...(byName.get(n)?.needs ?? []));
    }
    return seen;
  };
  const reached = new Map(steps.map((s) => [s.name, reach(s.name)]));
  const found = new Map<string, string[]>();
  for (const { name } of steps) {
    if (!reached.get(name)?.has(name)) continue;
    const circle = steps
      .map((s) => s.name)
      .filter((o) => reached.get(name)?.has(o) && reached.get(o)?.has(name));
    found.set(circle.join(), circle);
  }
  return [...found.values()];
}

/** The mistakes in the steps and instructions of every workflow of the workspace and projects. */
export function checkSteps(root: string): { path: string; message: string }[] {
  const out = new Map<string, { path: string; message: string }>();
  const add = (path: string, message: string) => out.set(`${path}\n${message}`, { path, message });
  // Instructions files some workflow has a step for, and those one has none for.
  const used = new Set<string>();
  const unused = new Map<string, string>();
  for (const project of ["", ...projectNames(root)]) {
    const folders = chainFolders(root, project);
    for (const workflow of workflowNames(root, project)) {
      let found: ReturnType<typeof declared>;
      try {
        found = declared(root, project, workflow);
      } catch (e) {
        if (!(e instanceof BrokenSteps)) throw e;
        add(e.file, e.problem);
        continue;
      }
      const { steps, file, level } = found;
      const have = new Set(steps.map((s) => s.name));
      for (const s of steps) {
        for (const n of s.needs)
          if (!have.has(n))
            add(file, `step ${s.name} needs ${n}, which is not a step of the workflow`);
        const doc = instructionsDoc(workflow, s.name);
        if (documentFiles(root, project, doc).length === 0)
          add(file, `step ${s.name} has no instructions (write ${doc} beside it)`);
      }
      for (const c of circles(steps))
        add(
          file,
          c.length === 1
            ? `step ${c[0]} needs itself`
            : `steps ${c.join(", ")} need each other in a circle`,
        );
      // Level 0 is the base, which is not checked; a folder's level is its place in the chain + 1.
      folders.forEach((folder, i) => {
        const dir = join(flumeRoot(root), folder, `workflows/${workflow}/instructions`);
        for (const f of listFiles(dir)) {
          const step = f.slice(0, -3);
          if (!f.endsWith(".md") || !SEGMENT_RE.test(f)) continue;
          const path = rel(root, folder, instructionsDoc(workflow, step));
          if (have.has(step)) used.add(path);
          else if (i + 1 >= level)
            unused.set(path, `workflow ${workflow} has no step ${step} for these instructions`);
        }
      });
    }
  }
  for (const [path, message] of unused) if (!used.has(path)) add(path, message);
  return [...out.values()];
}
