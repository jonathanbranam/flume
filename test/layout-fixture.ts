// The documented layout (fl-87ym, extended by fl-m5j7, fl-twyb and fl-cdea): a workspace folder
// with .flume/config.yaml, a separate tasks repo named by root:, and a sibling project repo.
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseDocument } from "yaml";
import { startText } from "../src/migrations/format.ts";

export const bin = new URL("../bin/flume.js", import.meta.url).pathname;

export interface Run {
  status: number | null;
  stdout: string;
  stderr: string;
}

/** A fresh temporary folder, and the environment flume runs in: its own home folder, no daemon URL. */
export function sandbox(prefix: string): { top: string; home: string; env: NodeJS.ProcessEnv } {
  const top = realpathSync(mkdtempSync(join(tmpdir(), prefix)));
  const home = join(top, "home");
  const env = {
    ...process.env,
    HOME: home,
    FLUME_URL: "",
    AGENT_NAME: "",
    TMUX: "",
    TMUX_PANE: "",
  };
  mkdirSync(home, { recursive: true });
  return { top, home, env };
}

/** Run the flume CLI in `cwd`; `input` is standard input. */
export function run(env: NodeJS.ProcessEnv, cwd: string, args: string[], input?: string): Run {
  const r = spawnSync("node", [bin, ...args], { cwd, encoding: "utf8", env, input });
  return { status: r.status, stdout: r.stdout, stderr: r.stderr };
}

export function write(root: string, files: Record<string, string>): void {
  for (const [rel, text] of Object.entries(files)) {
    const f = join(root, rel);
    mkdirSync(dirname(f), { recursive: true });
    writeFileSync(f, text);
  }
}

export const git = (cwd: string, ...args: string[]) =>
  execFileSync("git", args, { cwd, encoding: "utf8" }).trim();

/** The record of a tasks repo in the current form (fl-n7wu), committed when `root` is a repository. */
export function currentForm(root: string, dir = "flume"): void {
  const record = join(dir, "migrations.yaml");
  write(root, { [record]: startText() });
  if (!existsSync(join(root, ".git"))) return;
  const who = ["-c", "user.email=t@example.com", "-c", "user.name=t"];
  git(root, "add", record);
  git(root, ...who, "commit", "-qm", "record", "--", record);
}

/** A git repository with one commit holding the files. */
export function repo(d: string, files: Record<string, string>): void {
  write(d, { ".keep": "", ...files });
  git(d, "init", "-q", "-b", "main");
  git(d, "config", "user.email", "t@example.com");
  git(d, "config", "user.name", "t");
  git(d, "add", "-A");
  git(d, "commit", "-q", "-m", "fixture");
}

/**
 * The documented layout under `top/name`: .flume/config.yaml naming the tasks repo raft-flume,
 * raft-flume (its flume.yaml names one project, proj, and `flumeFiles` sit in its flume folder),
 * and the sibling project repo proj. Returns the workspace folder.
 */
export function documentedWorkspace(
  top: string,
  name: string,
  flumeFiles: Record<string, string> = {},
): string {
  const ws = join(top, name);
  write(ws, { ".flume/config.yaml": "root: raft-flume\n", "notes/.keep": "" });
  repo(join(ws, "raft-flume"), {
    "flume.yaml": "dir: flume\nprojects:\n  proj: {}\n",
    "flume/migrations.yaml": startText(),
    ...Object.fromEntries(Object.entries(flumeFiles).map(([k, v]) => [`flume/${k}`, v])),
  });
  repo(join(ws, "proj"), { "src/.keep": "" });
  return ws;
}

/** Name the projects in `root`'s flume.yaml (writing one when there is none) and commit it. */
export function register(root: string, ...names: string[]): void {
  const file = join(root, "flume.yaml");
  const doc = parseDocument(existsSync(file) ? readFileSync(file, "utf8") : "dir: flume\n");
  doc.set("projects", doc.createNode(Object.fromEntries(names.map((n) => [n, {}]))));
  writeFileSync(file, String(doc));
  if (!existsSync(join(root, ".git"))) return;
  git(root, "add", "flume.yaml");
  git(root, "-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-qm", "projects");
}
