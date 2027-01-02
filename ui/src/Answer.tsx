// Where the human answers a request: the box and the buttons under its text, and the note that stands in
// its place afterwards. design/specs/documents.md, "The human answers on the page".
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import {
  type Answer,
  type Answered,
  type Reply,
  sendAnswer,
  type Told,
  type WaitingRequest,
} from "./api.ts";
import { clock } from "./follow.ts";
import { Changed } from "./parts.tsx";
import { type Draft, forgetDraft, writeDraft } from "./storage.ts";

/** What the page gives its requests: `inPlace` draws a change, `askNow` asks the daemon at once. */
export type OnPage = { inPlace: (change: () => void, held?: string) => void; askNow: () => void };

/** What became of a request here. */
export type Result =
  | { type: "taken"; answer: Answer; told: Told }
  | { type: "gone"; answered: Answered | null };

/** What an answer needs of its request; also kept with what is typed. */
export type About = Omit<Draft, "text">;
export const aboutOf = ({ id, key, title, folder, request }: WaitingRequest): About => ({
  ...{ id, key, title, folder },
  since: request.since,
  approval: request.approval,
});

const WORDS: Record<Answer, string> = {
  approved: "approved",
  "approved-with-comments": "approved with comments",
  comments: "not approved, comments only",
  "": "",
};
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** An answer without a reply ends after this, as on a phone that lost its network. */
const ANSWER_LIMIT = 30_000;

async function send(about: About, answer: Answer, comments: string, sha256: string) {
  const limit = new AbortController();
  const timer = clock.set(() => limit.abort(), ANSWER_LIMIT);
  const { id, key, since } = about;
  return sendAnswer(id, { answer, comments, key, sha256, since }, limit.signal).finally(() =>
    clock.clear(timer),
  );
}
/** Only looks what became of the request: an answer without words is never taken (ze2a). */
const look = (about: About, sha256 = ""): Promise<Reply> =>
  send(about, about.approval ? "comments" : "", "", sha256);

