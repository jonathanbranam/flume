import { useMemo, useRef } from "react";
import type { Doc, FileEntry, Folder, Repo } from "./api.ts";
import { Contents } from "./Contents.tsx";
import { FrontMatter, splitFrontMatter } from "./frontmatter.tsx";
import { Markdown } from "./Markdown.tsx";
import { Changed, fileLink, PathLine, RecentlyChanged } from "./parts.tsx";
import { fileAddress, folderAddress } from "./paths.ts";

export function ReposPage({ repos, files }: { repos: Repo[]; files: FileEntry[] }) {
  return (
    <>
      <h1 className="section">All projects</h1>
      <ul className="list">
        {repos.map((repo) => (
          <li key={repo.name}>
            <a href={folderAddress(repo.name)}>
              <strong>{repo.name}</strong>
              {repo.kind === "root" && <span className="muted">flume root</span>}
            </a>
          </li>
        ))}
      </ul>
      <RecentlyChanged files={files} withRepo />
    </>
  );
}

export function FolderPage({ folder, files }: { folder: Folder; files?: FileEntry[] }) {
  const { repo, path } = folder;
  const under = (name: string) => (path ? `${path}/${name}` : name);
  return (
    <>
      <PathLine repo={repo} path={path} />
      <ul className="list">
        {folder.folders.map(({ name }) => (
          <li key={name}>
            <a href={folderAddress(repo, under(name))}>
              <strong>{name}/</strong>
            </a>
          </li>
        ))}
        {folder.files.map((file) => (
          <li key={file.name}>
            <a {...fileLink({ repo, ...file })}>
              <span>{file.name}</span>
              <Changed at={file.changed} />
            </a>
          </li>
        ))}
      </ul>
      {folder.folders.length + folder.files.length === 0 && <p>Nothing to show here.</p>}
      {files && <RecentlyChanged files={files} withRepo={false} />}
    </>
  );
}

const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/** Front matter is read in any text file but YAML, whose --- marks mean something else. */
const hasFrontMatter = (doc: Doc) => doc.kind === "markdown" || !/\.ya?ml$/i.test(doc.path);

export function DocPage({ doc, files }: { doc: Doc; files: FileEntry[] }) {
  const { repo, path } = doc;
  const article = useRef<HTMLElement>(null);
  const context = useMemo(() => ({ repo, path, files }), [repo, path, files]);
  const text = doc.text ?? "";
  const { front, body } = hasFrontMatter(doc) ? splitFrontMatter(text) : { body: text };
  return (
    <>
      <PathLine repo={repo} path={path} />
      {doc.truncated && (
        <p className="note">This file is {megabytes(doc.size)}; only its first 1 MB is shown.</p>
      )}
      {front !== undefined && <FrontMatter front={front} />}
      {doc.kind === "markdown" ? (
        <>
          <article ref={article} className="markdown">
            <Markdown text={body} context={context} />
          </article>
          <Contents article={article} />
        </>
      ) : doc.kind === "text" ? (
        <pre className="text">
          <code>{body}</code>
        </pre>
      ) : (
        <p>
          <a href={fileAddress(repo, path)} data-full>
            Open the image
          </a>
        </p>
      )}
    </>
  );
}
