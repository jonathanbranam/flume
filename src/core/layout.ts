import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "yaml";

/** The versioned file at the top of the tasks repo that names the flume-root folder. */
export const FLUME_YAML = "flume.yaml";
export const DEFAULT_DIR = "flume";
const DIR_RE = /^(\.|[A-Za-z0-9][A-Za-z0-9._-]*)$/;

/** Is `dir` usable as the flume-root folder name: "." or one plain folder name? */
export const validDir = (dir: string): boolean => DIR_RE.test(dir) && !dir.endsWith("..");

/**
 * The flume-root folder name from `<root>/flume.yaml` (key `dir`), relative to the tasks repo.
 * A missing file, or one with no `dir`, gives "flume"; an unusable `dir` throws.
 */
export function readDir(root: string): string {
  const file = join(root, FLUME_YAML);
  return existsSync(file) ? parseDir(readFileSync(file, "utf8")) : DEFAULT_DIR;
}

/** The fields of the text of a flume.yaml. */
function fields(text: string): Record<string, unknown> {
  const doc = parseDocument(text, { schema: "failsafe" });
  const cfg = doc.errors.length > 0 ? null : doc.toJS();
  if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) {
    throw new Error(`${FLUME_YAML} is not a set of fields`);
  }
  return cfg as Record<string, unknown>;
}

/** The tasks repo's own branch, as `<root>/flume.yaml` names it (key `branch`); undefined when it names none. */
export function readBranch(root: string): string | undefined {
  const file = join(root, FLUME_YAML);
  if (!existsSync(file)) return undefined;
  const branch = fields(readFileSync(file, "utf8")).branch;
  return typeof branch === "string" && branch !== "" ? branch : undefined;
}

/** The `dir` that the text of a flume.yaml gives. */
export function parseDir(text: string): string {
  const dir = fields(text).dir;
  if (dir === undefined) return DEFAULT_DIR;
  if (typeof dir !== "string" || !validDir(dir)) {
    throw new Error(`${FLUME_YAML}: dir must be . or one folder name, not ${String(dir)}`);
  }
  return dir;
}

/** A path inside the flume-root, relative to the tasks repo (forward slashes). */
export function rel(root: string, ...parts: string[]): string {
  const dir = readDir(root);
  return [...(dir === "." ? [] : [dir]), ...parts].join("/");
}

/** The flume-root folder, absolute. */
export const flumeRoot = (root: string): string => join(root, rel(root));
