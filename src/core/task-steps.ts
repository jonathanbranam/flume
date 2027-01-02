// A task's step (fl-whhc): showing it, completing it, sending it back, and the human's move.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { type HolderChange, holdSentBack } from "./assignee.ts";
import { documentText } from "./documents.ts";
import { templateFor } from "./parts.ts";
import { lentText } from "./requests.ts";
import {
  chosenOf,
  firstStep,
  hasStarted,
  recordStart,
  type Step,
  startableSteps,
  stepInstructions,
  workflowFor,
  workflowSteps,
} from "./steps.ts";
import {
  listTaskFiles,
  parseOrThrow,
  resolveRef,
  resolveTask,
  TASK_YAML,
  type TaskEntry,
} from "./store.ts";
import { deleteField, fields, serializeTaskYaml, setField, type TaskFile } from "./taskfile.ts";
import { addComment, assigneeOf } from "./update.ts";
import {
  checkWorkflowName,
  lostWorkflow,
  type WorkflowFrom,
  workflowDoc,
  workflowNames,
} from "./workflows.ts";

/**
 * What a task's step asks for. All but id and state are empty once the task is done; step,
 * instructions and documents are empty for a workflow with no steps.
 */
export interface StepView {
  id: string;
  state: TaskEntry["state"];
  workflow: string;
  step: string;
  complete: string[];
  instructions: string;
  documents: { part: string; template: string }[];
}

/** The step with the workflow it is in, as whoever takes the task gets it. */
export interface TaskWorkflow extends StepView {
  /** The workflow's merged workflow.md for the task's project. */
  workflow_text: string;
  /** Why a task whose workflow has steps is at none of them; the step is then empty. */
  problem?: string;
}

export interface StepMove {
  entry: TaskEntry;
  /** The step the task was at; "" when it had none. */
  from: string;
  /** The step it is at now; "" when the task is done. */
  to: string;
  commented: boolean;
  /** Who has the task now, when sending it back changed that. */
  holder?: HolderChange;
}

const listed = (names: string[]) => (names.length === 0 ? "none" : names.join(", "));

interface Loaded {
  e: TaskEntry;
  file: TaskFile;
  id: string;
  project: string;
  workflow: string;
  steps: Step[];
  step: string;
  complete: string[];
}

const stored = (e: TaskEntry) => {
  const f = fields(parseOrThrow(e));
  const text = (k: string) => (typeof f[k] === "string" ? (f[k] as string) : "");
  return {
    kind: text("kind"),
    project: text("project"),
    started: hasStarted(f),
    workflow: text("workflow"),
    from: text("workflow_from"),
    chosen: chosenOf(f),
    step: text("step"),
    complete: Array.isArray(f.complete) ? f.complete.map(String) : [],
  };
};

type Stored = ReturnType<typeof stored>;

/** An open task that has a workflow; throws saying why it has none. */
function load(root: string, ref: string): Loaded {
  const e = resolveRef(listTaskFiles(root), ref);
  if (!e) throw new Error(`no task '${ref}'`);
  const id = e.nameId;
  const { kind, project, started, workflow, step, complete } = stored(e);
  if (kind === "epic") throw new Error(`task ${id} is an epic: an epic has no steps`);
  if (e.state === "resolved")
    throw new Error(`task ${id} is resolved: flume task reopen ${id} first`);
  if (!started)
    throw new Error(
      `task ${id} has no workflow yet. A task gets one when it is claimed or assigned: flume task claim ${id}`,
    );
  const names = workflowNames(root, project);
  if (!names.includes(workflow)) throw lostWorkflow(id, workflow, names);
  const steps = workflowSteps(root, project, workflow);
  return { e, file: parseOrThrow(e), id, project, workflow, steps, step, complete };
}

