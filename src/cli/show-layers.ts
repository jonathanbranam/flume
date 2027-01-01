import { bareTitle, layersOf } from "../core/documents.ts";
import { guideLayers } from "../core/guides.ts";
import { BrokenLayers, type Layer, mergeLayers, type Section } from "../core/layers.ts";
import { templateDoc } from "../core/parts.ts";
import { SEGMENT_RE } from "../core/prime.ts";
import { instructionsDoc } from "../core/steps.ts";
import { chosenWorkflow, workflowDoc } from "../core/workflows.ts";
import { findRoot } from "./root.ts";

/** The documents --layers can print: the name the command takes, and what it reads. */
export type Target =
  | "orientation"
  | "workspace"
  | "project"
  | "workflow"
  | "step"
  | "first-prompt"
  | "role"
  | "guide"
  | "template";

export interface LayerOptions {
  project?: string;
  json?: boolean;
  /** With --json, an object keyed by document even when there is one (prime). */
  keyed?: boolean;
}

/** The layers of one document, lowest first, and the document's path for messages. */
function layersFor(
  root: string,
  { target, arg, workflow }: Doc,
  project: string,
): { doc: string; layers: Layer[] } {
  const named = (doc: string) => ({ doc, layers: layersOf(root, project, doc) });
  const flow = () => workflow ?? chosenWorkflow(root, project);
  switch (target) {
    case "orientation":
      return named("orientation.md");
    case "workspace":
      return named("workspace.md");
    case "workflow":
      return named(workflowDoc(flow()));
    case "project":
      return named("project.md");
    case "first-prompt":
      return named("first-prompt.md");
    case "role":
      if (!SEGMENT_RE.test(arg as string)) throw new Error(`role '${arg}' is not a plain name`);
      return named(`roles/${arg}.md`);
    case "template":
      return named(templateDoc(root, project, flow(), arg as string));
    case "step":
      return named(instructionsDoc(flow(), arg as string));
    case "guide": {
      if (!SEGMENT_RE.test(arg as string)) throw new Error(`guide '${arg}' is not a plain name`);
      const found = guideLayers(root, project, arg as string);
      if ("error" in found) throw new Error(found.error);
      return { doc: `guides/${arg}.md`, layers: found.layers };
    }
  }
}

/**
 * One section and its children as Markdown, each heading preceded by a line naming the files its
 * text came from. Without a heading (the first prompt's H1), only its own text is marked.
 */
function marked(s: Section, heading: boolean): string {
  const from = `<!-- from: ${s.sources.join(", ")} -->`;
  const kids = s.children.map((c) => marked(c, true));
  const own = s.text ? `${s.text}\n` : "";
  if (!heading)
    return [s.text ? `${from}\n${own}` : "", ...kids].filter((x) => x !== "").join("\n");
  const body = [own, ...kids].filter((x) => x !== "").join("\n");
  return `${from}\n${"#".repeat(s.level)} ${s.name}\n${body ? `\n${body}` : ""}`;
}

/**
 * The merged document as --layers prints it: the text prime uses (the first prompt is the text
 * under its H1) with the source of each section. Placeholders are left as written.
 */
function text(target: Target, doc: Section): string {
  return `${marked(doc, target !== "first-prompt").replace(/\n*$/, "")}\n`;
}

/** One document to print: the key it has in the JSON, what it is, and its name argument. */
export interface Doc {
  key: string;
  target: Target;
  arg?: string;
  /** For a workflow, step or template: the workflow's name; the chosen one when left out. */
  workflow?: string;
  /** Left out, not an error, when no layer has anything for it (as prime leaves it out). */
  optional?: boolean;
}

/**
 * Print the merged documents with each section's source (`--layers`); with `--json` the merged
 * document, or an object keyed by `key` when there are several. Exit 1 with the layer errors (file,
 * line, heading) on standard error when a layer is broken.
 */
export function showLayers(docs: Doc[], o: LayerOptions): number {
  const project = o.project ?? "";
  if (project !== "" && !SEGMENT_RE.test(project)) {
    process.stderr.write(`flume: project '${project}' is not a plain name\n`);
    return 1;
  }
  try {
    const root = findRoot(process.cwd());
    const texts: string[] = [];
    const json: Record<string, unknown> = {};
    for (const d of docs) {
      const { doc, layers } = layersFor(root, d, project);
      const r = mergeLayers(layers);
      if (r.errors.length > 0) throw new BrokenLayers(r.errors);
      if (d.optional && (!r.doc || bareTitle(r.doc))) continue;
      if (!r.doc) {
        const why =
          d.target === "role"
            ? `no role ${d.arg} (flume agent roles lists the roles)`
            : `no layer has ${doc}`;
        process.stderr.write(`flume: ${why}\n`);
        return 1;
      }
      json[d.key] = r.doc;
      texts.push(text(d.target, r.doc));
    }
    if (o.json)
      process.stdout.write(
        `${JSON.stringify(docs.length === 1 && !o.keyed ? json[docs[0]?.key as string] : json)}\n`,
      );
    else process.stdout.write(texts.join("\n"));
    return 0;
  } catch (e) {
    process.stderr.write(`flume: ${(e as Error).message}\n`);
    return 1;
  }
}
