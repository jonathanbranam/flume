// A request: what the one a task is lent to is asked for, and what to look at. It is worked out from
// the task's folder each time it is read; only what was true at the ask is recorded, in task.yaml.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { askedForOf, LOAN_FIELDS } from "./assignee.ts";
import { headings } from "./headings.ts";
import { openTasksWith, parseOrThrow, type TaskEntry } from "./store.ts";
import { fields } from "./taskfile.ts";

/** What a lent task asks for. The keys are those of the task object of the API. */
export interface TaskRequest {
  asked_for: string;
  /** Whether it asks for approval, so that its answer is one of ANSWERS. */
  approval: boolean;
  /** Who asked, and when (UTC); "" for a request from before these were recorded. */
  by: string;
  since: string;
  question: string;
  /** The document (a part) it is about, "" for none, and the headings to look at. */
  document: string;
  headings: string[];
  /** Whether the document is another than when it was asked about. */
  change: "" | "changed" | "removed";
  /** Those of `headings` that the document no longer has. */
  missing_headings: string[];
  /** Where the human opens it. */
  url: string;
}

/** What an answer to a request for approval can be, and how texts say it. */
export const ANSWERS = {
  approved: "approved",
  "approved-with-comments": "approved with comments",
  comments: "not approved, comments only",
} as const;
export type Answer = keyof typeof ANSWERS;
export const isAnswer = (v: unknown): v is Answer =>
  typeof v === "string" && Object.hasOwn(ANSWERS, v);

/**
 * Whether what is asked for is an approval. A word that flume does not know counts as one: at worst
 * an answer is then recorded as not approved, never the reverse.
 */
const asksApproval = (askedFor: string) => !["input", "action"].includes(askedFor.toLowerCase());

/** The SHA-256 of a file's bytes, in hex. */
export const fileHash = (file: string): string =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

const plain = (words: string): string => words.trim().toLowerCase();

/** The heading of `text` with these words: as it stands there, or why there is not exactly one. */
export function findHeading(
  text: string,
  words: string,
): { heading: string } | { problem: "none" | "several" } {
  const wanted = plain(words);
  const [first, ...more] = headings(text).filter(
    (h) => h.words !== "" && plain(h.words) === wanted,
  );
  if (!first) return { problem: "none" };
  return more.length > 0 ? { problem: "several" } : { heading: first.words };
}

// Characters of no script: one stands for an escaped underscore, one marks where code was.
const UNDERSCORE = "\uE000";
const CODE = "\uE001";

/**
 * A heading's words as the page shows them. Only what would change the anchor is worked out: the
 * anchor leaves out all punctuation but - and _ anyway.
 */
