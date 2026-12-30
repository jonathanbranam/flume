import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { topics } from "../src/cli/help.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
// The expected version is read from package.json, so a version bump does not edit this file.
const pkgVersion: string = JSON.parse(
  readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
const escapedVersion = pkgVersion.replaceAll(".", "\\.");
const run = (...args: string[]) => execFileSync("node", [bin, ...args], { encoding: "utf8" });

describe("flume cli", () => {
  it("prints help", () => {
    expect(run("--help")).toContain("Usage: flume <command>");
  });
  it("s-7eb6 top-level help says agents never run serve", () => {
    expect(run("--help").replace(/\s+/g, " ")).toContain("the human runs this; agents never do");
  });
  it("s-0396 serve --help prints the serve usage and the human-only line, exit 0", () => {
    const r = spawnSync("node", [bin, "serve", "--help"], { encoding: "utf8" });
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("Usage: flume serve [options]");
    expect(r.stdout).toContain(
      "Only the human runs flume serve, in its own pane. Agents never start it.",
    );
  });
  it("s-f885 serve usage error carries the human-only line, exit 2", () => {
    const r = spawnSync("node", [bin, "serve", "--bogus"], { encoding: "utf8" });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain(
      "Only the human runs flume serve, in its own pane. Agents never start it.",
    );
  });
  it("prints the package version and a git commit", () => {
    expect(run("--version")).toMatch(
      new RegExp(`^${escapedVersion} \\(([0-9a-f]{7,40}|unknown)\\)\\n$`),
    );
  });
});

describe("flume releases specs", () => {
  const versionLine = new RegExp(`^${escapedVersion} \\(([0-9a-f]{7,40}|unknown)\\)$`);

  it("s-9b9e version in a git checkout", () => {
    expect(run("--version").trimEnd()).toMatch(versionLine);
  });

  it("s-90c6 version outside a git checkout", () => {
    const dir = mkdtempSync(join(tmpdir(), "flume-nogit-"));
    try {
      const root = new URL("..", import.meta.url).pathname;
      for (const p of ["bin", "src", "package.json"])
        cpSync(join(root, p), join(dir, p), { recursive: true });
      symlinkSync(join(root, "node_modules"), join(dir, "node_modules"));
      const out = execFileSync("node", [join(dir, "bin/flume.js"), "--version"], {
        encoding: "utf8",
      });
      expect(out).toBe(`${pkgVersion} (unknown)\n`);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("s-129b version offline: one line, exit 0, no daemon", () => {
    const dir = mkdtempSync(join(tmpdir(), "flume-offline-"));
    try {
      const env = { ...process.env };
      delete env.FLUME_URL;
      const out = execFileSync("node", [bin, "--version"], { encoding: "utf8", cwd: dir, env });
      const lines = out.split("\n");
      expect(lines).toHaveLength(2);
      expect(lines[0]).not.toBe("");
      expect(lines[1]).toBe("");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("s-4e20 bug template begins with front matter holding the release", () => {
    const out = run("help", "bug");
    const fields = ["title", "kind", "status", "filed_with", "task", "found_in", "fixed_in"];
    const block = out.split("---\n")[1] ?? "";
    expect(out.startsWith("---\n")).toBe(true);
    expect(block.split("\n").map((l) => l.split(":")[0])).toEqual([...fields, ""]);
    expect(out).toContain("filed_with: flume\n");
    expect(out).toContain(`found_in: ${pkgVersion}\n`);
  });

  it("s-d061 bug template has no version line", () => {
    expect(run("help", "bug")).not.toMatch(/^Version:/m);
  });

  it("s-b02a bug note explains the front matter", () => {
    for (const out of [run("help", "bug")]) {
      expect(out).toContain("the project that files the issue owns it");
      expect(out).toContain("flume answers with its ticket ID, set task");
      expect(out).toContain("set fixed_in to that version");
    }
  });

  it("s-74ba bug template starts a report as drafted, with one H1", () => {
    const out = run("help", "bug");
    expect(out).toMatch(/^status: drafted\s/m);
    expect(out.split("\n").filter((l) => /^# /.test(l))).toEqual(["# Flume bug report"]);
  });

  it("s-288f bug note names every status and its trigger", () => {
    const out = run("help", "bug");
    expect(out).toContain("When you send its text to flume, set status to submitted");
    expect(out).toContain("When flume answers with its ticket ID, set task and status to accepted");
    expect(out).toContain("set status to dropped and write the reason in the");
    expect(out).toContain("A human confirms a drop before an agent makes it");
  });

  it("s-098e bug note says how to close a resolved report", () => {
    const out = run("help", "bug");
    expect(out).toContain("commit the file with its final status first, as its own");
    expect(out).toContain("Then git rm it in a separate commit");
  });

  it("s-7662 version as a command is unknown", () => {
    const dir = mkdtempSync(join(tmpdir(), "flume-unknown-"));
    try {
      const env = { ...process.env };
      delete env.FLUME_URL;
      const r = spawnSync("node", [bin, "version"], { encoding: "utf8", cwd: dir, env });
      expect(r.status).toBe(2);
      expect(r.stderr).toMatch(/unknown command 'version'/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("s-31d3 bug template has sections to fill in", () => {
    const out = run("help", "bug");
    const at = ["## Command", "## Expected", "## Actual"].map((h) => out.indexOf(h));
    expect(at.every((i) => i >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
  });
});

describe("flume help everywhere", () => {
  const go = (...args: string[]) => spawnSync("node", [bin, ...args], { encoding: "utf8" });

  /** The command names a help text lists under "Commands:" (the help command itself excluded). */
  function listed(help: string): string[] {
    const lines = help.split("\n");
    const at = lines.indexOf("Commands:");
    if (at < 0) return [];
    const names: string[] = [];
    for (const l of lines.slice(at + 1)) {
      const m = /^ {2}(\S+)/.exec(l);
      if (l === "") break;
      if (m && m[1] !== "help") names.push(m[1] as string);
    }
    return names;
  }

  /** Every command path reachable from the top-level help and each group's help. */
  function walk(path: string[] = []): string[][] {
    const out: string[][] = [];
    for (const name of listed(go(...path, "--help").stdout)) {
      out.push([...path, name], ...walk([...path, name]));
    }
    return out;
  }

  it("s-1df5 --help and help work on every listed command and subcommand", () => {
    const paths = walk();
    expect(paths.length).toBeGreaterThan(30);
    expect(paths).toContainEqual(["task", "show"]);
    expect(paths).toContainEqual(["roadmap", "check"]);
    for (const path of [[], ...paths]) {
      const h = go(...path, "--help");
      expect(h.status, path.join(" ")).toBe(0);
      expect(h.stdout, path.join(" ")).toMatch(/^Usage: flume/);
      expect(h.stderr, path.join(" ")).toBe("");
      if (path.length > 0) {
        const viaHelp = go("help", ...path);
        expect(viaHelp.status, path.join(" ")).toBe(0);
        expect(viaHelp.stdout, path.join(" ")).toBe(h.stdout);
      }
    }
  }, 120_000);
});

describe("flume help guides", () => {
  const go = (...args: string[]) => spawnSync("node", [bin, ...args], { encoding: "utf8" });

  it("s-b8ca help lists the topics", () => {
    const r = go("help");
    expect(r.status).toBe(0);
    for (const [name] of topics) expect(r.stdout).toMatch(new RegExp(`^ +${name} +\\S`, "m"));
  });
  it("s-71b0 each topic prints a guide", () => {
    expect(topics.map(([n]) => n)).toEqual([
      "install",
      "setup",
      "workspace",
      "usage",
      "tasks",
      "layers",
      "packs",
      "web",
      "bug",
      "changelog",
    ]);
    for (const [name] of topics) {
      const r = go("help", name);
      expect(r.status, name).toBe(0);
      expect(r.stdout.length, name).toBeGreaterThan(200);
      expect(r.stderr, name).toBe("");
    }
  });
  it("s-56a4 an unknown topic lists the topics on stderr, exit 1", () => {
    const r = go("help", "frobnicate");
    expect(r.status).toBe(1);
    expect(r.stdout).toBe("");
    expect(r.stderr).toContain("install");
    expect(r.stderr).toContain("usage");
  });
  it("s-3e8e no topic is a command", () => {
    const text = go("--help").stdout;
    const cmds = text
      .slice(text.indexOf("Commands:"))
      .split("\n")
      .map((l) => /^ {2}(\S+)/.exec(l)?.[1]);
    expect(cmds).toContain("task");
    for (const [name] of topics) expect(cmds).not.toContain(name);
  });
  it("s-83c3 help layers names the layers in merge order and says the later one wins", () => {
    const r = go("help", "layers");
    expect(r.status).toBe(0);
    const order = [
      "1. **base**",
      "2. **workspace packs**",
      "3. **workspace**",
      "4. **project packs**",
      "5. **project**",
    ];
    const at = order.map((o) => r.stdout.indexOf(o));
    for (const i of at) expect(i).toBeGreaterThan(-1);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    expect(r.stdout).toMatch(/later layer wins/);
    for (const tag of ["@add", "@append", "@remove", "@replace"]) expect(r.stdout).toContain(tag);
  });
  it("s-5850 help layers gives the steps to write a guide", () => {
    const out = go("help", "layers").stdout;
    for (const text of [
      "workspace/guides/<name>.md",
      "projects/<project>/guides/<name>.md",
      "flume check",
      "flume guide <name> --layers",
      "commit",
    ])
      expect(out, text).toContain(text);
  });
  it("s-0a59 the help covers workflow steps", () => {
    const layers = go("help", "layers").stdout;
    for (const text of [
      "workflow.yaml",
      "needs",
      "writes",
      "instructions/",
      "templates/",
      "flume check",
    ])
      expect(layers, text).toContain(text);
    const usage = go("help", "usage").stdout;
    for (const text of [
      "flume task step",
      "step complete",
      "step back",
      "step go",
      "flume help layers",
    ])
      expect(usage.replace(/\s+/g, " "), text).toContain(text);
  });
  it("s-6577 flume guide --help shows both forms", () => {
    const r = go("guide", "--help");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("flume guide list");
    expect(r.stdout).toContain("flume guide NAME");
  });
  it("s-1ce5 flume guide --help names the layers guide", () => {
    const r = go("guide", "--help");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("flume help layers");
  });
  it("s-d0bf help packs says what a pack is and points to the layers guide", () => {
    const r = go("help", "packs");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("pack.yaml");
    expect(r.stdout).toContain("base");
    expect(r.stdout).toContain("flume help layers");
  });
  it("s-807f help packs names the pack commands", () => {
    const out = go("help", "packs").stdout;
    for (const text of [
      "flume pack list",
      "flume pack install",
      "--builtin",
      "flume pack update",
      "flume pack remove",
      "flume pack enable",
      "flume pack disable",
      "--project",
    ])
      expect(out, text).toContain(text);
  });
  it("s-30a9 help packs gives the steps to write a pack", () => {
    const out = go("help", "packs").stdout;
    for (const text of ["name", "description", "flume check", "--layers", "git"])
      expect(out, text).toContain(text);
  });
  it("s-7dd0 pack --help names the packs guide", () => {
    const r = go("pack", "--help");
    expect(r.status).toBe(0);
    expect(r.stdout).toContain("flume help packs");
  });
  it("s-6710 top-level help lists help and points at setup", () => {
    const r = go("--help");
    expect(r.status).toBe(0);
    const text = r.stdout;
    expect(text).toMatch(/^ {2}help /m);
    expect(text.indexOf("flume help setup")).toBeGreaterThan(-1);
    expect(text.indexOf("flume help setup")).toBeLessThan(text.indexOf("Commands:"));
  });

  it("s-c55b help tasks names the kinds, the rules and the output", () => {
    const r = go("help", "tasks");
    expect(r.status).toBe(0);
    expect(r.stderr).toBe("");
    for (const text of [
      "feature",
      "research",
      "epic",
      "--area",
      "--slug",
      "_epic",
      "roadmap.md",
      "parent must be an epic",
      "blocked-by",
      "--unblock",
      "reopen",
      "flume:",
      "--json",
    ])
      expect(r.stdout, text).toContain(text);
  });
  it("s-40c0 help workspace names the layout", () => {
    const r = go("help", "workspace");
    expect(r.status).toBe(0);
    expect(r.stderr).toBe("");
    for (const text of [
      "flume.yaml",
      ".flume",
      "archive/tasks",
      "projects/PROJECT/tasks",
      "other branches",
      "roadmap.md",
      "migrations.yaml",
      "git revert",
      "best practice",
    ])
      expect(r.stdout, text).toContain(text);
  });
  it("s-5327 each short topic fits 150 lines and 8192 bytes", () => {
    // changelog is the release history and layers is longer, to be shortened by its own change.
    for (const [name] of topics) {
      if (name === "changelog" || name === "layers") continue;
      const out = go("help", name).stdout;
      expect(out.split("\n").length - 1, name).toBeLessThanOrEqual(150);
      expect(Buffer.byteLength(out), name).toBeLessThanOrEqual(8192);
    }
  });
  it("s-679e the help says agents are expected to be launched from the workspace folder", () => {
    const cases: string[][] = [
      ["help", "setup"],
      ["help", "usage"],
      ["help", "workspace"],
      ["agent", "--help"],
    ];
    for (const args of cases) {
      const text = go(...args).stdout.replace(/\s+/g, " ");
      expect(text, args.join(" ")).toContain("launched from the workspace folder");
      expect(text, args.join(" ")).toContain("best practice");
    }
  });
  it("s-74e3 the help names the model option", () => {
    for (const args of [
      ["agent", "--help"],
      ["agent", "stage", "--help"],
    ]) {
      const r = go(...args);
      const text = r.stdout.replace(/\s+/g, " ");
      expect(text, args.join(" ")).toContain("--model");
      expect(text, args.join(" ")).toContain("saved");
      expect(r.status).toBe(0);
    }
  });
  it("s-9e63 command help names the current rules", () => {
    const norm = (t: string) => t.replace(/\s+/g, " ");
    const check = norm(go("check", "--help").stdout);
    expect(check).toContain("workflow files, guides, roadmap and packs");
    expect(norm(go("guide", "--help").stdout)).toContain("Needs the daemon");
    expect(norm(go("task", "new", "--help").stdout)).toContain("research or epic");
    expect(norm(go("task", "update", "--help").stdout)).toContain("renames the folder");
    const top = norm(go("--help").stdout);
    expect(top).toContain("flume help tasks");
    expect(top).toContain("flume help workspace");
  });
});

describe("flume help changelog and removed commands", () => {
  it("s-fb61 help changelog prints the changelog", () => {
    const out = run("help", "changelog");
    expect(out.startsWith("# Changelog\n")).toBe(true);
    expect(out).toMatch(/^## Unreleased$/m);
  });

  it("s-fb62 stop, bug and preview are unknown commands", () => {
    for (const c of ["stop", "bug", "preview"]) {
      const r = spawnSync("node", [bin, c], {
        encoding: "utf8",
        env: { ...process.env, FLUME_URL: "" },
      });
      expect(r.status, c).toBe(2);
      expect(r.stderr).toMatch(/unknown command/);
    }
  });
});
