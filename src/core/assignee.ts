import { readEntry } from "./agents.ts";
import { setField, type TaskFile } from "./taskfile.ts";

/**
 * The name rule for an assignee: an agent name or human; non-empty and with no whitespace. Shared
 * by assign (update.ts) and create (store.ts), so both refuse the same names.
 */
export function checkAssigneeName(assignee: unknown): void {
  if (typeof assignee !== "string" || assignee.trim() === "" || /\s/.test(assignee))
    throw new Error("the assignee must be an agent name or human");
}

/**
 * Hold the task: set assignee, and agent too unless the assignee is human. Shared by assign and
 * create, so a new task reads the same as one assigned afterwards.
 */
export function holdTask(file: TaskFile, assignee: string): void {
  setField(file, "assignee", assignee);
  if (assignee !== "human") setField(file, "agent", assignee);
}

/**
 * fl-k52d: an agent with a registered entry takes only its own project's tasks (and workspace
 * tasks); an agent with no project takes only workspace tasks. An actor with no entry (an unnamed
 * Claude Code agent) has no registered project, so it is not checked. No override. `taskProject`
 * is the task's project ("" for none); `label` names the task in the message.
 */
export function refuseOtherProject(taskProject: string, label: string, actor: string): void {
  const entry = readEntry(actor);
  if (!entry) return;
  if (taskProject === "") return;
  const mine = entry.project ?? "";
  if (taskProject === mine) return;
  throw new Error(
    `${label} is in project ${taskProject}, but agent ${actor} is ${
      mine === "" ? "not in a project" : `in project ${mine}`
    }: an agent works only its own project's tasks. Start an agent in ${taskProject} (flume agent --project ${taskProject})`,
  );
}