/** As load, for a command that ends or moves a step: the workflow must have steps. */
function loadStepped(root: string, ref: string): Loaded {
  const t = load(root, ref);
  if (t.steps.length === 0)
    throw new Error(
      `task ${t.id} follows workflow ${t.workflow}, which has no steps; when the work is done, close it: flume task close ${t.id}`,
    );
  return t;
}

/** The step the task is at; throws when it has none, or one its workflow no longer has. */
function current(t: Loaded): Step {
  const names = t.steps.map((s) => s.name);
  if (t.step === "")
    throw new Error(
      `task ${t.id} has no current step. Send it back to a complete step (${listed(t.complete.filter((n) => names.includes(n)))}) with flume task step back ${t.id} STEP --comment TEXT, or put it at any step with the human's approval: flume task step go ${t.id} STEP (an agent adds their words: --consent "TEXT")`,
    );
  const s = t.steps.find((x) => x.name === t.step);
  if (!s)
    throw new Error(
      `task ${t.id} is at step ${t.step}, which workflow ${t.workflow} does not have now. Its steps are ${listed(names)}; put the task at one with the human's approval: flume task step go ${t.id} STEP (an agent adds their words: --consent "TEXT")`,
    );
  return s;
}

function named(t: Loaded, name: string): Step {
  const s = t.steps.find((x) => x.name === name);
  if (!s)
    throw new Error(
      `workflow ${t.workflow} has no step '${name}'; its steps are ${listed(t.steps.map((x) => x.name))}`,
    );
  return s;
}

/** `step` of the task as it is read: its instructions, documents and their templates. */
function view(
  root: string,
  t: Pick<Loaded, "id" | "project" | "workflow">,
  step: Step,
  complete: string[],
): StepView {
  return {
    id: t.id,
    state: "open",
    workflow: t.workflow,
    step: step.name,
    complete,
    instructions: stepInstructions(root, t.project, t.workflow, step.name),
    documents: step.writes.map((part) => ({
      part,
      template: templateFor(root, t.project, part, t.workflow),
    })),
  };
}

/** The current step of a task whose workflow has steps. */
export function stepNow(root: string, ref: string): StepView {
  const t = loadStepped(root, ref);
  return view(root, t, current(t), t.complete);
}

/** A task's workflow and its current step; a task at no step still gives the workflow's text. */
export function taskStep(root: string, ref: string): TaskWorkflow {
  const t = load(root, ref);
  const workflow_text = documentText(root, t.project, workflowDoc(t.workflow));
  const none: TaskWorkflow = {
    id: t.id,
    state: "open",
    workflow: t.workflow,
    step: "",
    complete: t.complete,
    instructions: "",
    documents: [],
    workflow_text,
  };
  if (t.steps.length === 0) return none;
  let step: Step;
  try {
    step = current(t);
  } catch (e) {
    return { ...none, problem: (e as Error).message };
  }
  return { ...view(root, t, step, t.complete), workflow_text };
}

/** The steps of the task left to do; [] for one with no steps. */
function stepsLeft(root: string, { kind, project, started, workflow, complete }: Stored): string[] {
  if (kind === "epic" || !started) return [];
  return workflowSteps(root, project, workflow)
    .map((s) => s.name)
    .filter((n) => !complete.includes(n));
}

/** The human's words, "" for none; an agent (`actor` set) that gives none is refused. */
function consented(
  consent: string | undefined,
  actor: string | undefined,
  refusal: () => Error,
): string {
  const text = (consent ?? "").trimEnd();
  if (text === "" && actor !== undefined) throw refusal();
  return text;
}

/** An agent closes a task as done with steps left, and without the human's words. */
export class StepsLeft extends Error {}

/**
 * Whether a task may be closed as done: returns the comment to add, "" for none, or throws the
 * refusal (StepsLeft when only the consent is missing). Only an agent needs the human's words.
 */
