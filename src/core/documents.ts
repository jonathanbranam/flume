import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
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
import { chainFolders, layerFolder, ownLayerFolders, packFolders, packsFolder } from "./packs.ts";
import { SEGMENT_RE } from "./prime.ts";
import { chosenWorkflow, STANDARD, workflowDoc, workflowFolders } from "./workflows.ts";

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

/**
 * A workflow's workflow.md as a layer: its front matter checked and taken off. A file that
 * overlays a lower layer's needs none.
 */
function workflowLayer(name: string, f: { path: string; file: string }, overlay: boolean): Layer {
  const text = readFileSync(f.path, "utf8");
  if (overlay && !/^---[ \t]*\r?\n/.test(text)) return { file: f.file, text };
  const r = parseGuide(name, text);
  if (!r.ok) return { file: f.file, text: "", error: r.error };
  return { file: f.file, text: r.guide.body, lineOffset: r.offset };
}

/** The layers of a document as they are merged: a workflow's as above, the others as written. */
export function layersOf(root: string | undefined, project: string, doc: string): Layer[] {
  const workflow = /^workflows\/([^/]+)\/workflow\.md$/.exec(doc);
  if (!workflow) return readLayers(root, project, doc);
  return documentFiles(root, project, doc).map((f, i) =>
    workflowLayer(workflow[1] as string, f, i > 0),
  );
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

const TOP = ["orientation.md", "workspace.md", "project.md", "first-prompt.md"];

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
        ...workflowFolders(dir).map(workflowDoc),
        // A layer may hold only a workflow's instructions or templates, with no workflow.md.
        ...listFiles(join(dir, "workflows"))
          .filter((w) => SEGMENT_RE.test(w))
          .flatMap((w) => [
            ...inFolder(`workflows/${w}/instructions`),
            ...inFolder(`workflows/${w}/templates`),
          ]),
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
    const { errors } = mergeLayers(layersOf(root, project, doc));
    return { file, errors: errors.filter((e) => e.file === file) };
  });
}

/**
 * One problem per folder workflows/NAME, of a layer or a pack in use, that is no workflow: no
 * workflow.md for NAME in the base or in a chain the folder is part of.
 */
export function checkWorkflowFolders(root: string): { path: string; message: string }[] {
  const projects = projectNames(root);
  const has = (project: string, doc: string) => documentFiles(root, project, doc).length > 0;
  return ["", ...projects].flatMap((project) =>
    ownLayerFolders(root, project).flatMap((folder) =>
      listFiles(join(flumeRoot(root), folder, "workflows"))
        .filter((name) => {
          const dir = join(flumeRoot(root), folder, "workflows", name);
          if (!SEGMENT_RE.test(name) || !statSync(dir).isDirectory()) return false;
          // A workspace folder may be completed by any project.
          const chains = project ? [project] : ["", ...projects];
          return !chains.some((p) => has(p, workflowDoc(name)));
        })
        .map((name) => ({
          path: rel(root, folder, "workflows", name),
          message: `no layer has a workflow.md for ${name}, so flume ignores this folder; a workflow needs a workflow.md`,
        })),
    ),
  );
}

/** The files of a layer folder `dir` (absolute) in the form before 0.36.0, with their new paths. */
export function oldWorkflowFiles(dir: string): { file: string; to: string }[] {
  const named = listFiles(join(dir, "workflows"))
    .filter((f) => f.endsWith(".md") && SEGMENT_RE.test(f))
    .map((f) => ({ file: `workflows/${f}`, to: workflowDoc(f.slice(0, -3)) }));
  const top = existsSync(join(dir, "workflow.md"))
    ? [{ file: "workflow.md", to: workflowDoc(STANDARD) }]
    : [];
  return [...top, ...named];
}

/** One problem per workflow file still in the old form, in any layer folder, every pack included. */
export function checkOldWorkflows(root: string): { path: string; message: string }[] {
  const layers = ["", ...projectNames(root)].flatMap((p) => [
    layerFolder(p),
    ...packFolders(root, p).map((n) => `${packsFolder(p)}/${n}`),
  ]);
  return layers.flatMap((folder) =>
    oldWorkflowFiles(join(flumeRoot(root), folder)).map(({ file, to }) => ({
      path: rel(root, folder, file),
      message: `an old form of workflow file, which flume does not read; move it to ${rel(root, folder, to)}`,
    })),
  );
}
