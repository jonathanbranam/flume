// The requests that look at whole repositories (dmqu): every file that can be shown, and those changed
// last. They take long in a large repo, so they hold up no other request and share their work.
import { realpathSync, statSync } from "node:fs";
import { join } from "node:path";
import { gitInBackground } from "../core/git.ts";
import {
  type Kind,
  LIST_ARGS,
  listedPaths,
  pathsIn,
  type Repo,
  type Shown,
  shownFile,
} from "../core/showable.ts";

/** How many files are looked at before other requests get their turn. */
const SLICE = 200;
/** How many files Recently changed shows. */
const RECENT = 10;

export interface Listed {
  repo: string;
  path: string;
  kind: Kind;
  changed: string;
}

export interface WholeRepo {
  /** Every file of the repos that can be shown and is not hidden. */
  files(repos: Repo[]): Promise<Listed[]>;
  /** The files of the repos changed last, newest first. */
  recent(repos: Repo[]): Promise<Listed[]>;
  /** End the work that goes on; its requests fail. */
  close(): void;
}

/**
 * Runs the work of one key at most once at a time. Who asks during a run gets the one that starts
 * after it, together with all others who do: no answer is older than its question.
 */
export function sharedRuns<T>() {
  const running = new Map<string, Promise<T>>();
  const waiting = new Map<string, Promise<T>>();
  const start = (key: string, work: () => Promise<T>): Promise<T> => {
    const run = work().finally(() => running.delete(key));
    running.set(key, run);
    return run;
  };
  return (key: string, work: () => Promise<T>): Promise<T> => {
    const next = waiting.get(key);
    if (next) return next;
    const now = running.get(key);
    if (!now) return start(key, work);
    const after = () => {
      waiting.delete(key);
      return start(key, work);
    };
    const queued = now.then(after, after);
    waiting.set(key, queued);
    return queued;
  };
}

export function createWholeRepo(): WholeRepo {
  let closed = false;
  const stops = new Set<() => void>();
  const share = sharedRuns<Shown[]>();

  const goOn = () => {
    if (closed) throw new Error("the daemon is stopping");
  };

  const list = async (dir: string): Promise<Set<string>> => {
    goOn();
    const { done, stop } = gitInBackground(dir, LIST_ARGS);
    stops.add(stop);
    try {
      return pathsIn(await done);
    } finally {
      stops.delete(stop);
    }
  };

  /** What `look` gives for each item, letting other requests in after every slice. */
  const each = async <A, B>(items: A[], look: (item: A) => B | undefined): Promise<B[]> => {
    const out: B[] = [];
    for (let at = 0; at < items.length; at += SLICE) {
      if (at > 0) await new Promise((next) => setImmediate(next));
      goOn();
      for (const item of items.slice(at, at + SLICE)) {
        const found = look(item);
        if (found !== undefined) out.push(found);
      }
    }
    return out;
  };

  const everyFile = async (dir: string): Promise<Shown[]> => {
    const paths = await list(dir);
    return each(listedPaths(paths), (path) => shownFile(dir, paths, path));
  };

  const newest = async (dir: string): Promise<Shown[]> => {
    const paths = await list(dir);
    const timed = await each(listedPaths(paths), (path) => {
      try {
        // The time of the file behind a symbolic link, as shownFile gives it.
        return { path, at: statSync(realpathSync(join(dir, path))).mtime.getTime() };
      } catch {
        return undefined;
      }
    });
    // Files of one time stay in the order of their paths.
    timed.sort((a, b) => b.at - a.at);
    const out: Shown[] = [];
    for (let at = 0; at < timed.length && out.length < RECENT; at += SLICE) {
      if (at > 0) await new Promise((next) => setImmediate(next));
      goOn();
      for (const { path } of timed.slice(at, at + SLICE)) {
        const shown = out.length < RECENT && shownFile(dir, paths, path);
        if (shown) out.push(shown);
      }
    }
    return out;
  };

  /** One repo after the other, each run shared with the other requests for it. */
  const ofAll = async (
    repos: Repo[],
    what: string,
    work: (dir: string) => Promise<Shown[]>,
  ): Promise<Listed[]> => {
    const out: Listed[] = [];
    for (const { name, dir } of repos)
      for (const { path, kind, changed } of await share(`${what} ${dir}`, () => work(dir)))
        out.push({ repo: name, path, kind, changed });
    return out;
  };

  return {
    files: (repos) => ofAll(repos, "files", everyFile),
    recent: async (repos) =>
      (await ofAll(repos, "recent", newest))
        .sort((a, b) => b.changed.localeCompare(a.changed))
        .slice(0, RECENT),
    close: () => {
      closed = true;
      for (const stop of stops) stop();
    },
  };
}
