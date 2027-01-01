// What the page at a place shows, read from the daemon.
import {
  ApiError,
  type Doc,
  type FileEntry,
  type Folder,
  getDoc,
  getFiles,
  getFolder,
} from "./api.ts";
import { folderAddress, type Place } from "./paths.ts";

export type Page =
  | { type: "repos"; files: FileEntry[] }
  | { type: "folder"; folder: Folder; files?: FileEntry[] }
  | { type: "doc"; doc: Doc; files: FileEntry[] }
  | { type: "error"; status: number; message: string };

async function folderPage(repo: string, path: string): Promise<Page> {
  // The top of a repo lists what changed last in it, too.
  const [folder, files] = await Promise.all([
    getFolder(repo, path),
    path === "" ? getFiles(repo) : undefined,
  ]);
  return { type: "folder", folder, files };
}

async function read({ repo, path, folder }: Place): Promise<Page> {
  if (repo === undefined) return { type: "repos", files: await getFiles() };
  if (folder) return folderPage(repo, path);
  try {
    // With hidden files, as a link in the document may lead to one.
    const [doc, files] = await Promise.all([getDoc(repo, path), getFiles(repo, true)]);
    return { type: "doc", doc, files };
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 404) throw error;
    // An address of a folder written without its last slash.
    const page = await folderPage(repo, path).catch(() => {
      throw error;
    });
    history.replaceState(history.state, "", folderAddress(repo, path) + location.hash);
    return page;
  }
}

export const failure = (error: unknown): Page => ({
  type: "error",
  status: error instanceof ApiError ? error.status : 0,
  message: error instanceof Error ? error.message : String(error),
});

export const load = (place: Place): Promise<Page> => read(place).catch(failure);
