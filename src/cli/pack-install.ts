import { execFileSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, sep } from "node:path";
import { createInterface } from "node:readline/promises";
import { isMap, isSeq, parseDocument, YAMLMap } from "yaml";
import { checkProject } from "../core/check.ts";
import { oldWorkflowFiles } from "../core/documents.ts";
import { commitPaths, hasChanges } from "../core/git.ts";
import { flumeRoot, rel } from "../core/layout.ts";
import { type PackEntry, packsFile, packsFolder, readPacks } from "../core/packs.ts";
import { SEGMENT_RE } from "../core/prime.ts";
import { packageVersion } from "../core/version.ts";
import { STANDARD, workflowDoc } from "../core/workflows.ts";
import { Usage } from "./program.ts";
import { printTable } from "./table.ts";

const out = (s: string) => process.stdout.write(`${s}\n`);
const log = (s: string) => out(`flume: ${s}`);

/** The folder of flume's built-in packs: packs/ at the root of flume's checkout (FLUME_BUILTIN_PACKS overrides it, for tests). */
export const builtinDir = (): string =>
  resolve(process.env.FLUME_BUILTIN_PACKS || new URL("../../packs", import.meta.url).pathname);
export const BUILTIN = "builtin";

interface PackMeta {
  name: string;
  description: string;
  version?: string;
}

/** Read pack.yaml in `dir`; a string is the reason it is not usable. */
function readMeta(dir: string): PackMeta | string {
  const f = join(dir, "pack.yaml");
  if (!existsSync(f)) return "has no pack.yaml";
  const doc = parseDocument(readFileSync(f, "utf8"), { schema: "failsafe" });
  const top = doc.errors.length > 0 ? undefined : doc.toJS();
  if (!top || typeof top !== "object" || Array.isArray(top)) return "pack.yaml cannot be read";
  const t = top as Record<string, unknown>;
  if (typeof t.name !== "string" || !SEGMENT_RE.test(t.name))
    return "pack.yaml has no name that is a plain name";
  if (typeof t.description !== "string" || t.description === "")
    return "pack.yaml has no description";
  const m: PackMeta = { name: t.name, description: t.description };
  if (typeof t.version === "string" && t.version !== "") m.version = t.version;
  return m;
}

/** Every pack in `dir` at any depth, as paths relative to it; never looks inside a pack. */
export function findPacks(dir: string, at = ""): string[] {
  const here = join(dir, at);
  if (existsSync(join(here, "pack.yaml"))) return [at === "" ? "." : at];
  const found: string[] = [];
  for (const n of readdirSync(here).sort()) {
    if (n === ".git" || n === "node_modules") continue;
    const p = at === "" ? n : `${at}/${n}`;
    if (statSync(join(dir, p)).isDirectory()) found.push(...findPacks(dir, p));
  }
  return found;
}

