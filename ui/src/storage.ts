// What the device remembers: the picked project and the last documents opened; and what the tab does:
// what was typed for a request and not sent.

/** The picker's "All projects". No folder has this name. */
export const ALL = "*";

export type Recent = { repo: string; path: string };

const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // No storage: nothing is remembered.
  }
};

export const readChoice = () => read("flume.repo");
export const writeChoice = (choice: string) => write("flume.repo", choice);

export function readRecent(): Recent[] {
  try {
    const list = JSON.parse(read("flume.recent") ?? "[]");
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function addRecent({ repo, path }: Recent) {
  const rest = readRecent().filter((item) => item.repo !== repo || item.path !== path);
  write("flume.recent", JSON.stringify([{ repo, path }, ...rest].slice(0, 8)));
}

/** What was typed for a request, with what the page needs of that when it is gone. */
export type Draft = {
  id: string;
  key: string;
  title: string;
  folder: string;
  since: string;
  approval: boolean;
  text: string;
};
const DRAFT = "flume.draft.";

/** Runs on the tab's storage; without one nothing is remembered. */
function inTab<T>(run: (storage: Storage) => T, without: T): T {
  try {
    return run(sessionStorage);
  } catch {
    return without;
  }
}
const draftIn = (text: string | null): Draft | undefined => {
  try {
    const draft = JSON.parse(text ?? "null");
    return typeof draft?.text === "string" && typeof draft.key === "string" ? draft : undefined;
  } catch {
    return undefined;
  }
};
const draftNames = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, n) => storage.key(n) ?? "").filter((name) =>
    name.startsWith(DRAFT),
  );

export const writeDraft = (draft: Draft) =>
  inTab((tab) => tab.setItem(DRAFT + draft.key, JSON.stringify(draft)), undefined);
export const readDraft = (key: string) =>
  inTab((tab) => draftIn(tab.getItem(DRAFT + key)), undefined);
export const forgetDraft = (key: string) => inTab((tab) => tab.removeItem(DRAFT + key), undefined);
export const readDrafts = () =>
  inTab<Draft[]>(
    (tab) =>
      draftNames(tab)
        .map((name) => draftIn(tab.getItem(name)))
        .filter((draft) => draft !== undefined)
        .sort((a, b) => (a.since < b.since ? -1 : 1)),
    [],
  );
export const forgetDrafts = () =>
  inTab((tab) => {
    for (const name of draftNames(tab)) tab.removeItem(name);
  }, undefined);
