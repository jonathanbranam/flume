import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parse, stringify } from "yaml";
import { processStart } from "../src/core/agents.ts";
import { launchCommand } from "../src/daemon/sessions.ts";
import { fakeProcess, killAllFakes } from "./fake-process.ts";
import { currentForm } from "./layout-fixture.ts";

const bin = new URL("../bin/flume.js", import.meta.url).pathname;
let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "flume-agent-"));
  mkdirSync(join(dir, "bin"));
  mkdirSync(join(dir, "home"));
  const claude = `#!/bin/sh
{ echo "AGENT_NAME=$AGENT_NAME"; echo "AGENT_PROJECT=$AGENT_PROJECT"; for a in "$@"; do printf 'ARG:%s\\n' "$(printf %s "$a" | tr '\\n' '\\036')"; done; echo END; } >> "${dir}/claude.log"
exit \${FAKE_CLAUDE_EXIT:-0}
`;
  const tmux = `#!/bin/sh
case "$1" in
  show-options) printf '%s\\n' "$FAKE_PANE_OPT" ;;
  set-option) echo "$@" >> "${dir}/tmux.log" ;;
  display-message) printf '%s\\n' "$FAKE_PANE_TTY" ;;
  list-panes) [ -z "$FAKE_PANES_FAIL" ] || exit 1; cat "${dir}/panes" 2>/dev/null ;;
esac
exit 0
`;
  // The terminal of flume's standard input: FAKE_TTY, or none.
  const tty = `#!/bin/sh
[ -n "$FAKE_TTY" ] || { echo "not a tty"; exit 1; }
echo "$FAKE_TTY"
`;
  for (const [n, s] of [
    ["claude", claude],
    ["tmux", tmux],
    ["tty", tty],
  ] as const) {
    writeFileSync(join(dir, "bin", n), s);
    chmodSync(join(dir, "bin", n), 0o755);
  }
});
afterEach(() => {
  killAllFakes();
  rmSync(dir, { recursive: true, force: true });
});

function flume(args: string[], env: Record<string, string> = {}) {
  const e: Record<string, string> = {
    PATH: `${join(dir, "bin")}:${process.env.PATH}`,
    HOME: join(dir, "home"),
    NODE_COMPILE_CACHE: process.env.NODE_COMPILE_CACHE ?? "",
    ...env,
  };
  const r = spawnSync("node", [bin, ...args], { encoding: "utf8", env: e, cwd: dir });
  return { out: r.stdout, err: r.stderr, code: r.status };
}
/** A launch at the terminal of pane %1: tmux and tty name the same one. */
const at1 = { TMUX_PANE: "%1", FAKE_PANE_TTY: "/dev/pts/91", FAKE_TTY: "/dev/pts/91" };
const claudeRuns = () => {
  try {
    return readFileSync(join(dir, "claude.log"), "utf8")
      .split("END\n")
      .filter(Boolean)
      .map((r) => r.split("\n").filter(Boolean));
  } catch {
    return [];
  }
};
const args = (run: string[]) =>
  run.filter((l) => l.startsWith("ARG:")).map((l) => l.slice(4).replaceAll("\u001e", "\n"));
const entry = (n: string) =>
  parse(readFileSync(join(dir, "home", ".flume", "agents", `${n}.yaml`), "utf8"));
const writeEntry = (n: string, e: Record<string, string>) => {
  mkdirSync(join(dir, "home", ".flume", "agents"), { recursive: true });
  writeFileSync(join(dir, "home", ".flume", "agents", `${n}.yaml`), stringify(e));
};

const config = (text: string) => {
  mkdirSync(join(dir, ".flume"), { recursive: true });
  writeFileSync(join(dir, ".flume", "config.yaml"), text);
};
const rcArgs = () => {
  const a = args(claudeRuns().at(-1) as string[]);
  return a.flatMap((x, i) => (x === "--remote-control" ? [a[i + 1]] : []));
};

