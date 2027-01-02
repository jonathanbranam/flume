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

/** The fields of a loan: what is asked for, and the request (requests.ts). They go together. */
export const LOAN_FIELDS = [
  "asked_for",
  "asked_by",
  "asked_at",
  "asked_question",
  "asked_document",
  "asked_headings",
  "asked_sha256",
] as const;

/** Remove every field of a loan, however it ends. */
export function clearLoan(file: TaskFile): void {
  for (const k of LOAN_FIELDS) deleteField(file, k);
}

/**
 * Hold the task: set owner and assignee to the name (and end a loan), and agent too unless
 * the assignee is human. Shared by assign and create, so a new task reads the same as one
 * assigned afterwards.
 */
export function holdTask(file: TaskFile, assignee: string): void {
  setField(file, "owner", assignee);
  setField(file, "assignee", assignee);
  clearLoan(file);
  if (assignee !== "human") setField(file, "agent", assignee);
}

/** A change of who has a task, and the sentence that says it. */
export interface HolderChange {
  field: "assignee" | "owner";
  from: string;
  to: string;
  text: string;
}

/**
 * i-3abe: an agent (`sender`, undefined for the human) that sends back a task another agent has
 * holds it from then on, also when that agent had it on loan. A task the human owns stays as it
 * is, lent or not; an agent's task lent to the human only gets the sender as its owner. Changes the
 * file and returns what changed, or undefined when nothing did; throws, with the file as it was,
 * for a task of another project.
 */
export function holdSentBack(
  file: TaskFile,
  sender: string | undefined,
  label: string,
): HolderChange | undefined {
  const f = fields(file);
  const has = typeof f.assignee === "string" ? f.assignee : "";
  if (sender === undefined || has === "" || has === sender) return undefined;
  const from = ownerOf(f);
  if (from === "human") return undefined;
  const lentFor = askedForOf(f);
  if (has === "human" && (lentFor === "" || from === sender)) return undefined;
  refuseOtherProject(typeof f.project === "string" ? f.project : "", label, sender);
  if (has !== "human") {
    holdTask(file, sender);
    const text = `Held by ${sender}, no longer by ${has}.`;
    return { field: "assignee", from: has, to: sender, text };
  }
  setField(file, "owner", sender);
  setField(file, "agent", sender);
  const text = `Owned by ${sender}${from === "" ? "" : `, no longer by ${from}`}; still lent to human for ${lentFor}.`;
  return { field: "owner", from, to: sender, text };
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

/** Who is responsible for the task: the owner field, "" when nobody. */
export function ownerOf(f: Record<string, unknown>): string {
  return typeof f.owner === "string" ? f.owner : "";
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

/** End the loan, as when the task is returned or closed: the assignee goes back to the owner (none when it has no owner). */
export function endLoan(file: TaskFile): void {
  const f = fields(file);
  if (askedForOf(f) === "") return;
  if (typeof f.owner === "string" && f.owner !== "") setField(file, "assignee", f.owner);
  else deleteField(file, "assignee");
  clearLoan(file);
}
