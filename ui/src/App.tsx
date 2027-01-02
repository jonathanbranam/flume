import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { type Folder, getChanges, getLoggedIn, getRepos, logOut, type Repo } from "./api.ts";
import { isTask } from "./folder.ts";
import { follow } from "./follow.ts";
import { askAbout, failure, isFollowing, load, loadAgain, looksSame, type Page } from "./load.ts";
import { DocPage, FolderPage, ReposPage } from "./pages.tsx";
import { TaskParts } from "./parts.tsx";
import { dirName, folderAddress, homeAddress, type Place, parsePlace } from "./paths.ts";
import { keepingPlace } from "./place.ts";
import { type Location, savedPosition, useRouter } from "./router.ts";
import { Search } from "./Search.tsx";
import { ALL, addRecent, readChoice, writeChoice } from "./storage.ts";
import { useTitle } from "./title.ts";

/** The picked project. A page of a project picks it, unless "All projects" was chosen here. */
function useChoice(repos: Repo[] | undefined, at: Location) {
  const [choice, setChoice] = useState(readChoice);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only a move to a page picks.
  useEffect(() => {
    if (!repos) return;
    const known = (name: string) => repos.some((repo) => repo.name === name);
    const { repo } = parsePlace(at.pathname);
    setChoice((was) => {
      const kept = was === ALL || (was !== null && known(was)) ? was : (repos[0]?.name ?? ALL);
      if (repo === undefined || !known(repo)) return kept;
      return kept === ALL && at.how !== "start" ? ALL : repo;
    });
  }, [repos, at.key]);

  useEffect(() => {
    if (repos && choice !== null) writeChoice(choice);
  }, [repos, choice]);

  return [choice, setChoice] as const;
}

/** The pages already shown, so that back and forward show them as they were. */
const seen = new Map<string, Page>();

/** What is at the place, as it was loaded and then as it is on disk. `release` lets the scroll go. */
function usePage(
  at: Location,
  place: Place | undefined,
  release: RefObject<() => void>,
): Page | undefined {
  const [shown, setShown] = useState<{ key: string; page: Page }>();
  const kept = at.how === "return" ? seen.get(at.pathname) : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: one load for each move.
  useEffect(() => {
    if (!place || kept) return;
    let stale = false;
    load(place).then((page) => {
      if (stale) return;
      seen.set(at.pathname, page);
      if (page.type === "doc") addRecent(page.doc);
      setShown({ key: at.key, page });
    });
    return () => {
      stale = true;
    };
  }, [at.key, place === undefined]);

  // What was drawn since the page was reached is newer than what was kept.
  const page = shown?.key === at.key ? shown.page : kept;
  const following = isFollowing(page);

  // biome-ignore lint/correctness/useExhaustiveDependencies: one timer for each page shown.
  useEffect(() => {
    if (!isFollowing(page)) return;
    let last = page;
    return follow(async (signal) => {
      const again = loadAgain(last, await getChanges(askAbout(last), signal));
      if (!again) return undefined;
      return async (signal) => {
        const next = await again(signal);
        return () => {
          if (!looksSame(last, next)) {
            release.current();
            keepingPlace(() => flushSync(() => setShown({ key: at.key, page: next })));
          }
          last = next;
          seen.set(at.pathname, next);
        };
      };
    }, kept !== undefined);
  }, [at.key, following]);

  return page;
}

/** The folder the page is in. While a page loads it is the last one, if the address is in that. */
function useFolder(place: Place, page: Page | undefined): Folder | undefined {
  const last = useRef<Folder>(undefined);
  const at = place.folder ? place.path : dirName(place.path);
  let folder: Folder | undefined;
  if (page) folder = "folder" in page ? page.folder : undefined;
  else if (last.current?.repo === place.repo && last.current?.path === at) folder = last.current;
  useEffect(() => {
    last.current = folder;
  });
  return folder;
}

