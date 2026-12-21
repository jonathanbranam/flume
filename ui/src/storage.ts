// What the device remembers: the picked project and the last documents opened.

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