/** A line for the human to give an agent, and a button where the browser lets a page copy. */
function CopyLine({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const { clipboard } = navigator;
  return (
    <span className="copy-line">
      <code>{text}</code>
      {clipboard && (
        <button
          type="button"
          onClick={() => {
            clipboard.writeText(text).then(
              () => setCopied(true),
              () => {},
            );
          }}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      )}
    </span>
  );
}

/** How it stands with an agent that has an answer to read. */
export function HowItStands({ id, told }: { id: string; told: Told }): ReactNode {
  const { agent, state } = told;
  const read = <CopyLine text="flume agent notifications read" />;
  switch (state) {
    case "can be woken":
      return `Flume notifies ${agent}.`;
    case "not running":
      return `${agent} is not running. It gets the answer when it is started.`;
    case "no way":
      return (
        <>
          {agent} runs, but flume cannot wake it. It gets the answer with its next flume command. To
          tell it now, give it this line: {read}
        </>
      );
    case "overdue":
      return (
        <>
          Flume tried to wake {agent}, and it has not read the answer yet. To tell it now, give it
          this line: {read}
        </>
      );
    case "not notified":
      return (
        <>
          Flume could not notify {agent}. Tell it yourself:{" "}
          <CopyLine text={`flume task show ${id} comments`} />
        </>
      );
    case "no agent":
      return `There is no agent ${agent} any more, so nobody is told. Give the task to another agent.`;
    case "nobody":
      return "The task belongs to no agent, so nobody is told.";
    default:
      return "";
  }
}

/** What an answer was, as in the record, or "" for one to a request that asked for no approval. */
export const wordsOf = (answer: Answer) => WORDS[answer] ?? "";

function Outcome({ about, result }: { about: About; result: Result | undefined }) {
  if (!result) return <>This request waits no more.</>;
  if (result.type === "taken") {
    return (
      <>
        {capital(wordsOf(result.answer)) || "Answer sent"}.{" "}
        <HowItStands id={about.id} told={result.told} />
      </>
    );
  }
  const { answered } = result;
  if (!answered) return <>This request was taken back: nothing waits for an answer any more.</>;
  const { by, at, answer, via } = answered;
  const who =
    by === "human" ? `by you${via === "ui" ? ", in the web UI" : ""}` : `recorded by ${by}`;
  const which = wordsOf(answer);
  return (
    <>
      Answered already, {who}, <Changed at={at} />
      {which && `: ${which}`}.
    </>
  );
}

/** What stands over the typed text. It says "not recorded" only when that is certain: the reply to a
 * press can be lost, and the human's own answer in the web UI may then be this text. */
function aboutTyped(result: Result | undefined): string {
  if (result?.type !== "gone") return "What you typed here:";
  const { answered } = result;
  return answered?.by === "human" && answered.via === "ui"
    ? "What you typed here, which that answer may already hold:"
    : "What you typed was not recorded:";
}

type PastProps = OnPage & {
  about: About;
  result?: Result;
  /** What was typed and is still kept. */
  typed: string;
  onDiscard: () => void;
  /** From the top of the buttons to the end of the request, so that a second tap meets nothing. */
  height?: number;
};

/** What stands in place of a request that waits no more. */
export function Past({ about, result, typed, onDiscard, height, inPlace }: PastProps) {
  const [found, setFound] = useState<Result>();
  const known = result ?? found;
  // biome-ignore lint/correctness/useExhaustiveDependencies: asked once.
  useEffect(() => {
    if (known) return;
    let left = false;
    void look(about).then((reply) => {
      if (!left && reply.type === "gone") inPlace(() => setFound(reply));
    });
    return () => {
      left = true;
    };
  }, []);
  return (
    <article className="request past" aria-label={about.title} data-key={about.key} data-stays="">
      <h2>
        <a href={about.folder}>{about.title}</a>
      </h2>
      <div className="done" data-unit="answer" role="status" style={{ minHeight: height }}>
        <Outcome about={about} result={known} />
        {known?.type !== "taken" && (
          <>
            {" "}
            <a href={`${about.folder}comments.md`}>See the task's comments</a>
          </>
        )}
      </div>
      {typed.trim() !== "" && (
        <div className="typed">
          <p>{aboutTyped(known)}</p>
          <pre>{typed}</pre>
          <button
            type="button"
            onClick={() => {
              forgetDraft(about.key);
              inPlace(onDiscard);
            }}
          >
            Discard
          </button>
        </div>
      )}
    </article>
  );
}

type AnswerProps = OnPage & {
  request: WaitingRequest;
  text: string;
  setText: (text: string) => void;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  onResult: (result: Result, height: number) => void;
};

/** Why a button is off, or "". */
function whyOff(approval: boolean, cannotApprove: boolean, empty: boolean): string {
  if (!approval) return empty ? "Write your answer first." : "";
  if (cannotApprove) {
    return `The document cannot be shown, so it cannot be approved here.${empty ? " Write comments to send them." : ""}`;
  }
  return empty
    ? "Write comments to send them."
    : "Approve sends no comments: empty the box for that, or approve with them.";
}

/** The box and the buttons of a request that waits. */
export function AnswerBox(props: AnswerProps) {
  const { request, text, setText, busy, setBusy, onResult, inPlace, askNow } = props;
  const { approval, document: about } = request.request;
  const [seen, setSeen] = useState(request.sha256);
  const [refused, setRefused] = useState(false);
  const [problem, setProblem] = useState("");
  const buttons = useRef<HTMLDivElement>(null);
  const box = useId();
  const line = useId();

  const empty = text.trim() === "";
  const changed = refused || request.sha256 !== seen;
  const cannotApprove = about !== "" && request.text === undefined;
  const off = busy || changed;

  const type = (value: string) => {
    setText(value);
    if (value.trim() === "") forgetDraft(request.key);
    else writeDraft({ ...aboutOf(request), text: value });
  };

  const press = async (answer: Answer) => {
    const from = buttons.current?.getBoundingClientRect().top ?? 0;
    const end = buttons.current?.closest(".request")?.getBoundingClientRect().bottom ?? from;
    const height = Math.max(end - from, 0);
    setBusy(true);
    setProblem("");
    const sent = await send(aboutOf(request), answer, empty ? "" : text, seen);
    const reply = sent.type === "none" ? await look(aboutOf(request), seen) : sent;
    /** Draws it where the buttons were, if the page is still there. */
    const draw = (change: () => void) => {
      if (buttons.current) inPlace(change, `${request.key}\nanswer`);
    };
    if (reply.type === "taken") {
      forgetDraft(request.key);
      draw(() => onResult({ type: "taken", answer, told: reply.told }, height));
    } else if (reply.type === "gone") {
      draw(() => onResult(reply, height));
    } else if (reply.type === "changed") {
      draw(() => {
        // What is selected would hold the old text on the page.
        document.getSelection()?.removeAllRanges();
        setRefused(true);
        setBusy(false);
      });
    } else {
      draw(() => {
        setBusy(false);
        if (sent.type === "refused") setProblem(`Your answer was not taken: ${sent.message}`);
        else if (reply.type === "refused" && reply.status === 400)
          setProblem("The daemon did not answer, and has not recorded your answer. Send it again.");
        else setProblem("The daemon did not answer. What you typed is still here.");
      });
    }
    askNow();
  };
  const button = (answer: Answer, label: string, isOff: boolean) => (
    <button
      type="button"
      disabled={off || isOff}
      aria-describedby={line}
      onClick={() => void press(answer)}
    >
      {label}
    </button>
  );

  return (
    <div className="answer">
      {changed && (
        <div className="note" role="status">
          This text changed while you had it open.{refused && " Your answer was not sent."}{" "}
          <button
            type="button"
            onClick={() =>
              inPlace(() => {
                setSeen(request.sha256);
                setRefused(false);
              })
            }
          >
            Go on with the new text
          </button>
        </div>
      )}
      <div className="box" data-unit="box">
        <label htmlFor={box}>{approval ? "Comments" : "Answer"}</label>
        <textarea
          id={box}
          rows={3}
          value={text}
          readOnly={busy}
          onChange={(event) => type(event.target.value)}
        />
      </div>
      <div className="buttons" ref={buttons} data-unit="answer">
        {approval ? (
          <>
            {button("approved", "Approve", !empty || cannotApprove)}
            {button(
              "approved-with-comments",
              "Approve with these comments",
              empty || cannotApprove,
            )}
            {button("comments", "Submit comments", empty)}
          </>
        ) : (
          button("", "Send answer", empty)
        )}
      </div>
      <p id={line} className="muted">
        {busy
          ? "Sending..."
          : changed
            ? "Read the new text, and go on with it above."
            : whyOff(approval, cannotApprove, empty)}
      </p>
      {problem && (
        <p className="note" role="status">
          {problem}
        </p>
      )}
    </div>
  );
}