export function closeComment(
  root: string,
  e: TaskEntry,
  o: { consent?: string; actor?: string },
): string {
  // The human can close a task whose workflow is gone or broken, so it is not read for them.
  if (o.consent === undefined && o.actor === undefined) return "";
  const id = e.nameId;
  const t = stored(e);
  const names = workflowNames(root, t.project);
  const lost = t.kind !== "epic" && t.started && !names.includes(t.workflow);
  const left = lost ? [] : stepsLeft(root, t);
  if (!lost && left.length === 0) {
    if (o.consent === undefined) return "";
    throw new Error(
      `task ${id} has no steps left to do: closing it needs no consent. Leave out --consent`,
    );
  }
  const how = `Once the human has approved closing it like this, record their words: flume task close ${id} --consent "TEXT"`;
  const text = consented(o.consent, o.actor, () =>
    lost
      ? new Error(`${lostWorkflow(id, t.workflow, names).message}. ${how}`)
      : new StepsLeft(
          `an agent cannot close task ${id} as done with steps left to do: ${left.join(", ")}. End your step with flume task step complete ${id} --comment TEXT (the last one closes the task), or drop it: flume task close ${id} --dropped REASON. ${how}`,
        ),
  );
  if (text === "") return "";
  const which = lost
    ? `not known, as its project does not have workflow ${t.workflow}`
    : left.join(", ");
  // The answer to a request says what it was about; closing ends the loan, and its fields go.
  const lent = assigneeOf(e) === "human" ? lentText(root, e) : "";
  const line = `Closed as done, with the human's consent. Steps left: ${which}.`;
  return `${lent === "" ? line : `${line} ${lent}`}\n\n${text}`;
}

function save(root: string, t: Loaded, step: string, complete: string[]): void {
  if (step === "") deleteField(t.file, "step");
  else setField(t.file, "step", step);
  if (complete.length === 0) deleteField(t.file, "complete");
  else setField(t.file, "complete", complete);
  writeFileSync(join(root, t.e.path, TASK_YAML), serializeTaskYaml(t.file));
}

/** An agent (`actor` set) must say what it did; the human may leave it out. */
function said(comment: unknown, actor: string | undefined, id: string): string {
  const text = typeof comment === "string" ? comment.trimEnd() : "";
  if (text.trim() === "" && actor !== undefined)
    throw new Error(
      `an agent ending a step of task ${id} must say what it did: add --comment TEXT (nothing was changed)`,
    );
  return text.trim() === "" ? "" : text;
}

/** The comment of an ended step: flume's line first, then what was said. */
function note(root: string, id: string, line: string, text: string, author: string): void {
  addComment(root, id, text === "" ? line : `${line}\n\n${text}`, author);
}

const reload = (root: string, id: string) => resolveRef(listTaskFiles(root), id) as TaskEntry;

/**
 * End the current step as complete. The task goes to `next`, or to the first step in the file that
 * can start; with no step left to do it is closed as done.
 */
export function completeStep(
  root: string,
  ref: string,
  o: { comment?: unknown; next?: string; actor?: string; author: string },
): StepMove {
  const t = loadStepped(root, ref);
  const text = said(o.comment, o.actor, t.id);
  const from = current(t).name;
  const complete = [...t.complete.filter((n) => n !== from), from];
  const left = t.steps.filter((s) => !complete.includes(s.name));
  const can = startableSteps(t.steps, complete);
  const canText = listed(can.map((s) => s.name));
  let to: Step | undefined;
  if (o.next !== undefined) {
    const want = named(t, o.next);
    const waits = want.needs.filter((n) => !complete.includes(n));
    if (complete.includes(want.name))
      throw new Error(`step ${want.name} is complete already. Steps that can start: ${canText}`);
    if (waits.length > 0)
      throw new Error(
        `step ${want.name} cannot start: it waits for ${waits.join(", ")}. Steps that can start: ${canText}`,
      );
    to = want;
  } else to = can[0];
  if (!to && left.length > 0)
    throw new Error(`no step of workflow ${t.workflow} can start; run flume check`);
  // Read the next step's files before writing, so that a broken one changes nothing.
  if (to) view(root, t, to, complete);
  note(
    root,
    t.id,
    `Step ${from}: complete. ${to ? `Next: ${to.name}.` : "The task is done."}`,
    text,
    o.author,
  );
  save(root, t, to?.name ?? "", complete);
  const entry = to ? reload(root, t.id) : resolveTask(root, t.id);
  return { entry, from, to: to?.name ?? "", commented: true };
}