const gitOut = (cwd: string | undefined, args: string[]): string =>
  execFileSync("git", args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** A local folder is copied as it is, unless it is a bare git repository (then it is a git source). */
function isFolder(source: string): boolean {
  if (!existsSync(source) || !statSync(source).isDirectory()) return false;
  try {
    return gitOut(source, ["rev-parse", "--is-bare-repository"]) !== "true";
  } catch {
    return true;
  }
}

/** A fetched source: its folder, the commit (git sources) and a cleanup. */
interface Fetched {
  dir: string;
  commit?: string;
  /** The source as recorded in packs.yaml. */
  recorded: string;
  done: () => void;
}

/** Make the source's files available in a folder: clone a git source, or use the local folder. */
function fetchSource(source: string, ref: string | undefined, say = log): Fetched {
  if (source === BUILTIN) {
    if (ref !== undefined) throw new Usage("--ref needs a git source, not a built-in pack");
    return { dir: builtinDir(), recorded: BUILTIN, done: () => {} };
  }
  if (isFolder(source)) {
    if (ref !== undefined) throw new Usage("--ref needs a git source, not a local folder");
    const dir = resolve(source);
    say(`using local folder ${dir}`);
    return { dir, recorded: dir, done: () => {} };
  }
  const tmp = mkdtempSync(join(tmpdir(), "flume-pack-"));
  const done = () => rmSync(tmp, { recursive: true, force: true });
  const dir = join(tmp, "src");
  say(`fetching ${source}${ref ? ` at ${ref}` : ""} with git`);
  try {
    gitOut(undefined, ["clone", "-q", ...(ref ? ["--branch", ref] : []), "--", source, dir]);
    const commit = gitOut(dir, ["rev-parse", "HEAD"]);
    say(`fetched commit ${commit}`);
    return { dir, commit, recorded: source, done };
  } catch (e) {
    done();
    const x = e as { stderr?: string; message: string };
    throw new Fail(`cannot fetch ${source}: ${(x.stderr || x.message).trim()}`);
  }
}

/** A refusal with a message: exit 1. */
export class Fail extends Error {}

/** Ask a yes/no question. With --force, yes; with no terminal on stdin, a refusal. */
async function confirm(why: string, force: boolean): Promise<boolean> {
  if (force) {
    log(`${why}; --force given, going on`);
    return true;
  }
  if (!process.stdin.isTTY)
    throw new Fail(`${why}, which needs confirmation; stdin is not a terminal, use --force`);
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  const a = (await rl.question(`${why}. Go on? [y/N] `)).trim().toLowerCase();
  rl.close();
  return a === "y" || a === "yes";
}

/** The pack's files, relative, for showing. */
function files(dir: string, at = ""): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(dir, at)).sort()) {
    const p = at === "" ? n : `${at}/${n}`;
    if (n === ".git") continue;
    if (statSync(join(dir, p)).isDirectory()) out.push(...files(dir, p));
    else out.push(p);
  }
  return out;
}

const layerName = (project: string | undefined) =>
  project === undefined ? "workspace" : `project ${project}`;

/** The pack's folder inside a fetched source, checked to stay inside it and to be a pack. */
function packDir(f: Fetched, path: string): { dir: string; meta: PackMeta } {
  const dir = resolve(f.dir, path);
  if (dir !== f.dir && !dir.startsWith(f.dir + sep))
    throw new Usage(`path '${path}' is outside the source`);
  if (!existsSync(dir) || !statSync(dir).isDirectory())
    throw new Fail(`no folder '${path}' in the source`);
  const meta = readMeta(dir);
  if (typeof meta === "string") throw new Fail(`'${path}' is not a pack: ${meta}`);
  return { dir, meta };
}

function setField(item: YAMLMap, key: string, value: string | undefined): void {
  if (value === undefined) item.delete(key);
  else item.set(key, value);
}

/** Add or update `entry` in the layer's packs.yaml (creating it), keeping the rest of the file. */
function writeEntry(taskRoot: string, project: string, entry: Omit<PackEntry, "enabled">): void {
  const file = packsFile(taskRoot, project);
  mkdirSync(join(file, ".."), { recursive: true });
  const doc = parseDocument(existsSync(file) ? readFileSync(file, "utf8") : "packs: []\n", {
    schema: "failsafe",
  });
  let seq = doc.get("packs", true);
  if (!isSeq(seq)) {
    doc.set("packs", doc.createNode([]));
    seq = doc.get("packs", true);
  }
  if (!isSeq(seq)) throw new Error(`cannot edit ${file}`);
  let item = seq.items.find((i) => isMap(i) && i.get("name") === entry.name);
  if (!isMap(item)) {
    item = new YAMLMap();
    seq.add(item);
  }
  if (!isMap(item)) throw new Error(`cannot edit ${file}`);
  item.set("name", entry.name);
  for (const k of ["source", "path", "ref", "commit", "version"] as const)
    setField(item, k, entry[k]);
  seq.flow = false;
  writeFileSync(file, String(doc));
}

/** Say which files of a fetched pack are in a form flume no longer reads; they are not converted. */
function noteOldWorkflows(dir: string): void {
  for (const { file, to } of oldWorkflowFiles(dir))
    log(`note: its ${file} is in the old form, which flume does not read; the source needs ${to}`);
}

