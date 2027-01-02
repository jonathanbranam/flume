// The page of what waits on the human: each request with the text it is about.
import { memo, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import {
  AnswerBox,
  aboutOf,
  HowItStands,
  type OnPage,
  Past,
  type Result,
  wordsOf,
} from "./Answer.tsx";
import type { Untold } from "./api.ts";
import { isSelecting } from "./follow.ts";
import { FrontMatter } from "./frontmatter.tsx";
import type { Context } from "./links.ts";
import { bodyOf, commentsOf, keyOf, type Waiting } from "./load.ts";
import { Markdown } from "./Markdown.tsx";
import { Changed } from "./parts.tsx";
import { fileAddress } from "./paths.ts";
import { type Draft, readDraft, readDrafts } from "./storage.ts";

/** The keys of the requests that the reader's selection touches. */
export function selectedRequests(): Set<string> {
  const range = isSelecting() && document.getSelection()?.getRangeAt(0);
  const all = range ? [...document.querySelectorAll<HTMLElement>(".request")] : [];
  const touched = all.filter((element) => range && range.intersectsNode(element));
  return new Set(touched.map((element) => element.dataset.key ?? ""));
}

/** The keys of the requests that keep their place when they are gone: answered here, or with text typed. */
export function stayingRequests(): Set<string> {
  const all = [...document.querySelectorAll<HTMLElement>(".request")].filter(
    (element) =>
      element.dataset.stays !== undefined ||
      element.querySelector<HTMLTextAreaElement>(".answer textarea")?.value.trim(),
  );
  return new Set(all.map((element) => element.dataset.key ?? ""));
}

/** The long texts that were opened, so that back and forward show them open. */
const opened = new Set<string>();

/** A text that is cut off, by its style, until it is opened; the button is there only if it is. */
function Folded({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  const [open, setOpen] = useState(opened.has(name));
  const [long, setLong] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = box.current;
    if (open || !element) return;
    const measure = () => setLong(element.scrollHeight > element.clientHeight + 1);
    measure();
    // Images and a turned phone change the height.
    if (!("ResizeObserver" in window)) return;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    for (const child of element.children) observer.observe(child);
    return () => observer.disconnect();
  });

  const show = () => {
    const element = box.current;
    const inside = element?.scrollTop ?? 0;
    opened.add(name);
    flushSync(() => setOpen(true));
    // A jump scrolled what was cut off: what it led to stays where it is on the screen.
    if (inside > 0) window.scrollTo(0, window.scrollY + inside);
  };
  const cutOff = (target: Element) => {
    const bottom = box.current?.getBoundingClientRect().bottom ?? 0;
    return long && target.getBoundingClientRect().bottom > bottom;
  };

  return (
    <>
      {/* biome-ignore lint/a11y/useSemanticElements: it holds a text, no fields of a form. */}
      <div
        ref={box}
        role="group"
        aria-label={label}
        className={open ? "text-part" : "text-part folded"}
        onFocus={(event) => {
          if (!open && cutOff(event.target)) show();
        }}
        onScroll={(event) => {
          // Only a jump or the search of the browser scrolls it; a wide table in it scrolls itself.
          if (!open && event.target === box.current && box.current.scrollTop > 0) show();
        }}
      >
        {children}
      </div>
      {long && !open && (
        <button type="button" className="show-all" onClick={show}>
          Show all
        </button>
      )}
    </>
  );
}

const quoted = (headings: string[]) => headings.map((heading) => `"${heading}"`).join(", ");

/** What the human has to know of the text before they read it. */
function noticesOf({ request, text, truncated }: Waiting["request"]): string[] {
  const { document, change, missing_headings: missing } = request;
  if (document === "") return [];
  if (change === "removed") return ["The document is gone."];
  if (text === undefined) return ["The document cannot be shown here."];
  const notices: string[] = [];
  if (change === "changed") notices.push("This text changed after the agent asked.");
  if (missing.length > 0) notices.push(`No longer in the document: ${quoted(missing)}`);
  if (truncated) notices.push("Only the first 1 MB is read.");
  return notices;
}

