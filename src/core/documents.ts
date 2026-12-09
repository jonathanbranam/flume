import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseGuide } from "./guides.ts";
import {
  BrokenLayers,
  type Layer,
  mergeLayers,
  renderSection,
  type Section,
  sectionBody,
} from "./layers.ts";
import { flumeRoot, rel } from "./layout.ts";
import { splitMoved } from "./moved.ts";
import { chainFolders, ownLayerFolders } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";
import { chosenWorkflow, STANDARD, workflowDoc } from "./workflows.ts";

/** The base layer: the documents flume ships, read at run time. */
export const SHIPPED_DIR = fileURLToPath(new URL("../../base", import.meta.url));

/** How errors and sources name a built-in file. */
const SHIPPED = "flume's own base";

export function plainName(what: string, v: string): void {
  if (v !== "" && !SEGMENT_RE.test(v)) throw new Error(`${what} '${v}' is not a plain name`);
}

/**
 * The existing files of the document `doc` (such as project.md or roles/worker.md), lowest layer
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

const readLayer = (f: { path: string; file: string }): Layer => ({
  file: f.file,
  text: readFileSync(f.path, "utf8"),
});

const readLayers = (root: string | undefined, project: string, doc: string): Layer[] =>
  documentFiles(root, project, doc).map(readLayer);

/** A workflows/NAME.md as a layer: its front matter checked and taken off. */
function workflowLayer(name: string, f: { path: string; file: string }): Layer {
  const r = parseGuide(name, readFileSync(f.path, "utf8"));
  if (!r.ok) return { file: f.file, text: "", error: r.error };
  return { file: f.file, text: r.guide.body, lineOffset: r.offset };
}

/**
 * The layers of the workflow `name`, lowest first. The standard workflow also reads each folder's
 * workflow.md, just before the folder's workflows/standard.md.
 */
function workflowLayers(root: string | undefined, project: string, name: string): Layer[] {
  const doc = workflowDoc(name);
  const files = documentFiles(root, project, doc);
  if (name !== STANDARD || root === undefined) return files.map((f) => workflowLayer(name, f));

  const old = documentFiles(root, project, "workflow.md");
  const split = splitMoved(old.map(readLayer));
  const out = files
    .filter((f) => f.path === join(SHIPPED_DIR, doc))
    .map((f) => workflowLayer(name, f));
  for (const folder of chainFolders(root, project)) {
    const dir = join(flumeRoot(root), folder);
    const workflow = split[old.findIndex((f) => f.path === join(dir, "workflow.md"))]?.workflow;
    if (workflow) out.push(workflow);
    out.push(...files.filter((f) => f.path === join(dir, doc)).map((f) => workflowLayer(name, f)));
  }
  return out;
}

/**
 * The layers of a document as they are merged: a workflow's as above, and orientation.md's with
 * any old "## Using flume" overlay moved to it from workflow.md (moved.ts).
 */
export function layersOf(root: string | undefined, project: string, doc: string): Layer[] {
  const workflow = /^workflows\/(.+)\.md$/.exec(doc);
  if (workflow) return workflowLayers(root, project, workflow[1] as string);
  if (doc !== "orientation.md" || root === undefined) return readLayers(root, project, doc);

  const files = documentFiles(root, project, doc);
  const workflows = documentFiles(root, project, "workflow.md");
  const split = splitMoved(readLayers(root, project, "workflow.md"));
  let out = files.filter((f) => f.path === join(SHIPPED_DIR, doc)).map(readLayer);
  // Folder by folder, a moved section first, so the folder's own orientation.md wins.
  for (const folder of chainFolders(root, project)) {
    const dir = join(flumeRoot(root), folder);
    const s = split[workflows.findIndex((f) => f.path === join(dir, "workflow.md"))];
    if (s?.removes) out = [{ file: s.moved?.file as string, text: "# Using flume\n" }];
    else if (s?.moved) out.push(s.moved);
    out.push(...files.filter((f) => f.path === join(dir, doc)).map(readLayer));
  }
  return out;
}

/** The overlay files whose "## Using flume" is read from workflow.md. */
export function movedSections(root: string): string[] {
  const files = ["", ...projectNames(root)].flatMap((project) =>
    splitMoved(readLayers(root, project, "workflow.md")).flatMap((s) => s.moved?.file ?? []),
  );
  return [...new Set(files)];
}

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

/**
 * What prime puts in its elements, each "" when no layer has anything under the document's H1.
 */
export interface PrimeDocuments {
  /** orientation.md, merged. */
  orientation: string;
  /** workspace.md, merged. */
  workspace: string;
  /** project.md, merged; "" with no project. */
  project: string;
  /** The workflow flume.yaml chooses, merged. */
  workflow: string;
  /** roles/ROLE.md, merged; "" with no role or no file. */
  role: string;
  /** The text under the H1 of first-prompt.md. */
  first_prompt: string;
}

/** A document with nothing under its H1 (the built-in workspace.md) says nothing to an agent. */
export const bareTitle = (d: Section): boolean => d.text === "" && d.children.length === 0;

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
    return d && !bareTitle(d) ? renderSection(d) : "";
  };
  const chosen = root === undefined ? STANDARD : chosenWorkflow(root, project);
  const first = merged("first-prompt.md");
  const out = {
    orientation: text("orientation.md"),
    workspace: text("workspace.md"),
    project: project ? text("project.md") : "",
    workflow: text(workflowDoc(chosen)),
    role: role ? text(`roles/${role}.md`) : "",
    first_prompt: first ? sectionBody(first).replace(/\n+$/, "") : "",
  };
  if (errors.length > 0) throw new BrokenLayers(errors);
  return out;
}

/** The documents' texts in prime's order joined by a blank line, empty ones left out. */
export const joinedText = (d: PrimeDocuments): string =>
  [d.orientation, d.workspace, d.project, d.workflow, d.role].filter((x) => x !== "").join("\n");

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

const TOP = ["orientation.md", "workspace.md", "project.md", "workflow.md", "first-prompt.md"];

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
      const docs = [
        ...TOP,
        ...inFolder("roles"),
        ...inFolder("templates"),
        ...inFolder("workflows"),
      ];
      for (const doc of docs) if (existsSync(join(dir, doc))) out.push({ project, doc, folder });
    }
  return out;
}

/** One problem per merge error in the layered files other than guides. */
export function checkDocuments(root: string): { file: string; errors: BrokenLayers["errors"] }[] {
  return layeredDocs(root).map(({ project, doc, folder }) => {
    // Report each file's own errors only: lower files are checked in their own turn.
    const file = rel(root, folder, doc);
    // A workflow.md may hold a section that is merged into orientation.md.
    const docs = doc === "workflow.md" ? [workflowDoc(STANDARD), "orientation.md"] : [doc];
    const errors = docs.flatMap((d) => mergeLayers(layersOf(root, project, d)).errors);
    return { file, errors: errors.filter((e) => e.file === file) };
  });
}
