import { type RefObject, useEffect, useRef, useState } from "react";

type Heading = { id: string; level: number; text: string };

type Props = { article: RefObject<HTMLElement | null>; text: string };

/** A button on a document that opens a sheet of its headings. `text`: what the article shows. */
export function Contents({ article, text }: Props) {
  const [headings, setHeadings] = useState<Heading[]>([]);
  const sheet = useRef<HTMLDialogElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: another text has other headings.
  useEffect(() => {
    const found = article.current?.querySelectorAll<HTMLElement>("h1, h2, h3, h4, h5, h6") ?? [];
    setHeadings(
      [...found].map((heading) => ({
        id: heading.id,
        level: Number(heading.tagName[1]),
        text: heading.textContent ?? "",
      })),
    );
  }, [article, text]);

  if (headings.length === 0) return null;
  const top = Math.min(...headings.map((heading) => heading.level));
  return (
    <>
      <button type="button" className="contents-button" onClick={() => sheet.current?.showModal()}>
        Contents
      </button>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Escape closes a dialog by itself. */}
      <dialog
        ref={sheet}
        className="sheet"
        aria-label="Contents"
        onClick={(event) => {
          // A tap beside the sheet closes it.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div>
          <header>
            <strong>Contents</strong>
            <button type="button" onClick={() => sheet.current?.close()}>
              Close
            </button>
          </header>
          <ul>
            {headings.map((heading) => (
              <li key={heading.id} style={{ paddingLeft: `${heading.level - top}rem` }}>
                <button
                  type="button"
                  onClick={() => {
                    sheet.current?.close();
                    document.getElementById(heading.id)?.scrollIntoView();
                  }}
                >
                  {heading.text}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
