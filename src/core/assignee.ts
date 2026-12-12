import { readEntry } from "./agents.ts";
import { deleteField, fields, setField, type TaskFile } from "./taskfile.ts";

/**
 * The name rule for an assignee: an agent name or human; non-empty and with no whitespace. Shared
 * by assign (update.ts) and create (store.ts), so both refuse the same names.
 */
export function checkAssigneeName(assignee: unknown): void {
  if (typeof assignee !== "string" || assignee.trim() === "" || /\s/.test(assignee))
    throw new Error("the assignee must be an agent name or human");
}

/**
 * Hold the task: set owner and assignee to the name (and clear asked_for), and agent too unless
 * the assignee is human. Shared by assign and create, so a new task reads the same as one
 * assigned afterwards.
 */
export function holdTask(file: TaskFile, assignee: string): void {
  setField(file, "owner", assignee);
  setField(file, "assignee", assignee);
  deleteField(file, "asked_for");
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

/** What the assignee is asked to give; "" when the task is not lent. A task is lent exactly when this is set. */
export function askedForOf(f: Record<string, unknown>): string {
  return typeof f.asked_for === "string" ? f.asked_for : "";
}

/**
 * Who is responsible for the task: the owner field; an older task with an assignee and no owner
 * reads as owned by its assignee, unless it is lent (then it has no owner).
 */
export function ownerOf(f: Record<string, unknown>): string {
  if (typeof f.owner === "string") return f.owner;
  if (askedForOf(f) !== "") return "";
  return typeof f.assignee === "string" ? f.assignee : "";
}

/** The asked-for rule (fl-jde4): trimmed, non-empty, one line, at most 40 characters. Returns the trimmed text. */
export function checkAskedFor(v: unknown): string {
  if (typeof v !== "string" || v.trim() === "") throw new Error("--for needs what is asked for");
  const t = v.trim();
  if (/[\r\n]/.test(t))
    throw new Error("what is asked for must be one line; put more in the details");
  if (t.length > 40)
    throw new Error(
      `what is asked for is ${t.length} characters; 40 is the most: put more in the details`,
    );
  return t;
}

/** Closing a lent task ends the loan: the assignee goes back to the owner (none when it has no owner). */
export function endLoan(file: TaskFile): void {
  const f = fields(file);
  if (askedForOf(f) === "") return;
  if (typeof f.owner === "string" && f.owner !== "") setField(file, "assignee", f.owner);
  else deleteField(file, "assignee");
  deleteField(file, "asked_for");
}