/** The names of `step` and of every step that depends on it, directly or not. */
function dependents(steps: Step[], step: string): Set<string> {
  const out = new Set([step]);
  for (let size = 0; size < out.size; ) {
    size = out.size;
    for (const s of steps) if (s.needs.some((n) => out.has(n))) out.add(s.name);
  }
  return out;
}

/** The names of every step that `step` depends on, directly or not. */
function ancestors(steps: Step[], step: Step): Set<string> {
  const out = new Set(step.needs);
  for (const n of out) for (const m of steps.find((s) => s.name === n)?.needs ?? []) out.add(m);
  return out;
}

/** Send the task back to a complete step; it and what depends on it are to be done again. */
export function sendBack(
  root: string,
  ref: string,
  step: string,
  o: { comment?: unknown; actor?: string; author: string },
): StepMove {
  const t = loadStepped(root, ref);
  const text = said(o.comment, o.actor, t.id);
  const to = named(t, step);
  const done = t.complete.filter((n) => t.steps.some((s) => s.name === n));
  if (!done.includes(to.name))
    throw new Error(
      `task ${t.id} can be sent back only to a complete step, and ${to.name} is not one. Steps that can be chosen: ${listed(done)}`,
    );
  const from = t.step;
  const again = dependents(t.steps, to.name);
  const complete = t.complete.filter((n) => !again.has(n));
  view(root, t, to, complete);
  const holder = holdSentBack(t.file, o.actor, `task ${t.id}`);
  const ended = from === "" ? "Task reopened" : `Step ${from}`;
  const line = `${ended}: sent back. Next: ${to.name}.${holder ? ` ${holder.text}` : ""}`;
  note(root, t.id, line, text, o.author);
  save(root, t, to.name, complete);
  return { entry: reload(root, t.id), from, to: to.name, commented: true, holder };
}

/**
 * Put the task at any step; what that step depends on counts as complete. An agent (`actor` set)
 * may do it only with the human's words as `consent`. Every check runs before anything is written.
 */
export function goStep(
  root: string,
  ref: string,
  step: string,
  o: { consent?: string; actor?: string; author: string },
): StepMove {
  const t = loadStepped(root, ref);
  const to = named(t, step);
  const text = consented(
    o.consent,
    o.actor,
    () =>
      new Error(
        `task ${t.id} is put at any step only with the human's approval. Once they have approved it, record their words: flume task step go ${t.id} ${to.name} --consent "TEXT". To end your step, use flume task step complete or flume task step back`,
      ),
  );
  const again = dependents(t.steps, to.name);
  const complete = t.complete.filter((n) => !again.has(n));
  const before = ancestors(t.steps, to);
  for (const { name } of t.steps)
    if (before.has(name) && !complete.includes(name)) complete.push(name);
  view(root, t, to, complete);
  if (text !== "") {
    const was = `${t.step || "none"}${t.complete.length === 0 ? "" : ` (complete: ${t.complete.join(", ")})`}`;
    const line = `Step changed from ${was} to ${to.name}, with the human's consent.`;
    note(root, t.id, line, text, o.author);
  }
  save(root, t, to.name, complete);
  return { entry: reload(root, t.id), from: t.step, to: to.name, commented: text !== "" };
}

/** The workflow a task follows, or will once it starts. */
export interface Follows {
  workflow: string;
  from: WorkflowFrom | "";
  started: boolean;
  /** Why the workflow cannot be worked out; workflow and from are then empty. */
  problem?: string;
}

