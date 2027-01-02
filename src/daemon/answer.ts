// The human's answer to a request, given on the page Waiting on you (ze2a): design/specs/documents.md,
// "An answer is taken from the page". Only for a request that stands as the page showed it. Who may
// send one is settled before (server.ts); an agent never does.
import { historyIn } from "../core/history.ts";
import { type Given, listTaskFiles, resolveRef } from "../core/index.ts";
import { isAnswer } from "../core/requests.ts";
import type { Repo } from "../core/showable.ts";
import { requireCurrentForm } from "../migrations/format.ts";
import { OTHER_FORM, type ShownRequest, type Waiting } from "./waiting.ts";

/** POST to this, from the page itself, and nothing else of its form. */
const ADDRESS = /^\/api\/waiting\/([a-z0-9]{1,20})\/answer$/;
/** The task that `method` and `path`, as sent, answer; undefined for any other request. */
export const answeredTask = (method: string | undefined, path: string): string | undefined =>
  method === "POST" ? ADDRESS.exec(path)?.[1] : undefined;

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

interface Sent {
  answer: string;
  comments: string;
  key: string;
  sha256: string;
  /** When the request was asked, only for the words of "gone". */
  since: string;
}

/** What was sent, when it has the right form. */
function read(raw: string): Sent | undefined {
  let b: Record<string, unknown>;
  try {
    b = JSON.parse(raw);
  } catch {
    return undefined;
  }
  if (b === null || typeof b !== "object") return undefined;
  const { answer, comments, key, sha256, since = "" } = b;
  const all = { answer, comments, key, sha256, since };
  return Object.values(all).every((v) => typeof v === "string") ? (all as Sent) : undefined;
}

/** Why the answer does not fit the request, or "". */
function misfit(r: ShownRequest, { answer, comments }: Sent): string {
  const { approval, document } = r.request;
  const empty = comments.trim() === "";
  if (approval && !isAnswer(answer))
    return "this request asks for approval: approve it, approve it with comments or send comments only";
  if (!approval && answer !== "") return "this request asks for no approval";
  if (answer === "approved" && !empty) return "approving leaves no comments: approve with them";
  if (answer !== "approved" && empty) return "the answer has no text";
  if (answer.startsWith("approved") && document !== "" && r.sha256 === "")
    return "the document cannot be shown, so it cannot be approved here: send comments";
  return "";
}

/** What became of a request that waits no more: its answer, or that it was taken back. */
function gone(root: string, id: string, since: string): Reply {
  let answered: ReturnType<typeof historyIn>[number] | undefined;
  try {
    const e = resolveRef(listTaskFiles(root), id);
    const all = e ? historyIn(root, e.path) : [];
    if (since === "") answered = all.findLast((h) => h.action === "return");
    else {
      // The times are whole seconds: what an earlier request got in the same one is passed over.
      const asked = all.findIndex((h) => h.action === "ask" && h.time >= since);
      const after = all.slice(asked + 1).filter((h) => h.time >= since);
      const next = after.find((h) => h.action === "return" || h.action === "ask");
      if (next?.action === "return") answered = next;
    }
  } catch {}
  const error = answered
    ? "this request was answered already"
    : "this request was taken back: nothing waits for an answer any more";
  const { by = "", time: at = "", answer = "", via = "" } = answered ?? {};
  return {
    status: 409,
    body: { error, reason: "gone", answered: answered ? { by, at, answer, via } : null },
  };
}

/**
 * Take the answer that was sent for the task `id`, or say why not. Nothing happens between the look
 * and the commit that `give` makes, as it all runs in one go.
 */
export function takeAnswer(
  { root, repo, waiting }: { root: string; repo: Repo; waiting: Waiting },
  id: string,
  raw: string,
  give: (given: Given) => Record<string, unknown>,
): Reply {
  const sent = read(raw);
  if (!sent)
    return {
      status: 400,
      body: { error: "the body needs answer, comments, key and sha256, each a string" },
    };
  try {
    requireCurrentForm(root, { daemon: true });
  } catch {
    return { status: 409, body: { error: OTHER_FORM, reason: "form" } };
  }
  const r = waiting.one(repo, id);
  if (r?.key !== sent.key) return gone(root, id, sent.since);
  if (r.sha256 !== sent.sha256)
    return { status: 409, body: { error: "the text changed", reason: "changed" } };
  const why = misfit(r, sent);
  if (why !== "") return { status: 400, body: { error: why } };
  const told = give({
    result: sent.comments,
    ...(sent.answer === "" ? {} : { answer: sent.answer }),
    via: "ui",
    shownNew: r.request.change === "changed" && r.sha256 !== "",
  });
  waiting.forget();
  return { status: 200, body: { answer: sent.answer, ...told } };
}