describe("flume agent specs", () => {
  // s-a505
  it("s-d24e remote control defaulted with management", () => {
    config("agents: managed\n");
    flume(["agent", "--name", "alpha", "--project", "web"]);
    expect(rcArgs()).toEqual(["alpha-web"]);
    flume(["agent", "--name", "beta"]);
    expect(rcArgs()).toEqual(["beta"]);
  });

  it("s-6cee remote control switched off", () => {
    config("agents: managed\nremote_control: false\n");
    flume(["agent", "--name", "alpha"]);
    expect(rcArgs()).toEqual([]);
  });

  it("s-56a1 remote control with management off", () => {
    config("context_notice_tokens: 5\n");
    flume(["agent", "--name", "alpha"]);
    expect(rcArgs()).toEqual([]);
    config("remote_control: true\n");
    flume(["agent", "--name", "alpha"]);
    expect(rcArgs()).toEqual(["alpha"]);
  });

  it("s-a70c the human's own remote control wins", () => {
    config("agents: managed\n");
    flume(["agent", "--name", "alpha", "--", "--remote-control", "mine"]);
    expect(rcArgs()).toEqual(["mine"]);
  });

  it("s-a1c1 launch by name", () => {
    const r = flume(["agent", "--name", "alpha"], { FAKE_CLAUDE_EXIT: "3" });
    expect(r.code).toBe(3);
    expect(claudeRuns()).toHaveLength(1);
    expect(claudeRuns()[0]).toContain("AGENT_NAME=alpha");
    expect(entry("alpha").name).toBe("alpha");
  });

  it("s-a2c1 options before the name", () => {
    flume(["agent", "--project", "web", "--name", "alpha"]);
    expect(claudeRuns()[0]).toContain("AGENT_NAME=alpha");
    expect(claudeRuns()[0]).toContain("AGENT_PROJECT=web");
  });

  const placeOf = (name: string) => {
    const line = flume(["agent", "list"])
      .out.split("\n")
      .find((l) => l.startsWith(`${name} `));
    const list = JSON.parse(flume(["agent", "list", "--json"]).out);
    const show = JSON.parse(flume(["agent", "show", name, "--json"]).out);
    const listed = list.find((e: any) => e.name === name).flexible;
    return [line?.trim().split(/\s+/).at(-2), listed, show.flexible];
  };

  it("s-ca67 an agent stays what it was started as", () => {
    expect(flume(["agent", "--flexible", "--name", "alpha", "go"]).code).toBe(0);
    expect(flume(["agent", "--name", "alpha"]).code).toBe(0);
    expect(placeOf("alpha")).toEqual(["flexible", true, true]);
    expect(entry("alpha").flexible).toBe("true");
    // The option is flume's own: claude does not get it.
    expect(claudeRuns().flat().join("\n")).not.toContain("--flexible");
  });

  it("s-0648 an agent nobody said it of keeps its place", () => {
    expect(flume(["agent", "--name", "beta"]).code).toBe(0);
    expect(placeOf("beta")).toEqual(["kept", false, false]);
    expect(entry("beta")).not.toHaveProperty("flexible");
  });

  it("s-e252 a launch takes flexible away, and the last option counts", () => {
    flume(["agent", "--flexible", "--name", "alpha"]);
    expect(flume(["agent", "--name", "alpha", "--no-flexible"]).code).toBe(0);
    expect(placeOf("alpha")).toEqual(["kept", false, false]);
    expect(flume(["agent", "--no-flexible", "--flexible", "--name", "alpha"]).code).toBe(0);
    expect(placeOf("alpha")).toEqual(["flexible", true, true]);
  });

  it("s-a2c2 unrecognized arguments and double dash", () => {
    flume(["agent", "--name", "alpha", "--", "--model=opus", "--force", "-p"]);
    const run = args(claudeRuns()[0] as string[]);
    expect(run.slice(run.indexOf("--model=opus"), run.indexOf("--model=opus") + 3)).toEqual([
      "--model=opus",
      "--force",
      "-p",
    ]);
  });

  it("s-d1c1 value before and after the prompt", () => {
    flume(["agent", "--name", "alpha", "do xyz", "--", "--model", "opus"]);
    const a = args(claudeRuns()[0] as string[]);
    expect(a.slice(a.indexOf("--model"), a.indexOf("--model") + 2)).toEqual(["--model", "opus"]);
    expect(a.at(-1)).toBe("do xyz");
  });

  it("s-d1c2 several values", () => {
    flume(["agent", "--name", "alpha", "do xyz", "--", "--add-dir", "a", "b"]);
    const a = args(claudeRuns()[0] as string[]);
    const i = a.indexOf("--add-dir");
    expect(a.slice(i, i + 3)).toEqual(["--add-dir", "a", "b"]);
    expect(a.at(-1)).toBe("do xyz");
  });

  it("s-d1c3 optional value", () => {
    flume(["agent", "--name", "alpha", "--", "--resume", "--model", "opus"]);
    const a = args(claudeRuns()[0] as string[]);
    const i = a.indexOf("--resume");
    expect(a.slice(i, i + 4)).toEqual(["--resume", "--model", "opus", "--"]);
  });

  it("s-a3c1 project saved and reused", () => {
    flume(["agent", "--name", "alpha", "--project", "web"]);
    flume(["agent", "--name", "alpha"]);
    expect(claudeRuns()[1]).toContain("AGENT_PROJECT=web");
    expect(entry("alpha").project).toBe("web");
  });

  it("s-a4c1 name read from the pane", () => {
    flume(["agent"], { TMUX_PANE: "%1", FAKE_PANE_OPT: "alpha" });
    expect(claudeRuns()[0]).toContain("AGENT_NAME=alpha");
  });

  it("s-a4c2 no name anywhere", () => {
    const r = flume(["agent", "pick up it's xyz", "--", "--model", "opus"]);
    expect(r.code).toBe(2);
    expect(claudeRuns()).toHaveLength(0);
    expect(r.err).toContain("--name");
    expect(r.err.split("\n")).toContain("flume agent 'pick up it'\\''s xyz' -- --model opus");
  });

  /** An entry for alpha in %7, with a launcher of the given kind: live, gone (dead pid), reused (live pid, other start) or none. */
  const alphaIn7 = async (launcher: "live" | "gone" | "reused" | "none" = "none") => {
    const e: Record<string, string> = {
      name: "alpha",
      project: "",
      pane: "%7",
      created: "",
      last_launch: "",
    };
    if (launcher === "live" || launcher === "reused") {
      const pid = await fakeProcess();
      e.launcher_pid = String(pid);
      e.launcher_start =
        launcher === "live" ? (processStart(pid) as string) : "Thu Jan  1 00:00:00 1970";
    }
    if (launcher === "gone") {
      e.launcher_pid = "2147483000";
      e.launcher_start = "Thu Jan  1 00:00:00 1970";
    }
    writeEntry("alpha", e);
  };
  const panes = (...lines: string[]) =>
    writeFileSync(join(dir, "panes"), lines.map((l) => `${l}\n`).join(""));

  it("s-a5c1 refused while running in another pane", async () => {
    await alphaIn7("live");
    panes("%1 1 ", "%7 2 alpha");
    const r = flume(["agent", "--name", "alpha"], { TMUX_PANE: "%1" });
    expect(r.code).toBe(1);
    expect(r.err).toContain("%7");
    expect(claudeRuns()).toHaveLength(0);
    expect(entry("alpha").pane).toBe("%7");
  });

  it("s-a5c2 forced", async () => {
    await alphaIn7("live");
    panes("%7 2 alpha");
    const r = flume(["agent", "--name", "alpha", "--force"], at1);
    expect(r.code).toBe(0);
    expect(claudeRuns()).toHaveLength(1);
    expect(entry("alpha").pane).toBe("%1");
    expect(readFileSync(join(dir, "tmux.log"), "utf8")).toContain("@flume_agent alpha");
  });

  it.each([
    ["no launcher is recorded", "none", "%7 2 alpha"],
    ["its launcher process is gone", "gone", "%1 2 alpha"],
    ["its process ID is reused by a later process", "reused", "%7 2 beta"],
  ] as const)("s-16ed takes over when %s", async (_, launcher, line) => {
    await alphaIn7(launcher);
    panes(line);
    const r = flume(["agent", "--name", "alpha"], at1);
    expect(r.code).toBe(0);
    expect(claudeRuns()).toHaveLength(1);
    expect(entry("alpha").pane).toBe("%1");
    expect(r.err).toMatch(/^[^\n]*%7[^\n]*\n$/);
  });

  /** The launch ran claude, and left pane %1 alone with exactly this line. */
  const leftAlone = (r: ReturnType<typeof flume>, why: string) => {
    expect(r.code).toBe(0);
    expect(claudeRuns()).toHaveLength(1);
    expect(r.err).toBe(`flume: left the label of pane %1 alone: ${why}\n`);
    expect(entry("alpha").pane).toBe("");
    expect(existsSync(join(dir, "tmux.log"))).toBe(false);
  };

  it.each([
    ["s-8b9f a launch from a script in a pane labelled beta", "beta", {}],
    ["s-318b a launch from a script in a pane with no label", "", {}],
    ["s-8b9f a launch at another terminal", "beta", { FAKE_TTY: "/dev/pts/92" }],
  ])("%s", (_, label, tty) => {
    const r = flume(["agent", "--name", "alpha"], {
      ...at1,
      FAKE_TTY: "",
      FAKE_PANE_OPT: label,
      ...tty,
    });
    leftAlone(r, "this launch does not run at that pane's terminal");
  });

  it("s-55e5 tmux does not say which terminal the pane has", () => {
    const r = flume(["agent", "--name", "alpha"], { ...at1, FAKE_PANE_TTY: "" });
    leftAlone(r, "tmux did not say which terminal it has");
  });

  it("s-55e5 the other agent's liveness is unknown", () => {
    writeFileSync(join(dir, "bin", "ps"), "#!/bin/sh\necho 'ps: not allowed' >&2\nexit 1\n");
    chmodSync(join(dir, "bin", "ps"), 0o755);
    writeEntry("beta", {
      name: "beta",
      project: "",
      pane: "%1",
      created: "",
      last_launch: "",
      launcher_pid: String(process.pid),
      launcher_start: "Thu Jan  1 00:00:00 1970",
    });
    leftAlone(flume(["agent", "--name", "alpha"], at1), "agent beta is running in it");
  });

  it("s-16ed the launcher is recorded while claude runs and cleared after", () => {
    // The fake claude logs the entry it finds at its start.
    writeFileSync(
      join(dir, "bin", "claude"),
      `#!/bin/sh\ncp "${dir}/home/.flume/agents/alpha.yaml" "${dir}/during.yaml"\nexit 0\n`,
    );
    const r = flume(["agent", "--name", "alpha"]);
    expect(r.code).toBe(0);
    const during = parse(readFileSync(join(dir, "during.yaml"), "utf8"));
    expect(Number(during.launcher_pid)).toBeGreaterThan(0);
    expect(during.launcher_start).not.toBe("");
    expect(entry("alpha").launcher_pid).toBeUndefined();
    expect(entry("alpha").launcher_start).toBeUndefined();
  });

  it("s-a6c1 prime in the system prompt", () => {
    flume(["agent", "--name", "alpha", "--project", "web", "pick up xyz"]);
    const a = args(claudeRuns()[0] as string[]);
    const prime = a[a.indexOf("--append-system-prompt") + 1] as string;
    expect(prime).toContain("You are agent alpha");
    expect(prime).toContain(
      "Use the flume CLI to work with tasks; run `flume --help` to learn it.",
    );
    expect(prime).toContain(
      "- Never start `flume serve` yourself; only the human does. If flume says the\n  server is not running, ask the human to start it.",
    );
    expect(prime).toContain("You are working on project web, stored in $AGENT_PROJECT.");
    expect(prime).toContain("Read that project's CLAUDE.md and follow its instructions.");
    expect(a[a.indexOf("--name") + 1]).toBe("alpha");
    expect(a.at(-1)).toBe("pick up xyz");
  });

  it("s-a615 role is saved and reused", () => {
    flume(["agent", "--name", "alpha", "--role", "worker"]);
    expect(entry("alpha").role).toBe("worker");
    flume(["agent", "--name", "alpha"]);
    expect(entry("alpha").role).toBe("worker");
    expect(flume(["agent", "show", "alpha"]).out).toContain("role: worker");
    flume(["agent", "--name", "beta"]);
    expect(entry("beta").role).toBe("");
  });

  const models = () =>
    args(claudeRuns().at(-1) as string[]).flatMap((x, i, a) =>
      x === "--model" ? [a[i + 1]] : x.startsWith("--model=") ? [x.slice(8)] : [],
    );

  it("s-ed69 model is saved and reused", () => {
    flume(["agent", "--name", "alpha", "--model", "opus"]);
    flume(["agent", "--name", "alpha"]);
    expect(models()).toEqual(["opus"]);
    flume(["agent", "--name", "alpha", "--model", "sonnet"]);
    expect(models()).toEqual(["sonnet"]);
    expect(entry("alpha").model).toBe("sonnet");
    expect(flume(["agent", "show", "alpha"]).out).toContain("model: sonnet");
    expect(JSON.parse(flume(["agent", "show", "alpha", "--json"]).out).model).toBe("sonnet");
    flume(["agent", "--name", "beta"]);
    expect(models()).toEqual([]);
    expect(JSON.parse(flume(["agent", "show", "beta", "--json"]).out).model).toBeNull();
  });

  it("s-b5d9 model forms and where it is given", () => {
    const forms: [string, string[]][] = [
      ["a", ["--model", "opus"]],
      ["b", ["--model=opus"]],
      ["c", ["--", "--model", "opus"]],
      ["d", ["--", "--model=opus"]],
    ];
    for (const [n, f] of forms) {
      flume(["agent", "--name", n, ...f]);
      expect(models()).toEqual(["opus"]);
      expect(entry(n).model).toBe("opus");
    }
    flume(["agent", "--name", "e"]);
    expect(models()).toEqual([]);
    expect(entry("e").model).toBeUndefined();
    flume(["agent", "--name", "f", "--model", "default"]);
    expect(models()).toEqual(["default"]);
    expect(entry("f").model).toBe("default");
    const runs = claudeRuns().length;
    const g = flume(["agent", "--name", "g", "--model", "opus", "--", "--model", "sonnet"]);
    expect(g.code).toBe(2);
    expect(g.err).toContain("--model given twice");
    expect(claudeRuns().length).toBe(runs);
  });

  it("s-b891 start and restart keep the model", () => {
    writeEntry("alpha", {
      name: "alpha",
      project: "",
      role: "worker",
      model: "opus",
      pane: "",
      created: "x",
      last_launch: "x",
    });
    const old = process.env.HOME;
    process.env.HOME = join(dir, "home");
    let cmd: string;
    try {
      cmd = launchCommand("alpha");
    } finally {
      process.env.HOME = old;
    }
    expect(cmd).toBe("flume agent --name alpha --workspace --role worker");
    flume(["agent", "--name", "alpha", "--workspace", "--role", "worker"]);
    expect(models()).toEqual(["opus"]);
  });

  it("s-a7c1 default first prompt", () => {
    flume(["agent", "--name", "alpha", "--", "--add-dir", "x"]);
    const a = args(claudeRuns()[0] as string[]);
    expect(a.at(-1)).not.toBe("");
    expect(a.at(-1)).not.toContain("You are agent alpha");
    expect(a.at(-2)).toBe("--");
  });

  it("s-a1c2 name with an equals sign", () => {
    flume(["agent", "--name=alpha"]);
    expect(claudeRuns()[0]).toContain("AGENT_NAME=alpha");
  });

  it("s-3e24 the launch folder is saved", () => {
    flume(["agent", "--name", "alpha"]);
    expect(entry("alpha").folder).toBe(realpathSync(dir));
  });

  it("s-a3c2 name outside the pattern is refused", () => {
    const r = flume(["agent", "--name", "../evil"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("../evil");
    expect(r.err).toContain("[a-z0-9][a-z0-9-]*");
    expect(claudeRuns()).toHaveLength(0);
    expect(existsSync(join(dir, "home", ".flume"))).toBe(false);
  });

  it("s-a2c3 a bare argument is not a name", () => {
    const r = flume(["agent", "alpha"]);
    expect(r.code).toBe(2);
    expect(claudeRuns()).toHaveLength(0);
    expect(existsSync(join(dir, "home", ".flume", "agents", "alpha.yaml"))).toBe(false);
  });

  it("s-a2c4 claude option before the double dash", () => {
    const r = flume(["agent", "--name", "alpha", "--add-dir", "../lib", "fix the bug"]);
    expect(r.code).toBe(2);
    expect(r.err).toBe(
      'flume: unknown option --add-dir\nClaude options go after --, as in: flume agent "<prompt>" -- --add-dir ...\n',
    );
    expect(claudeRuns()).toHaveLength(0);
  });

  it("s-a2c5 name option before the double dash", () => {
    const r = flume(["agent", "--name", "alpha", "-n", "other"]);
    expect(r.code).toBe(2);
    expect(r.err).toContain("flume: unknown option -n\n");
    expect(claudeRuns()).toHaveLength(0);
  });

  const refused = (a: string[]) => {
    const r = flume(["agent", "--name", "alpha", ...a]);
    expect(r.code).toBe(2);
    expect(r.err).not.toBe("");
    expect(claudeRuns()).toHaveLength(0);
  };
  it("s-c1c1 two prompts", () => refused(["one", "--", "two"]));
  it("s-c1c2 claude name after the double dash", () => refused(["--", "--name", "other"]));
  it("s-c1c3 appended system prompt", () => refused(["--", "--append-system-prompt", "extra"]));
  it("s-c1c4 repeated single-value option", () =>
    refused(["--", "--model", "opus", "--model", "haiku"]));
  it("s-c1c6 missing value", () => refused(["--", "--model"]));

  it("s-c1c5 several-value option may repeat", () => {
    const r = flume(["agent", "--name", "alpha", "--", "--add-dir", "a", "--add-dir", "b"]);
    expect(r.code).toBe(0);
    const a = args(claudeRuns()[0] as string[]);
    expect(a.join(" ")).toContain("--add-dir a --add-dir b");
  });

  it("s-c2c1 help", () => {
    const r = flume(["agent", "--help"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("[--force]");
    expect(r.out).toContain("[-- <claude-arg>...]");
  });

  it("s-a8c2 built-in documents in the prime text", () => {
    const out = flume(["prime", "--name", "alpha"]).out;
    expect(out).toContain("# Using flume");
    expect(out).not.toContain("# Flume workflow");
  });

  it("s-a9c1 prime with a project", () => {
    const r = flume(["prime", "--name", "alpha", "--project", "web"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("You are agent alpha");
    expect(r.out).toContain(
      "Use the flume CLI to work with tasks; run `flume --help` to learn it.",
    );
    expect(r.out).toContain("You are working on project web, stored in $AGENT_PROJECT.");
    expect(r.out).toContain("Read that project's CLAUDE.md and follow its instructions.");
  });

  it.each([
    ["alpha", { AGENT_NAME: "alpha" }, "alpha", "maker"],
    ["not set", {}, "beta", "checker"],
    ["empty", { AGENT_NAME: "" }, "beta", "checker"],
  ] as [string, Record<string, string>, string, string][])(
    "s-3716 prime without a name in a pane labelled beta, AGENT_NAME %s",
    (_, env, name, role) => {
      config("root: .\n");
      currentForm(dir);
      mkdirSync(join(dir, "flume", "workspace", "roles"), { recursive: true });
      for (const [n, r] of [
        ["alpha", "maker"],
        ["beta", "checker"],
      ] as const) {
        writeEntry(n, { name: n, project: "", role: r, created: "", last_launch: "" });
        writeFileSync(
          join(dir, "flume", "workspace", "roles", `${r}.md`),
          `# Role\n\nI am a ${r}.\n`,
        );
      }
      const inPane = { TMUX_PANE: "%2", FAKE_PANE_OPT: "beta", ...env };
      const text = flume(["prime"], inPane);
      expect(text.err).toBe("");
      expect(text.code).toBe(0);
      expect(text.out.split("\n")[0]).toBe(`<flume_prime agent="${name}" role="${role}">`);
      expect(text.out).toContain(`You are agent ${name},`);
      const layers = flume(["prime", "--layers"], inPane);
      expect(layers.code).toBe(0);
      expect(layers.out.match(/I am a \w+/g)).toEqual([`I am a ${role}`]);
    },
  );

  const listEntry = (n: string, pane: string, project = "", extra: Record<string, string> = {}) =>
    writeEntry(n, { name: n, project, pane, created: "", last_launch: `t-${n}`, ...extra });
  const launcherOf = async (kind: "live" | "reused"): Promise<Record<string, string>> => {
    const pid = await fakeProcess();
    return {
      launcher_pid: String(pid),
      launcher_start: kind === "live" ? (processStart(pid) as string) : "Thu Jan  1 00:00:00 1970",
    };
  };
  const inTmux = { TMUX_PANE: "%9" };

  it("s-b1c1 list live column", async () => {
    listEntry("a", "%1", "", await launcherOf("live"));
    listEntry("b", "%2");
    listEntry("c", "%3", "", { launcher_pid: "2147483000", launcher_start: "x" });
    listEntry("d", "%4", "", await launcherOf("reused"));
    // a's pane shows node; the pane plays no part in the answer.
    writeFileSync(join(dir, "panes"), "%1 11 a\n%2 12 b\n");
    const r = flume(["agent", "list"], inTmux);
    const row = (n: string) =>
      (r.out.split("\n").find((l) => l.startsWith(`${n} `)) ?? "").split(/\s+/);
    expect(r.out).toMatch(/^NAME\s+PANE\s+WORKSPACE\s+PROJECT\s+LIVE\s+LAST-LAUNCH/);
    expect(["a", "b", "c", "d"].map((n) => row(n)[4])).toEqual(["yes", "no", "no", "no"]);
  });

  it("s-b1c2 list as JSON", async () => {
    listEntry("a", "%1", "web", await launcherOf("live"));
    listEntry("b", "%2");
    const r = flume(["agent", "list", "--json"], inTmux);
    expect(r.code).toBe(0);
    const rows = JSON.parse(r.out) as Record<string, string>[];
    expect(rows.map((x) => [x.name, x.live])).toEqual([
      ["a", "yes"],
      ["b", "no"],
    ]);
    expect(rows[0]).toMatchObject({ project: "web", pane: "%1", last_launch: "t-a" });
  });

  it.each([
    ["outside tmux", {} as Record<string, string>],
    ["when the query fails", { TMUX_PANE: "%9", FAKE_PANES_FAIL: "1" }],
  ])("s-2532 list needs no tmux %s", async (_, env) => {
    listEntry("a", "%1", "", await launcherOf("live"));
    const r = flume(["agent", "list"], env);
    expect(r.code).toBe(0);
    expect(r.out.split("\n")[1]).toMatch(/^a\s+%1\s+-\s+-\s+yes\s+t-a\s+-\s+-\s+kept\s+-$/);
    const j = flume(["agent", "list", "--json"], env);
    expect(j.code).toBe(0);
    expect(JSON.parse(j.out)[0].live).toBe("yes");
  });

  it("s-ee9a agent list with no header and empty", () => {
    const empty = flume(["agent", "list"]);
    expect(empty.code).toBe(0);
    expect(empty.out).toBe(
      "NAME  PANE  WORKSPACE  PROJECT  LIVE  LAST-LAUNCH  LAST-SEEN  CONTEXT  PLACE  NOTE\n",
    );
    const nothing = flume(["agent", "list", "--no-header"]);
    expect([nothing.code, nothing.out]).toEqual([0, ""]);
    writeEntry("alpha", { name: "alpha", project: "", pane: "", created: "c", last_launch: "l" });
    const one = flume(["agent", "list", "--no-header"]);
    expect(one.code).toBe(0);
    expect(one.out).toMatch(/^alpha +- +- +- +no +l +- +- +kept +-\n$/);
  });

  it("s-b2c1 show", () => {
    flume(["agent", "--name", "alpha", "--project", "web"]);
    const r = flume(["agent", "show", "alpha"]);
    expect(r.code).toBe(0);
    expect(r.out).toContain("project: web");
    expect(() => JSON.parse(r.out)).toThrow();
    expect(flume(["agent", "show", "nope"]).code).toBe(1);
  });

  it("s-e1c4 show and list display last_seen", () => {
    writeEntry("alpha", {
      name: "alpha",
      project: "",
      pane: "",
      created: "c",
      last_launch: "l",
      last_seen: "2026-11-17T10:00:00.000Z",
    });
    writeEntry("b", { name: "b", project: "", pane: "", created: "c", last_launch: "l" });
    expect(JSON.parse(flume(["agent", "show", "alpha", "--json"]).out).last_seen).toBe(
      "2026-11-17T10:00:00.000Z",
    );
    const lines = flume(["agent", "list"]).out.split("\n");
    expect(lines[0]).toContain("LAST-SEEN");
    expect(lines.find((l) => l.startsWith("alpha"))).toMatch(
      /2026-11-17T10:00:00.000Z +- +kept +-$/,
    );
    expect(lines.find((l) => l.startsWith("b"))).toMatch(/ l +- +- +kept +-$/);
  });

  it("s-b2c2 show as JSON", () => {
    flume(["agent", "--name", "alpha", "--project", "web"]);
    const r = flume(["agent", "show", "alpha", "--json"]);
    expect(r.code).toBe(0);
    expect(JSON.parse(r.out)).toMatchObject({ name: "alpha", project: "web" });
    expect(flume(["agent", "show", "nope", "--json"]).code).toBe(1);
  });
});