/** What the task follows; null for an epic and for a task closed before it started. */
export function taskFollows(root: string, e: TaskEntry): Follows | null {
  const { kind, project, started, workflow, from, chosen } = stored(e);
  if (kind === "epic" || (e.state === "resolved" && !started)) return null;
  if (started)
    return { workflow, from: from === "task" || from === "kind" ? from : "default", started };
  try {
    const w = workflowFor(root, { id: e.nameId, project, kind, chosen });
    return w ? { ...w, started } : null;
  } catch (err) {
    // Whatever is wrong with flume.yaml, the task itself can still be read.
    return { workflow: "", from: "", started, problem: (err as Error).message };
  }
}

export interface WorkflowChange {
  entry: TaskEntry;
  /** False when the task had this choice already; nothing was written. */
  changed: boolean;
  /** The workflow chosen or followed before and now; "" for none. */
  from: string;
  to: string;
  /** The step a started task was put at; "" when there is none. */
  step: string;
  commented: boolean;
}

/**
 * Choose the workflow `name` for a task that has not started ("" removes the choice), or change the
 * one a started task follows, which puts it at the first step. An agent (`actor` set) may do the
 * latter only with the human's words as `consent`. Every check runs before anything is written.
 */
export function setWorkflow(
  root: string,
  ref: string,
  name: string,
  o: { consent?: string; actor?: string; author: string },
): WorkflowChange {
  const e = resolveRef(listTaskFiles(root), ref);
  if (!e) throw new Error(`no task '${ref}'`);
  const id = e.nameId;
  const t = stored(e);
  if (t.kind === "epic") throw new Error(`task ${id} is an epic: an epic has no workflow`);
  if (e.state === "resolved")
    throw new Error(`task ${id} is resolved: flume task reopen ${id} first`);
  if (name !== "") checkWorkflowName(root, t.project, name);
  const file = parseOrThrow(e);
  const write = () => writeFileSync(join(root, e.path, TASK_YAML), serializeTaskYaml(file));
  if (!t.started) {
    if (o.consent !== undefined)
      throw new Error(
        `task ${id} has not started: choosing its workflow needs no consent. Leave out --consent`,
      );
    const same = { entry: e, from: t.chosen, to: name, step: "", commented: false };
    if (name === t.chosen) return { ...same, changed: false };
    if (name === "") deleteField(file, "chosen_workflow");
    else setField(file, "chosen_workflow", name);
    write();
    return { ...same, entry: reload(root, id), changed: true };
  }
  if (name === "")
    throw new Error(
      `task ${id} has started, so it must follow a workflow: name one of ${workflowNames(root, t.project).join(", ")}`,
    );
  if (name === t.workflow) throw new Error(`task ${id} follows workflow ${name} already`);
  const text = consented(
    o.consent,
    o.actor,
    () =>
      new Error(
        `task ${id} has started: its workflow changes only with the human's approval. Once they have approved it, record their words: flume task update ${id} workflow ${name} --consent "TEXT"`,
      ),
  );
  // Read the new workflow's files before writing, so that a broken one changes nothing.
  documentText(root, t.project, workflowDoc(name));
  const first = firstStep(root, t.project, name);
  if (first) view(root, { id, project: t.project, workflow: name }, first, []);
  const step = first?.name ?? "";
  if (text !== "") {
    const was = [
      ...(t.step === "" ? [] : [`step ${t.step}`]),
      ...(t.complete.length === 0 ? [] : [`complete: ${t.complete.join(", ")}`]),
    ].join("; ");
    note(
      root,
      id,
      `Workflow changed from ${t.workflow}${was === "" ? "" : ` (${was})`} to ${name}, with the human's consent.${first ? ` Next: ${step}.` : ""}`,
      text,
      o.author,
    );
  }
  recordStart(file, { workflow: name, from: "task", step });
  write();
  const entry = reload(root, id);
  return { entry, changed: true, from: t.workflow, to: name, step, commented: text !== "" };
}
