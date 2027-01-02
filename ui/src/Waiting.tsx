// The page of what waits on the human: each request with the text it is about.
import { memo, type ReactNode, useLayoutEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { isSelecting } from "./follow.ts";
import { FrontMatter } from "./frontmatter.tsx";
import type { Context } from "./links.ts";
import { bodyOf, commentsOf, keyOf, type Waiting } from "./load.ts";
import { Markdown } from "./Markdown.tsx";
import { Changed } from "./parts.tsx";
import { fileAddress } from "./paths.ts";

/** The keys of the requests that the reader's selection touches. */
export function selectedRequests(): Set<string> {
  const range = isSelecting() && document.getSelection()?.getRangeAt(0);
  const all = range ? [...document.querySelectorAll<HTMLElement>(".request")] : [];
  const touched = all.filter((element) => range && range.intersectsNode(element));
  return new Set(touched.map((element) => element.dataset.key ?? ""));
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

/** One request. It is drawn again only when it is another object. */
const Request = memo(function Request({ item }: { item: Waiting }) {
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
    <article className="request" aria-label={title} data-key={key}>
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
    </article>
  );
});

/** `stale`: the daemon gave no answer when it was asked last. */
export function WaitingPage({ requests, stale }: { requests: Waiting[]; stale: boolean }) {
  return (
    <>
      <h1 className="section">Waiting on you</h1>
      {stale && <p className="note">The daemon does not answer: this page may be out of date.</p>}
      {requests.length === 0 && <p>Nothing is waiting on you.</p>}
      {requests.map((item) => (
        <Request key={keyOf(item)} item={item} />
      ))}
    </>
  );
}
