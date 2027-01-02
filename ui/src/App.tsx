import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { OnPage } from "./Answer.tsx";
import { type Folder, getChanges, getLoggedIn, getRepos, logOut, type Repo } from "./api.ts";
import { isTask } from "./folder.ts";
import { type Ask, follow, PAUSE } from "./follow.ts";
import {
  askAbout,
  type Following,
  failure,
  holdingBack,
  isFollowing,
  load,
  loadAgain,
  looksSame,
  NOT_LOADED,
  type Page,
} from "./load.ts";
import { DocPage, FolderPage, ReposPage } from "./pages.tsx";
import { TaskParts } from "./parts.tsx";
import {
  dirName,
  folderAddress,
  homeAddress,
  type Place,
  parsePlace,
  waitingAddress,
} from "./paths.ts";
import { keepingPlace } from "./place.ts";
import { type Location, savedPosition, useRouter } from "./router.ts";
import { Search } from "./Search.tsx";
import { ALL, addRecent, forgetDrafts, readChoice, writeChoice } from "./storage.ts";
import { useTitle } from "./title.ts";
import { selectedRequests, stayingRequests, WaitingPage } from "./Waiting.tsx";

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

/**
 * What is at the place, as it was loaded and then as it is on disk, and how many requests wait on the
 * human: the last number known. `release` lets the scroll go.
 */
function usePage(
  at: Location,
  place: Place | undefined,
  release: RefObject<() => void>,
): { page: Page | undefined; number: number | undefined; stale: boolean; onPage: OnPage } {
  const [number, setNumber] = useState<number>();
  const timer = useRef<ReturnType<typeof follow>>(undefined);
  /**
   * The page as it was last loaded, which the timer asks about; as it is drawn, or nothing while an
   * error stands there; and its address.
   */
  const last = useRef<{ page: Following; drawn?: Following; pathname: string }>(undefined);
  /** What an answer given on the page needs of it; always the same object. */
  const [onPage] = useState<OnPage>(() => ({
    inPlace: (change, held) => {
      release.current();
      keepingPlace(() => flushSync(change), held);
    },
    askNow: () => timer.current?.askNow(),
  }));
  const { inPlace } = onPage;
  /** Whether the daemon gave no answer, on the page of the requests. */
  const [stale, setStale] = useState(false);
  const [shown, setShown] = useState<{ key: string; page: Page }>();
  const kept = at.how === "return" ? seen.get(at.pathname) : undefined;

  // biome-ignore lint/correctness/useExhaustiveDependencies: one load for each move.
  useEffect(() => {
    if (!place || kept) return;
    let stale = false;
    load(place).then((page) => {
      if (stale) return;
      // Requests that could not be loaded are loaded anew when the page is reached again.
      if (!(place.waiting && page.type === "error")) seen.set(at.pathname, page);
      if (page.type === "doc") addRecent(page.doc);
      if (page.type === "waiting") setNumber(page.requests.length);
      setShown({ key: at.key, page });
    });
    return () => {
      stale = true;
    };
  }, [at.key, place === undefined]);

  // What was drawn since the page was reached is newer than what was kept.
  const page = shown?.key === at.key ? shown.page : kept;
  // The requests are always there to show: when they could not be loaded, the timer loads them.
  const following = isFollowing(page) || (place?.waiting === true && page?.type === "error");

  // biome-ignore lint/correctness/useExhaustiveDependencies: one timer for each move.
  useEffect(() => {
    const begin = (page: Following) => ({ page, drawn: page, pathname: at.pathname });
    last.current = isFollowing(kept) ? begin(kept) : undefined;
    setStale(false);
    /** Draws the page as it was last loaded, but for what the reader's selection holds back. */
    const draw = () => {
      const now = last.current;
      if (!now) return;
      const { drawn, page } = now;
      const next = drawn ? holdingBack(drawn, page, selectedRequests(), stayingRequests()) : page;
      if (drawn && looksSame(drawn, next)) return;
      inPlace(() => setShown({ key: at.key, page: next }));
      now.drawn = next;
    };
    const ask: Ask = async (about, signal) => {
      const shown = about.page ? last.current : undefined;
      const asked = shown && askAbout(shown.page);
      const now = await getChanges(asked, about.number || (about.page && !asked), signal);
      // The answer to a question that was given up is older than what is known.
      signal.throwIfAborted();
      if (now.waiting !== undefined) setNumber(now.waiting);
      const again = shown && loadAgain(shown.page, now);
      if (!again) return undefined;
      return async (signal) => {
        const next = await again(signal);
        return () => {
          if (next.type === "waiting") setNumber(next.requests.length);
          shown.page = next;
          seen.set(shown.pathname, next);
          draw();
        };
      };
    };
    let failing = false;
    const onAnswer = (failed: boolean) => {
      if (failed !== failing && last.current) inPlace(() => setStale(failed));
      failing = failed;
    };
    const following = follow(ask, {
      kept: last.current !== undefined,
      // On the page of the requests, what is selected holds back only the requests it touches.
      ...(place?.waiting && { numberPause: PAUSE, onSelection: draw, onAnswer }),
    });
    timer.current = following;
    return following.stop;
  }, [at.key]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: once for each page, when it is there.
  useEffect(() => {
    // Not `kept`: that is there too once a page that back led to has loaded.
    if (last.current || !following) return;
    const { pathname } = at;
    last.current = isFollowing(page)
      ? { page, drawn: page, pathname }
      : { page: NOT_LOADED, pathname };
    timer.current?.join();
  }, [at.key, following]);

  return { page, number, stale, onPage };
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

/** The way to what waits on the human, on every page, with how many requests that is. */
function WaitingLink({ number }: { number: number | undefined }) {
  const name = "Waiting on you";
  return (
    <a className="waiting" href={waitingAddress} aria-label={number ? `${name}, ${number}` : name}>
      Waiting{number ? <span className="count">{number}</span> : null}
    </a>
  );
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
  const home = place.repo === undefined && !place.waiting;
  const elsewhere = home && choice !== null && choice !== ALL;
  useEffect(() => {
    if (repos && elsewhere) go(folderAddress(choice), true);
  }, [repos, elsewhere, choice, go]);

  const waiting = home && choice !== ALL;
  const release = useRef(() => {});
  const {
    page = failed,
    number,
    stale,
    onPage,
  } = usePage(at, waiting ? undefined : place, release);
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
        <WaitingLink number={number} />
        {loggedIn && (
          <button
            type="button"
            onClick={() => {
              forgetDrafts();
              void logOut();
            }}
          >
            Log out
          </button>
        )}
      </header>
      <main>
        {repos && choice !== null && <Search key={`${at.key} ${choice}`} choice={choice} go={go} />}
        {page === undefined ? (
          <p className="muted">Loading...</p>
        ) : page.type === "waiting" ? (
          <WaitingPage key={at.key} {...page} {...onPage} stale={stale} />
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
