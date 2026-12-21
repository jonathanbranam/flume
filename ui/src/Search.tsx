import { type KeyboardEvent, useRef, useState } from "react";
import { type FileEntry, getFiles } from "./api.ts";
import { FileName, fileLink } from "./parts.tsx";
import { fileAddress } from "./paths.ts";
import { MAX_RESULTS, search, ticketFile } from "./search.ts";
import { ALL, type Recent, readRecent } from "./storage.ts";

/** "Find a document", with the documents last opened on this device beside it. */
export function Search({ choice, go }: { choice: string; go: (href: string) => void }) {
  const [query, setQuery] = useState("");
  const [everywhere, setEverywhere] = useState(false);
  const [all, setAll] = useState<FileEntry[]>();
  const [active, setActive] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const scope = everywhere ? ALL : choice;

  const load = () => {
    getFiles().then(setAll, () => setAll([]));
  };

  const files = all && (scope === ALL ? all : all.filter((file) => file.repo === scope));
  // A ticket's ID finds it whichever project is picked; letters of a name stay in the picked one.
  const ticket = files && (ticketFile(query, files) ?? ticketFile(query, all ?? []));
  let results = files ? search(query, files) : [];
  if (ticket)
    results = [ticket, ...results.filter((file) => file !== ticket)].slice(0, MAX_RESULTS);

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") setQuery("");
    else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((n) => (results.length ? (n + step + results.length) % results.length : 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      list.current?.querySelectorAll("a")[active]?.click();
    }
  };

  const recent: Recent[] = readRecent();

  return (
    <search>
      <div className="findbar">
        <input
          type="search"
          value={query}
          placeholder="Find a document"
          aria-label="Find a document"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          onFocus={load}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
        />
        {recent.length > 0 && (
          <select
            className="recent"
            aria-label="Recent"
            value=""
            onChange={(event) => {
              const item = recent[Number(event.target.value)];
              if (item) go(fileAddress(item.repo, item.path));
            }}
          >
            <option value="" disabled>
              Recent
            </option>
            {recent.map((item, n) => (
              <option key={`${item.repo}/${item.path}`} value={n}>
                {item.path} ({item.repo})
              </option>
            ))}
          </select>
        )}
      </div>
      {query.trim() && files && (
        <div className="results">
          {results.length > 0 ? (
            <ul className="list" ref={list}>
              {results.map((file, n) => (
                <li key={`${file.repo}/${file.path}`}>
                  <a {...fileLink(file)} className={n === active ? "active" : undefined}>
                    <FileName file={file} withRepo={scope === ALL || file.repo !== scope} />
                  </a>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              No file matches.{" "}
              {scope !== ALL && (
                <button type="button" onClick={() => setEverywhere(true)}>
                  Search all projects
                </button>
              )}
            </p>
          )}
        </div>
      )}
    </search>
  );
}
