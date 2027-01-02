import { useMemo, useRef } from "react";
import type { Doc, FileEntry, Folder, Lookup, Repo } from "./api.ts";
import { Contents } from "./Contents.tsx";
import { FrontMatter, splitFrontMatter } from "./frontmatter.tsx";
import { Markdown } from "./Markdown.tsx";
import { Changed, FileNav, fileLink, PathLine, RecentlyChanged } from "./parts.tsx";
import { fileAddress, folderAddress } from "./paths.ts";

export function ReposPage({ repos, recent }: { repos: Repo[]; recent: FileEntry[] }) {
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
      <RecentlyChanged files={recent} withRepo />
    </>
  );
}

/** What is shown is no longer there: it was deleted or moved, or git now ignores it. */
function Gone({ is, last }: { is: "file" | "folder"; last: "text" | "list" }) {
  return (
    <p className="note">
      This {is} is gone: it was deleted or moved, or git now ignores it. Below is its last {last}.
    </p>
  );
}

type FolderPageProps = { folder: Folder; recent?: FileEntry[]; gone?: boolean };

export function FolderPage({ folder, recent, gone }: FolderPageProps) {
  const { repo, path } = folder;
  const under = (name: string) => (path ? `${path}/${name}` : name);
  return (
    <>
      <PathLine repo={repo} path={path} />
      {gone && <Gone is="folder" last="list" />}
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
      {recent && <RecentlyChanged files={recent} withRepo={false} />}
    </>
  );
}

const megabytes = (bytes: number) => `${(bytes / 1_048_576).toFixed(1)} MB`;

/** Front matter is read in any text file but YAML, whose --- marks mean something else. */
const hasFrontMatter = (doc: Doc) => doc.kind === "markdown" || !/\.ya?ml$/i.test(doc.path);

type DocPageProps = { doc: Doc; found: Lookup; folder?: Folder; gone?: boolean };

export function DocPage({ doc, found, folder, gone }: DocPageProps) {
  const { repo, path } = doc;
  const article = useRef<HTMLElement>(null);
  const context = useMemo(() => ({ repo, path, found }), [repo, path, found]);
  const text = doc.text ?? "";
  const { front, body } = hasFrontMatter(doc) ? splitFrontMatter(text) : { body: text };
  // A file that is gone has no place in its folder.
  const files = folder && !gone && <FileNav folder={folder} path={path} />;
  return (
    <>
      <PathLine repo={repo} path={path} />
      {files}
      {gone && <Gone is="file" last="text" />}
      {doc.truncated && (
        <p className="note">This file is {megabytes(doc.size)}; only its first 1 MB is shown.</p>
      )}
      {front !== undefined && <FrontMatter front={front} />}
      {doc.kind === "markdown" ? (
        <>
          <article ref={article} className="markdown">
            <Markdown text={body} context={context} />
          </article>
          <Contents article={article} text={body} />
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
      {files}
    </>
  );
}
