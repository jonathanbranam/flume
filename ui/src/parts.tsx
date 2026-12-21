import type { FileEntry } from "./api.ts";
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

/** When a file last changed on disk, in the device's time zone. */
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

export function RecentlyChanged({ files, withRepo }: { files: FileEntry[]; withRepo: boolean }) {
  const newest = [...files].sort((a, b) => b.changed.localeCompare(a.changed)).slice(0, 10);
  if (newest.length === 0) return null;
  return (
    <section aria-label="Recently changed">
      <h2 className="section">Recently changed</h2>
      <ul className="list">
        {newest.map((file) => (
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