function shownWords(words: string): string {
  const code: string[] = [];
  return words
    .replace(
      /(`+)([^`]+)\1/g,
      (_, _ticks, inner: string) => `${CODE}${code.push(inner) - 1}${CODE}`,
    )
    .replace(/\\([!-/:-@[-`{-~])/g, (_, c) => (c === "_" ? UNDERSCORE : c === "-" ? "-" : ""))
    .replace(/&(amp|lt|gt|quot);/g, "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^[\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[\[[^[\]|]+\|([^[\]]+)\]\]/g, (_, label: string) => label.trim())
    .replace(/(?<![\p{L}\p{N}_])(_{1,3})(?=[^\s_])(.*?[^\s_])\1(?![\p{L}\p{N}_])/gu, "$2")
    .replaceAll(UNDERSCORE, "_")
    .replace(new RegExp(`${CODE}(\\d+)${CODE}`, "g"), (_, i) => code[Number(i)] as string);
}

/** The anchor of each heading of `text`, in order, by the rule of the UI (ui/src/plugins.ts). */
export function headingAnchors(text: string): { words: string; anchor: string }[] {
  const used = new Set<string>();
  return headings(text).map(({ words }) => {
    const slug =
      shownWords(words)
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s_-]/gu, "")
        .replace(/\s/g, "-") || "section";
    let anchor = slug;
    for (let n = 1; used.has(anchor); n++) anchor = `${slug}-${n}`;
    used.add(anchor);
    return { words, anchor };
  });
}

/**
 * A task's document: its path in the flume root, whether it is there, and its text, undefined when
 * there is none or it cannot be read.
 */
function documentOf(root: string, e: TaskEntry, document: string) {
  const path = `${e.path}/${document}.md`;
  const file = join(root, path);
  let text: string | undefined;
  try {
    text = readFileSync(file, "utf8");
  } catch {}
  return { path, file, there: text !== undefined || existsSync(file), text };
}

/**
 * The address, from /docs on and with no host, at which the UI opens a task's document: at the first
 * of `wanted` that is there, else at its top. With no document, or one that is gone, the task's folder.
 */
export function requestPath(
  root: string,
  e: TaskEntry,
  document: string,
  wanted: string[] = [],
): string {
  const encoded = (path: string) =>
    ["docs", basename(root), ...path.split("/")].map((s) => `/${encodeURIComponent(s)}`).join("");
  const { path, text } = documentOf(root, e, document);
  if (document === "" || text === undefined) return `${encoded(e.path)}/`;
  const anchors = headingAnchors(text);
  const at = wanted
    .map((w) => anchors.find((a) => plain(a.words) === plain(w))?.anchor)
    .find((a) => a !== undefined);
  return `${encoded(path)}${at === undefined ? "" : `#${encodeURIComponent(at)}`}`;
}

/** The request of a lent task as it stands now, null when the task is not lent. `address` starts its url. */
export function requestOf(root: string, e: TaskEntry, address: string): TaskRequest | null {
  const f = fields(parseOrThrow(e));
  const askedFor = askedForOf(f);
  if (askedFor === "") return null;
  const text = (k: string) => (typeof f[k] === "string" ? (f[k] as string) : "");
  const document = text("asked_document");
  const wanted = Array.isArray(f.asked_headings) ? f.asked_headings.map(String) : [];
  const now = document === "" ? undefined : documentOf(root, e, document);
  const there = new Set(headings(now?.text ?? "").map((h) => plain(h.words)));
  let change: TaskRequest["change"] = "";
  if (now && !now.there) change = "removed";
  else if (now?.text !== undefined && fileHash(now.file) !== text("asked_sha256"))
    change = "changed";
  return {
    asked_for: askedFor,
    approval: asksApproval(askedFor),
    by: text("asked_by"),
    since: text("asked_at"),
    question: text("asked_question"),
    document,
    headings: wanted,
    change,
    // Of a document that is there and cannot be read, nobody knows.
    missing_headings:
      now?.there && now.text === undefined ? [] : wanted.filter((h) => !there.has(plain(h))),
    url: `${address}${requestPath(root, e, document, wanted)}`,
  };
}

/** A request that waits on the human, with the task it is of. */
export interface WaitingRequest {
  id: string;
  /** Tells this request from every other, also from a later one on the same task. */
  key: string;
  title: string;
  /** "" for a task of the workspace. */
  project: string;
  request: Omit<TaskRequest, "url">;
  /** Where the UI opens the task's folder and the document, from /docs on. */
  folder: string;
  address: string;
  /** The document's path in the flume root, "" for none. */
  path: string;
  /** The hash of the document's file, "" when there is none or it cannot be read. */
  sha256: string;
}

/** A hash of the task's ID and of all that is recorded of its request. */
const keyOf = (id: string, f: Record<string, unknown>): string =>
  createHash("sha256")
    .update(JSON.stringify([id, ...LOAN_FIELDS.map((k) => f[k] ?? null)]))
    .digest("hex")
    .slice(0, 32);

/**
 * Every request that waits on the human, the longest waiting first; one from before the time was
 * recorded is older than all others. A task that cannot be read is left out: flume check reports it.
 */
export function waitingRequests(root: string): WaitingRequest[] {
  const out: WaitingRequest[] = [];
  for (const e of openTasksWith(root, "asked_for")) {
    try {
      const f = fields(parseOrThrow(e));
      const { assignee, title, project } = f;
      const asked = assignee === "human" ? requestOf(root, e, "") : null;
      if (asked === null) continue;
      const { url: address, ...request } = asked;
      const { document } = request;
      const about = document === "" ? undefined : documentOf(root, e, document);
      out.push({
        id: e.nameId,
        key: keyOf(e.nameId, f),
        title: typeof title === "string" ? title : "",
        project: typeof project === "string" ? project : "",
        request,
        folder: requestPath(root, e, ""),
        address,
        path: about?.path ?? "",
        sha256: about?.text === undefined ? "" : fileHash(about.file),
      });
    } catch {}
  }
  const order = (r: WaitingRequest) => `${r.request.since} ${r.id}`;
  return out.sort((a, b) => (order(a) < order(b) ? -1 : 1));
}

/** Lines of a text, the first being 1, both ends included. */
export interface Lines {
  from_line: number;
  to_line: number;
}

/**
 * The lines of each heading of `wanted` that `text` has, in the order of the text: up to the next
 * heading of its level or above. What lies in another is left out.
 */
export function sectionsOf(text: string, wanted: string[]): Lines[] {
  const all = headings(text);
  const end = text.replace(/\n$/, "").split("\n").length;
  const found = new Set(wanted.map((w) => all.findIndex((h) => plain(h.words) === plain(w))));
  const out: Lines[] = [];
  for (const at of [...found].sort((a, b) => a - b)) {
    const heading = all[at];
    if (!heading || heading.line < (out.at(-1)?.to_line ?? 0)) continue;
    const next = all.slice(at + 1).find((h) => h.level <= heading.level);
    out.push({ from_line: heading.line + 1, to_line: next?.line ?? end });
  }
  return out;
}

/** The headings to look at, in words: "One", "Two" and "Three". */
export function headingList(wanted: string[]): string {
  const quoted = wanted.map((h) => `"${h}"`);
  const last = quoted.pop() ?? "";
  return quoted.length > 0 ? `${quoted.join(", ")} and ${last}` : last;
}

/** What a request is about, as the comments of its ask and its return say it; "" for no document. */
export function aboutText(document: string, wanted: string[]): string {
  if (document === "") return "";
  return `, about ${document}${wanted.length > 0 ? `: ${headingList(wanted)}` : ""}`;
}

/**
 * What a lent task was asked for, as the comment that records the answer says it: "It was lent to
 * the human for decision, about design: "Risks".", and whether the document had changed. "" for a
 * task that is not lent. Work it out before the loan ends, as its fields go then. `shownNew` says that
 * the human saw the document as it is now.
 */
export function lentText(root: string, e: TaskEntry, shownNew = false): string {
  const r = requestOf(root, e, "");
  if (r === null) return "";
  const to = fields(parseOrThrow(e)).assignee;
  const line = `It was lent to ${to === "human" ? "the human" : to} for ${r.asked_for}${aboutText(r.document, r.headings)}.`;
  if (r.change === "") return line;
  return `${line} The document had changed since it was asked${shownNew ? "; the human was shown the new text" : ""}.`;
}
