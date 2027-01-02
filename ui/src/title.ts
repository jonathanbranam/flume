// The title of a page: what sets it apart comes first, as a browser tab cuts off the end.
import { useEffect, useState } from "react";
import { parse } from "yaml";
import { type Folder, getDoc } from "./api.ts";
import { isTask } from "./folder.ts";
import type { Page } from "./load.ts";
import { baseName, dirName, joinPath, type Place } from "./paths.ts";

/** `task`: the folder of the task the page belongs to, and the task's title once it is known. */
export function pageTitle(place: Place, task?: { path: string; title?: string }): string {
  const { repo, path } = place;
  if (place.waiting) return "Waiting on you - flume";
  if (repo === undefined) return "flume";
  const nameOf = (folder: string) => baseName(folder) || repo;
  const named = (...names: string[]) => [...names, "flume"].join(" - ");
  if (path === "") return named(repo);
  if (task) {
    const name = task.title ?? nameOf(task.path);
    return path === task.path ? named(name) : named(baseName(path).replace(/\.md$/i, ""), name);
  }
  if (place.folder) return named(`${baseName(path)}/`, repo);
  return named(baseName(path), nameOf(dirName(path)));
}

/** The title in a task.yaml; undefined when it has none to show. */
function titleIn(text = ""): string | undefined {
  const title: unknown = parse(text)?.title;
  return (typeof title === "string" && title.trim()) || undefined;
}

/** The title of the task in `folder`, asked for once for each visit to the task. */
function useTaskTitle(folder: Folder | undefined): string | undefined {
  const [known, setKnown] = useState<{ repo: string; path: string; title: string }>();
  // Not the folder itself: each page of the task brings a new object.
  const repo = folder?.repo;
  const path = folder?.path;
  useEffect(() => {
    if (repo === undefined || path === undefined) return;
    let left = false;
    getDoc(repo, joinPath(path, "task.yaml") as string)
      .then((doc) => {
        const title = titleIn(doc.text);
        if (title && !left) setKnown({ repo, path, title });
      })
      .catch(() => {}); // The folder's name stays in its place.
    return () => {
      left = true;
      setKnown(undefined);
    };
  }, [repo, path]);
  return known?.repo === repo && known?.path === path ? known?.title : undefined;
}

/** Names the page, at once by its address, and by its task's title when that has come. */
export function useTitle(place: Place, page: Page | undefined, folder: Folder | undefined) {
  const task = folder && isTask(folder) ? folder : undefined;
  const title = useTaskTitle(task);
  // The address of a folder may have been written without its last slash.
  const shown = { ...place, folder: place.folder || page?.type === "folder" };
  const name = pageTitle(shown, task && { path: task.path, title });
  useEffect(() => {
    document.title = name;
  }, [name]);
}
