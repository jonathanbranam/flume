// Handover notes (fl-b6z4): <flume-root>/agents/<agent>/handover.md, the latest note per agent.
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { parseDocument, stringify } from "yaml";
import { rel } from "./layout.ts";

export const AGENT_NAME_RE = /^[a-z0-9][a-z0-9-]*$/;

export interface Handover {
  agent: string;
  written: string;
  machine: string;
  /** "" until the note is read, then the time of the latest read. */
  read: string;
  body: string;
}

const STAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/;
const FRONT = /^---\r?\n([\s\S]*?\r?\n)?---(\r?\n|$)/;

/** The note's path relative to the tasks repo. */
export const handoverPath = (root: string, agent: string) =>
  rel(root, "agents", agent, "handover.md");

/** The note in `text`, or the reasons its front matter is bad. */
function parse(text: string, agent: string): Handover | string[] {
  const m = FRONT.exec(text);
  if (!m) return ["front matter missing"];
  const doc = parseDocument(m[1] ?? "", { schema: "failsafe" });
  const f = doc.errors.length > 0 ? null : (doc.toJS() as Record<string, unknown> | null);
  if (!f || typeof f !== "object" || Array.isArray(f)) return ["front matter not parsable"];
  const bad: string[] = [];
  const stamp = (v: unknown) =>
    typeof v === "string" && STAMP.test(v) && !Number.isNaN(Date.parse(v));
  if (f.agent !== agent) bad.push(`agent must be ${agent}, the folder name`);
  if (!stamp(f.written)) bad.push("written is not an ISO 8601 UTC timestamp");
  if (typeof f.machine !== "string" || f.machine === "") bad.push("machine missing");
  if (f.read !== "" && !stamp(f.read)) bad.push("read is not empty or an ISO 8601 UTC timestamp");
  if (bad.length > 0) return bad;
  return {
    agent,
    written: f.written as string,
    machine: f.machine as string,
    read: f.read as string,
    body: text.slice(m[0].length),
  };
}

export function formatHandover(n: Handover): string {
  const head = stringify({ agent: n.agent, written: n.written, machine: n.machine });
  const body = n.body.endsWith("\n") ? n.body : `${n.body}\n`;
  return `---\n${head}read:${n.read ? ` ${n.read}` : ""}\n---\n${body}`;
}

/** The agent's note, or undefined when there is none; throws when its front matter is bad. */
export function readHandover(root: string, agent: string): Handover | undefined {
  const path = handoverPath(root, agent);
  if (!existsSync(join(root, path))) return undefined;
  const r = parse(readFileSync(join(root, path), "utf8"), agent);
  if (Array.isArray(r)) throw new Error(`${path}: ${r.join("; ")}`);
  return r;
}

export function writeHandover(root: string, note: Handover): void {
  const file = join(root, handoverPath(root, note.agent));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, formatHandover(note));
}

/** One problem per bad front matter field of every note. */
export function checkHandovers(root: string): { path: string; message: string }[] {
  const dir = join(root, rel(root, "agents"));
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .sort()
    .flatMap((agent) => {
      const path = handoverPath(root, agent);
      if (!existsSync(join(root, path))) return [];
      const r = parse(readFileSync(join(root, path), "utf8"), agent);
      return Array.isArray(r) ? r.map((message) => ({ path, message })) : [];
    });
}