/** Replace the pack folder with a copy of `from`. */
function copyPack(taskRoot: string, project: string, name: string, from: string): void {
  const to = join(flumeRoot(taskRoot), packsFolder(project), name);
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to, { recursive: true });
  cpSync(from, to, { recursive: true, filter: (s) => !s.split(sep).includes(".git") });
  log(`copied ${files(to).length} files to ${rel(taskRoot, packsFolder(project), name)}`);
}

function commitPacks(taskRoot: string, project: string, message: string): void {
  const folder = rel(taskRoot, packsFolder(project));
  if (!hasChanges(taskRoot, folder)) {
    log("nothing changed, no commit");
    return;
  }
  commitPaths(taskRoot, [folder], message);
  log(`committed: ${message}`);
}

interface InstallOptions {
  project?: string;
  ref?: string;
  force?: boolean;
  builtin?: boolean;
  header?: boolean;
  json?: boolean;
}

/** `flume pack install`; returns the exit code. */
export async function install(
  taskRoot: string,
  source: string | undefined,
  path: string | undefined,
  o: InstallOptions,
): Promise<number> {
  const project = o.project ?? "";
  const force = o.force === true;
  let from: Fetched;
  let sub = path;
  // A listing's standard output is the table alone, so its progress lines go to standard error.
  const listing = (o.builtin ? source : path) === undefined;
  const say = listing ? (s: string) => process.stderr.write(`flume: ${s}\n`) : log;
  if (o.builtin) {
    if (path !== undefined) throw new Usage("--builtin takes the pack's name only");
    sub = source;
    from = fetchSource(BUILTIN, o.ref, say);
  } else {
    if (source === undefined) throw new Usage("name a source: a git URL or a folder, or --builtin");
    from = fetchSource(source, o.ref, say);
  }
  try {
    if (sub === undefined) {
      const found = findPacks(from.dir);
      const rows = found.map((p) => {
        const meta = readMeta(resolve(from.dir, p));
        return typeof meta === "string"
          ? [p, "", "", `(${meta})`]
          : [p, meta.name, meta.version ?? "", meta.description];
      });
      if (o.json) {
        out(
          JSON.stringify(
            rows.map(([path, name, version, description]) => ({
              path,
              name,
              version,
              description,
            })),
          ),
        );
      } else printTable(["PATH", "NAME", "VERSION", "DESCRIPTION"], rows, o.header);
      return 0;
    }
    const norm = sub.replace(/\/+$/, "") || ".";
    const { dir, meta } = packDir(from, norm);
    const entries = readPacks(taskRoot, project).entries;
    const there = entries.find((e) => e.name === meta.name);
    const layer = layerName(o.project);
    const rec = o.builtin ? sub : norm;
    if (there && (there.source ?? "") !== from.recorded)
      throw new Fail(
        `pack '${meta.name}' is already installed in the ${layer} from ${there.source ?? "an unknown source"}, not ${from.recorded}; remove it first (renaming on install is not built yet)`,
      );
    const target = join(flumeRoot(taskRoot), packsFolder(project), meta.name);
    if (!there && existsSync(target))
      throw new Fail(
        `${rel(taskRoot, packsFolder(project), meta.name)} exists but packs.yaml does not list it; list it or delete it first`,
      );
    log(`pack ${meta.name}${meta.version ? ` ${meta.version}` : ""}: ${meta.description}`);
    for (const f of files(dir)) out(`  ${f}`);
    noteOldWorkflows(dir);
    const doc = workflowDoc(STANDARD);
    const file = join(dir, doc);
    const replacing =
      existsSync(file) && /^# .*@replace/m.test(readFileSync(file, "utf8")) ? doc : undefined;
    if (replacing)
      log(`its ${replacing} replaces the whole workflow (H1 tagged @replace) when enabled`);
    if (there) log(`it replaces the installed folder of '${meta.name}'`);
    else log(`it is added at the end of packs.yaml of the ${layer}, enabled`);
    const why = [
      ...(there ? [`'${meta.name}' is already installed from the same source`] : []),
      ...(replacing ? [`its ${replacing} replaces the whole workflow`] : []),
    ];
    if (why.length > 0 && !(await confirm(why.join(" and "), force))) {
      log("cancelled, nothing changed");
      return 1;
    }
    copyPack(taskRoot, project, meta.name, dir);
    const entry: Omit<PackEntry, "enabled"> = { name: meta.name, source: from.recorded, path: rec };
    if (o.builtin) entry.version = packageVersion();
    else if (meta.version) entry.version = meta.version;
    if (o.ref) entry.ref = o.ref;
    if (from.commit) entry.commit = from.commit;
    writeEntry(taskRoot, project, entry);
    log("updated packs.yaml");
    commitPacks(taskRoot, project, `flume pack install: ${meta.name} into ${layer}`);
    return 0;
  } finally {
    from.done();
  }
}

