// A request: what the one a task is lent to is asked for, and what to look at. It is worked out from
// the task's folder each time it is read; only what was true at the ask is recorded, in task.yaml.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename, join } from "node:path";
import { askedForOf } from "./assignee.ts";
import { headings } from "./headings.ts";
import { parseOrThrow, type TaskEntry } from "./store.ts";
import { fields } from "./taskfile.ts";

/** What a lent task asks for. The keys are those of the task object of the API. */
export interface TaskRequest {
  asked_for: string;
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

/** A task's document: its path in the flume root, and its text, undefined when there is none. */
function documentOf(root: string, e: TaskEntry, document: string) {
  const path = `${e.path}/${document}.md`;
  const file = join(root, path);
  return { path, file, text: existsSync(file) ? readFileSync(file, "utf8") : undefined };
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
  if (now && now.text === undefined) change = "removed";
  else if (now && fileHash(now.file) !== text("asked_sha256")) change = "changed";
  return {
    asked_for: askedFor,
    by: text("asked_by"),
    since: text("asked_at"),
    question: text("asked_question"),
    document,
    headings: wanted,
    change,
    missing_headings: wanted.filter((h) => !there.has(plain(h))),
    url: `${address}${requestPath(root, e, document, wanted)}`,
  };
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
 * task that is not lent. Work it out before the loan ends, as its fields go then.
 */
export function lentText(root: string, e: TaskEntry): string {
  const r = requestOf(root, e, "");
  if (r === null) return "";
  const to = fields(parseOrThrow(e)).assignee;
  const line = `It was lent to ${to === "human" ? "the human" : to} for ${r.asked_for}${aboutText(r.document, r.headings)}.`;
  return r.change === "" ? line : `${line} The document had changed since it was asked.`;
}