/** Puts the page where it was left, or at the heading the address names, or at the top. */
function useScroll(at: Location, ready: boolean, release: RefObject<() => void>) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each page shown.
  useLayoutEffect(() => {
    if (!ready) return;
    const saved = at.how === "return" ? savedPosition(at.key) : undefined;
    const apply = () => {
      const heading = at.hash && document.getElementById(decodeURIComponent(at.hash.slice(1)));
      if (saved === undefined && heading) heading.scrollIntoView();
      else window.scrollTo(0, saved ?? 0);
    };
    apply();
    // Images make the page taller as they arrive; hold the place until the reader moves.
    const waiting = [...document.images].filter((image) => !image.complete);
    const stop = () => {
      for (const image of waiting) image.removeEventListener("load", apply);
    };
    release.current = stop;
    for (const image of waiting) image.addEventListener("load", apply);
    const moves = ["touchstart", "wheel", "keydown", "mousedown"];
    for (const move of moves) window.addEventListener(move, stop, { once: true });
    return () => {
      stop();
      for (const move of moves) window.removeEventListener(move, stop);
    };
  }, [at.key, ready]);
}

export function App() {
  const { at, go } = useRouter();
  const [repos, setRepos] = useState<Repo[]>();
  const [failed, setFailed] = useState<Page>();
  const [loggedIn, setLoggedIn] = useState(false);
  const [choice, setChoice] = useChoice(repos, at);

  useEffect(() => {
    getRepos().then(setRepos, (error) => setFailed(failure(error)));
    getLoggedIn().then(setLoggedIn, () => {}); // Without an answer there is only no button.
  }, []);

  const place = parsePlace(at.pathname);
  // /docs is the list of projects only when "All projects" is picked.
  const home = place.repo === undefined;
  const elsewhere = home && choice !== null && choice !== ALL;
  useEffect(() => {
    if (repos && elsewhere) go(folderAddress(choice), true);
  }, [repos, elsewhere, choice, go]);

  const waiting = home && choice !== ALL;
  const release = useRef(() => {});
  const page = usePage(at, waiting ? undefined : place, release) ?? failed;
  const folder = useFolder(place, page);
  useScroll(at, page !== undefined, release);

  useTitle(place, page, folder);

  const pick = useCallback(
    (next: string) => {
      setChoice(next);
      go(next === ALL ? homeAddress : folderAddress(next));
    },
    [go, setChoice],
  );

  return (
    <>
      {folder && isTask(folder) && <TaskParts folder={folder} path={place.path} />}
      <header className="top">
        <a className="brand" href={homeAddress}>
          flume
        </a>
        {repos && choice !== null && (
          <select
            aria-label="Project"
            value={choice}
            onChange={(event) => pick(event.target.value)}
          >
            {repos.map((repo) => (
              <option key={repo.name} value={repo.name}>
                {repo.name}
              </option>
            ))}
            <option value={ALL}>All projects</option>
          </select>
        )}
        {loggedIn && (
          <button type="button" onClick={logOut}>
            Log out
          </button>
        )}
      </header>
      <main>
        {repos && choice !== null && <Search key={`${at.key} ${choice}`} choice={choice} go={go} />}
        {page === undefined ? (
          <p className="muted">Loading...</p>
        ) : page.type === "repos" ? (
          <ReposPage repos={repos ?? []} recent={page.recent} />
        ) : page.type === "folder" ? (
          <FolderPage key={at.key} {...page} />
        ) : page.type === "doc" ? (
          <DocPage key={at.key} {...page} />
        ) : (
          <div role="alert">
            <h1 className="section">{page.status === 404 ? "Not found" : "Cannot show this"}</h1>
            <p>
              {page.status === 404
                ? "There is nothing to show at this address."
                : page.status === 0
                  ? "The daemon did not answer."
                  : page.message}
            </p>
            <p>
              <a href={homeAddress}>Back to the documents</a>
            </p>
          </div>
        )}
      </main>
    </>
  );
}
