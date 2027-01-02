// What a page reads from its folder's reply: whether it is a task's, the task's parts, and the
// files before and after one.
import type { Folder } from "./api.ts";

export type Part = { name: string; path: string };

/** Every task has both files; other tools have a task.yaml, too. */
export const isTask = (folder: Folder): boolean =>
  ["task.yaml", "body.md"].every((name) => folder.files.some((file) => file.name === name));

const place = (part: Part) => (part.name === "body" ? 0 : part.name === "comments" ? 2 : 1);

/** Each Markdown file: body first, comments last, the others in the folder's order. */
export const taskParts = (folder: Folder): Part[] =>
  folder.files
    .filter((file) => file.kind === "markdown")
    .map(({ name, path }) => ({ name: name.replace(/\.md$/i, ""), path }))
    .sort((a, b) => place(a) - place(b));

/** The files before and after the one at `path`, in the folder's order. */
export function neighbours(folder: Folder, path: string): { previous?: Part; next?: Part } {
  // An image opens with no page around it to go on from.
  const files = folder.files.filter((file) => file.kind !== "image");
  const at = files.findIndex((file) => file.path === path);
  return at < 0 ? {} : { previous: files[at - 1], next: files[at + 1] };
}
