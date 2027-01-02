import { useLayoutEffect, useRef } from "react";
import type { FileEntry, Folder } from "./api.ts";
import { neighbours, taskParts } from "./folder.ts";
import { baseName, dirName, fileAddress, folderAddress, homeAddress } from "./paths.ts";

const sameYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});
const otherYear = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** A time, such as when a file last changed on disk, in the device's time zone. */
export function Changed({ at }: { at: string }) {
  const date = new Date(at);
  if (Number.isNaN(date.getTime())) return null;
  const format = date.getFullYear() === new Date().getFullYear() ? sameYear : otherYear;
  return (
    <time className="muted" dateTime={at}>
      {format.format(date)}
    </time>
  );
}

/** The path line: a link back up to each level. */
export function PathLine({ repo, path }: { repo: string; path: string }) {
  const parts = path ? path.split("/") : [];
  return (
    <nav className="path" aria-label="Path">
      <a href={homeAddress}>Docs</a>
      {" / "}
      {parts.length === 0 ? <span>{repo}</span> : <a href={folderAddress(repo)}>{repo}</a>}
      {parts.map((part, n) => {
        const here = parts.slice(0, n + 1).join("/");
        return (
          <span key={here}>
            {" / "}
            {n === parts.length - 1 ? (
              <span>{part}</span>
            ) : (
              <a href={folderAddress(repo, here)}>{part}</a>
            )}
          </span>
        );
      })}
    </nav>
  );
}

/** Scrolls the line sideways to put the link in its middle, unless the whole link is in view. */
function bringIntoView(line: HTMLElement, link: HTMLElement) {
  const { offsetLeft: left, offsetWidth: width } = link;
  const inView = left >= line.scrollLeft && left + width <= line.scrollLeft + line.clientWidth;
  // Not scrollIntoView, which may move the page too.
  if (!inView) line.scrollLeft = left - (line.clientWidth - width) / 2;
}

/** The parts of a task, on one line that stays at the top; the one at `path` is marked. */
export function TaskParts({ folder, path }: { folder: Folder; path: string }) {
  const line = useRef<HTMLElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each part opened.
  useLayoutEffect(() => {
    const nav = line.current;
    const marked = nav?.querySelector<HTMLElement>("[aria-current]");
    if (nav && marked) bringIntoView(nav, marked);
  }, [path]);

  return (
    <nav
      ref={line}
      className="parts"
      aria-label="Parts of the task"
      onFocus={({ currentTarget, target }) => {
        // The browser leaves a link that is partly in view cut off. A click must not move the line.
        if (target.matches("a:focus-visible")) bringIntoView(currentTarget, target);
      }}
    >
      {taskParts(folder).map((part) => (
        <a
          key={part.path}
          href={fileAddress(folder.repo, part.path)}
          aria-current={part.path === path ? "page" : undefined}
        >
          {part.name}
        </a>
      ))}
    </nav>
  );
}

/** Links to the files before and after the one at `path`; nothing when it has neither. */
export function FileNav({ folder, path }: { folder: Folder; path: string }) {
  const { previous, next } = neighbours(folder, path);
  if (!previous && !next) return null;
  return (
    <nav className="files" aria-label="Files of the folder">
      {previous && (
        <a href={fileAddress(folder.repo, previous.path)} title={previous.name}>
          {"< Prev"}
        </a>
      )}
      {next && (
        <a className="next" href={fileAddress(folder.repo, next.path)} title={next.name}>
          {"Next >"}
        </a>
      )}
    </nav>
  );
}

/** A file's name in bold, over its folder (and its project, when several are looked through). */
export function FileName({ file, withRepo }: { file: FileEntry; withRepo: boolean }) {
  const folder = dirName(file.path);
  const where = [withRepo ? file.repo : "", folder].filter(Boolean).join(" / ");
  return (
    <span className="name">
      <strong>{baseName(file.path)}</strong>
      {where && <span className="muted">{where}</span>}
    </span>
  );
}

/** A link to a file. The browser itself opens an image; the router follows the others. */
export const fileLink = (file: { repo: string; path: string; kind: string }) => ({
  href: fileAddress(file.repo, file.path),
  "data-full": file.kind === "image" || undefined,
});

/** The files changed last, in the order the daemon gives them: newest first. */
export function RecentlyChanged({ files, withRepo }: { files: FileEntry[]; withRepo: boolean }) {
  if (files.length === 0) return null;
  return (
    <section aria-label="Recently changed">
      <h2 className="section">Recently changed</h2>
      <ul className="list">
        {files.map((file) => (
          <li key={`${file.repo}/${file.path}`}>
            <a {...fileLink(file)}>
              <FileName file={file} withRepo={withRepo} />
              <Changed at={file.changed} />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