/** What is asked, and the text it is about. It is drawn again only when it is another object. */
const Question = memo(function Question({ item }: { item: Waiting }) {
  const { request, found } = item;
  const key = keyOf(item);
  const { title, project, folder, address, repo, path, text } = request;
  const { asked_for: what, by, since, question, document } = request.request;
  const { front, body, parts } = useMemo(() => bodyOf(request), [request]);
  const [inText, inQuestion] = useMemo((): [Context, Context] => {
    const full = text === undefined ? "" : fileAddress(repo, path);
    const common = { repo, found, full };
    return [
      { ...common, path },
      { ...common, path: commentsOf(request) },
    ];
  }, [request, repo, path, text, found]);
  return (
    <>
      <h2>
        <a href={folder}>{title}</a>
      </h2>
      {project && <p className="muted">{project}</p>}
      <p className="muted">
        {by ? `${by} asks for ${what}` : `Asked for ${what}`}
        {since && (
          <>
            , since <Changed at={since} />
          </>
        )}
      </p>
      {question ? (
        <div className="markdown question">
          <Markdown text={question} context={inQuestion} prefix={`${key}-question-`} />
        </div>
      ) : (
        <p>
          The question is in the <a href={`${folder}comments.md`}>task's comments</a>.
        </p>
      )}
      {noticesOf(request).map((notice) => (
        <p key={notice} className="note">
          {notice}
        </p>
      ))}
      {text !== undefined && (
        <>
          <Folded name={key} label={document}>
            {front !== undefined && parts.length === 0 && <FrontMatter front={front} />}
            <div className="markdown">
              <Markdown text={body} context={inText} parts={parts} prefix={`${key}-text-`} />
            </div>
          </Folded>
          <p>
            <a href={address}>Open {document} in full</a>
          </p>
        </>
      )}
    </>
  );
});

type RequestProps = OnPage & { item: Waiting; canAnswer: boolean };

/** One request and its answer, or what became of it. */
const Request = memo(function Request({ item, canAnswer, inPlace, askNow }: RequestProps) {
  const { request, gone } = item;
  const [text, setText] = useState(() => readDraft(request.key)?.text ?? "");
  const [busy, setBusy] = useState(false);
  const [past, setPast] = useState<{ result: Result; height: number }>();
  if (past || (gone && !busy)) {
    return (
      <Past
        {...{ inPlace, askNow, ...past }}
        about={aboutOf(request)}
        typed={past?.result.type === "taken" ? "" : text}
        onDiscard={() => setText("")}
      />
    );
  }
  return (
    <article
      className="request"
      aria-label={request.title}
      data-key={request.key}
      data-stays={busy ? "" : undefined}
    >
      <Question item={item} />
      {canAnswer ? (
        <AnswerBox
          {...{ request, text, setText, busy, setBusy, inPlace, askNow }}
          onResult={(result, height) => setPast({ result, height })}
        />
      ) : (
        <p className="note">
          Answering from this device needs a login: <code>flume help web</code>
        </p>
      )}
    </article>
  );
});

/** What was typed for a request that waited no more when the page was opened. */
function Leftover({ draft, ...onPage }: OnPage & { draft: Draft }) {
  const [typed, setTyped] = useState(draft.text);
  return <Past {...onPage} about={draft} typed={typed} onDiscard={() => setTyped("")} />;
}

/** The agents that have not read an answer, and why. */
function NotTold({ untold }: { untold: Untold[] }) {
  return (
    <section className="untold" aria-label="Agents that do not know yet">
      <h2 className="section">Agents that do not know yet</h2>
      <ul>
        {untold.map(({ id, title, folder, agent, at, answer, state }) => (
          <li key={id}>
            <a href={folder}>{title}</a>
            <p className="muted">
              Your answer{wordsOf(answer) && ` "${wordsOf(answer)}"`} waits since{" "}
              <Changed at={at} />
            </p>
            <div>
              <HowItStands
                id={id}
                told={{ agent, state: state === "can be woken" ? "overdue" : state }}
              />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

type WaitingProps = OnPage & {
  requests: Waiting[];
  untold: Untold[];
  canAnswer: boolean;
  /** The daemon gave no answer when it was asked last. */
  stale: boolean;
};

export function WaitingPage({ requests, untold, canAnswer, stale, ...onPage }: WaitingProps) {
  const [leftovers] = useState(() => {
    const there = new Set(requests.map(keyOf));
    return readDrafts().filter((draft) => !there.has(draft.key));
  });
  return (
    <>
      <h1 className="section">Waiting on you</h1>
      {stale && <p className="note">The daemon does not answer: this page may be out of date.</p>}
      {leftovers.map((draft) => (
        <Leftover key={draft.key} {...onPage} draft={draft} />
      ))}
      {untold.length > 0 && <NotTold untold={untold} />}
      {requests.every((item) => item.gone) && <p>Nothing is waiting on you.</p>}
      {requests.map((item) => (
        <Request key={keyOf(item)} {...onPage} item={item} canAnswer={canAnswer} />
      ))}
    </>
  );
}
