import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { BrokenLayers, type Layer, mergeLayers, renderSection, sectionBody } from "./layers.ts";
import { flumeRoot, rel } from "./layout.ts";
import { chainFolders, ownLayerFolders } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";

/** The base layer: the documents flume ships, read at run time. */
export const SHIPPED_DIR = fileURLToPath(new URL("../../base", import.meta.url));

/** How errors and sources name a built-in file. */
const SHIPPED = "flume's own base";

export function plainName(what: string, v: string): void {
  if (v !== "" && !SEGMENT_RE.test(v)) throw new Error(`${what} '${v}' is not a plain name`);
}

/**
 * The existing files of the document `doc` (such as workflow.md or roles/worker.md), lowest layer
 * first: base, workspace packs, workspace (workspace/), project packs, project (projects/PROJECT/). With
 * no root, base only.
 */
export function documentFiles(
  root: string | undefined,
  project: string,
  doc: string,
): { path: string; file: string }[] {
  plainName("project", project);
  const all = [{ path: join(SHIPPED_DIR, doc), file: `${SHIPPED}/${doc}` }];
  if (root !== undefined) {
    for (const d of chainFolders(root, project))
      all.push({ path: join(flumeRoot(root), d, doc), file: rel(root, d, doc) });
  }
  return all.filter((f) => existsSync(f.path));
}

export const layersOf = (root: string | undefined, project: string, doc: string): Layer[] =>
  documentFiles(root, project, doc).map((f) => ({
    file: f.file,
    text: readFileSync(f.path, "utf8"),
  }));

/** The merged document, or undefined when no layer has it. Throws BrokenLayers. */
export function readDocument(root: string | undefined, project: string, doc: string) {
  const r = mergeLayers(layersOf(root, project, doc));
  if (r.errors.length > 0) throw new BrokenLayers(r.errors);
  return r.doc;
}

/** The merged document as Markdown; "" when no layer has it. */
export function documentText(root: string | undefined, project: string, doc: string): string {
  const d = readDocument(root, project, doc);
  return d ? renderSection(d) : "";
}

export interface PrimeDocuments {
  /** workflow.md, merged. */
  workflow: string;
  /** project.md, merged; "" with no project. */
  project: string;
  /** roles/ROLE.md, merged; "" with no role or no file. */
  role: string;
  /** The text under the H1 of first-prompt.md. */
  first_prompt: string;
}

/**
 * The documents prime and the launcher use, placeholders unfilled. Every error of every one of
 * them is reported together. With no root, the base documents only.
 */
export function primeDocuments(
  root: string | undefined,
  project: string,
  role: string,
): PrimeDocuments {
  plainName("project", project);
  plainName("role", role);
  const errors: BrokenLayers["errors"] = [];
  const merged = (doc: string) => {
    const r = mergeLayers(layersOf(root, project, doc));
    errors.push(...r.errors);
    return r.doc;
  };
  const text = (doc: string) => {
    const d = merged(doc);
    return d ? renderSection(d) : "";
  };
  const first = merged("first-prompt.md");
  const out = {
    workflow: text("workflow.md"),
    project: project ? text("project.md") : "",
    role: role ? text(`roles/${role}.md`) : "",
    first_prompt: first ? sectionBody(first).replace(/\n+$/, "") : "",
  };
  if (errors.length > 0) throw new BrokenLayers(errors);
  return out;
}

/** Workflow, project and role text joined by a blank line, empty ones left out. */
export const joinedText = (d: PrimeDocuments): string =>
  [d.workflow, d.project, d.role].filter((x) => x !== "").join("\n");

export function listFiles(dir: string): string[] {
  try {
    return readdirSync(dir).sort();
  } catch {
    return [];
  }
}

/** The names of the project folders of the flume root that are plain names. */
export const projectNames = (root: string): string[] =>
  listFiles(join(flumeRoot(root), "projects")).filter((p) => SEGMENT_RE.test(p));

const TOP = ["workflow.md", "project.md", "first-prompt.md"];

/**
 * Every layered document file of the tasks repo (in each layer folder, packs included), by the name
 * it merges under, the project whose chain it ends ("" for workspace/) and the folder it is in.
 * Guides are listed separately.
 */
export function layeredDocs(root: string): { project: string; doc: string; folder: string }[] {
  const out: { project: string; doc: string; folder: string }[] = [];
  for (const project of ["", ...projectNames(root)])
    for (const folder of ownLayerFolders(root, project)) {
      const dir = join(flumeRoot(root), folder);
      const inFolder = (sub: string) =>
        listFiles(join(dir, sub))
          .filter((f) => f.endsWith(".md") && SEGMENT_RE.test(f))
          .map((f) => `${sub}/${f}`);
      const docs = [...TOP, ...inFolder("roles"), ...inFolder("templates")];
      for (const doc of docs) if (existsSync(join(dir, doc))) out.push({ project, doc, folder });
    }
  return out;
}

/** One problem per merge error in the layered files other than guides. */
export function checkDocuments(root: string): { file: string; errors: BrokenLayers["errors"] }[] {
  return layeredDocs(root).map(({ project, doc, folder }) => {
    // Report each file's own errors only: lower files are checked in their own turn.
    const file = rel(root, folder, doc);
    const r = mergeLayers(layersOf(root, project, doc));
    return { file, errors: r.errors.filter((e) => e.file === file) };
  });
}