/** `flume pack update NAME [--ref R] [--project P] [--force]`. */
export async function update(
  taskRoot: string,
  name: string,
  o: { project?: string; ref?: string; force?: boolean },
): Promise<number> {
  const project = o.project ?? "";
  const layer = layerName(o.project);
  const entry = readPacks(taskRoot, project).entries.find((e) => e.name === name);
  if (!entry) throw new Fail(`no pack '${name}' in packs.yaml of the ${layer}`);
  if (!entry.source) throw new Fail(`pack '${name}' has no source in packs.yaml; cannot update it`);
  const ref = o.ref ?? entry.ref;
  const from = fetchSource(entry.source, ref);
  try {
    const { dir, meta } = packDir(from, entry.path ?? ".");
    const newVersion = entry.source === BUILTIN ? packageVersion() : meta.version;
    log(`installed: ${entry.commit ?? "no commit"} ${entry.version ?? "no version"}`);
    log(`new:       ${from.commit ?? "no commit"} ${newVersion ?? "no version"}`);
    const why = `updating '${name}' overwrites its whole folder (edits inside it are lost; git history is the backup)`;
    if (!(await confirm(why, o.force === true))) {
      log("cancelled, nothing changed");
      return 1;
    }
    noteOldWorkflows(dir);
    copyPack(taskRoot, project, name, dir);
    const next: Omit<PackEntry, "enabled"> = { name };
    if (newVersion) next.version = newVersion;
    if (from.commit) next.commit = from.commit;
    if (o.ref) next.ref = o.ref;
    writeEntry(taskRoot, project, {
      ...entry,
      ...next,
      version: newVersion,
      commit: from.commit ?? entry.commit,
    });
    log("updated packs.yaml");
    const folder = rel(taskRoot, packsFolder(project));
    const problems = checkProject(taskRoot).filter((p) => p.path.includes(folder));
    if (problems.length === 0) log("layer check: no problems");
    for (const p of problems) log(`layer check: ${p.path}: ${p.message}`);
    commitPacks(taskRoot, project, `flume pack update: ${name} in ${layer}`);
    return 0;
  } finally {
    from.done();
  }
}

/** `flume pack remove NAME [--project P] [--force]`. */
export async function remove(
  taskRoot: string,
  name: string,
  o: { project?: string; force?: boolean },
): Promise<number> {
  const project = o.project ?? "";
  const layer = layerName(o.project);
  const entry = readPacks(taskRoot, project).entries.find((e) => e.name === name);
  if (!entry) throw new Fail(`no pack '${name}' in packs.yaml of the ${layer}`);
  if (
    !(await confirm(
      `removing '${name}' deletes its folder and its packs.yaml entry`,
      o.force === true,
    ))
  ) {
    log("cancelled, nothing changed");
    return 1;
  }
  rmSync(join(flumeRoot(taskRoot), packsFolder(project), name), { recursive: true, force: true });
  log(`deleted ${rel(taskRoot, packsFolder(project), name)}`);
  const file = packsFile(taskRoot, project);
  const doc = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" });
  const seq = doc.get("packs", true);
  if (isSeq(seq)) seq.items = seq.items.filter((i) => !(isMap(i) && i.get("name") === name));
  writeFileSync(file, String(doc));
  log("updated packs.yaml");
  commitPacks(taskRoot, project, `flume pack remove: ${name} from ${layer}`);
  return 0;
}
