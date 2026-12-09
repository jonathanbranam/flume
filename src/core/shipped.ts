import { readFileSync } from "node:fs";
import { join } from "node:path";
import { SHIPPED_DIR } from "./documents.ts";
import { parseGuide } from "./guides.ts";

/** The built-in workflow files, each with its front matter. */
function read(name: string): { description: string; body: string } {
  const r = parseGuide(name, readFileSync(join(SHIPPED_DIR, "workflows", `${name}.md`), "utf8"));
  if (!r.ok) throw new Error(`flume's own workflow ${name}: ${r.error}`);
  return r.guide;
}

/** The built-in workflows `flume workflow install` can copy (standard is what it replaces). */
export const shippedWorkflows = (): { name: string; description: string }[] =>
  ["none", "light"].map((name) => ({ name, description: read(name).description }));

export const isShippedWorkflow = (name: string): boolean =>
  shippedWorkflows().some((w) => w.name === name);

/**
 * The files `flume workflow install` writes for a built-in workflow: its text as a workflow.md
 * that replaces the standard workflow.
 */
export function shippedFiles(name: string): { doc: string; text: string }[] {
  const body = read(name).body.replace(/^\s*\n/, "");
  return [{ doc: "workflow.md", text: body.replace(/^(# .*?)[ \t]*$/m, "$1 @replace") }];
}
