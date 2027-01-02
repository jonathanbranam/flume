// @vitest-environment jsdom
// The pages, driven in a simulated browser against a real daemon in a temporary workspace.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../ui/src/App.tsx";
import { browser } from "../../ui/src/api.ts";
import { type Processes, standIns } from "../count-work.ts";
import { register, repo, sandbox, write } from "../layout-fixture.ts";
import { serveAddress } from "../serve-ready.ts";
import { resultIsOld } from "../waiting-fixture.ts";
import { stopClock, type TestClock } from "./clock.ts";

const DOCUMENT = `---
id: fl-yatv
repos: [web, api]
---

# Title

| Name | Value |
|------|------:|
| a    | 1     |

> A quote
> of two lines.

1. first
   1. nested
2. second

\`\`\`ts
const a = "<b>";
\`\`\`

- [x] done
- [ ] not done

<script>window.ran = true</script>

Inline <b>html</b> too.

## Links

[relative](other.md), [[guide]], [[other|by label]], [gone](gone.md), [[gone too]],
<https://example.com>, ![a shot](shot.png) and ![far](https://example.com/x.png).
`;

const YAML = "---\na:   1\n---\nb: <x>\n";
const SOURCE = "export const  a = 1;\n";

const POINTER = "[to hidden](../.notes/hidden.md) and [[.notes/hidden|by wiki]]\n";

/** Each file of the project and the day it was changed. */
const WEB: [string, number, string][] = [
  ["docs/pointer.md", 11, POINTER],
  ["docs/page.md", 12, DOCUMENT],
  ["docs/other.md", 13, "# Other\n"],
  ["docs/guide.md", 14, "# Guide\n"],
  ["docs/shot.png", 15, "not really a picture"],
  ["config.yaml", 16, YAML],
  ["src/main.ts", 17, SOURCE],
  ["big.txt", 18, "x".repeat(3_000_000)],
  [".notes/hidden.md", 19, "# Hidden\n"],
];

/** The checkout: in the simulated browser import.meta.url may be an address of the web, not of a file. */
const REPO = join(import.meta.dirname, "../..");
const bin = join(REPO, "bin/flume.js");
const START = `import("${join(REPO, "src/migrations/format.ts")}").then((m) => process.stdout.write(m.startText()))`;
const { top, env } = sandbox("flume-ui-");
const realFetch = globalThis.fetch;
let daemon: ChildProcess;
/** What the daemon starts. */
let processes: Processes;
let url: string;
/** Requests the page is still waiting for. */
let waiting = 0;
/** What the daemon would answer a device elsewhere, by "METHOD address". */
const elsewhere = new Map<string, (signal?: AbortSignal | null) => Response | Promise<Response>>();
/** Each request the page made, as "METHOD address". */
let requests: string[] = [];
const reload = vi.fn();
/** The pages' clock: an open page asks whether something changed only when a test moves it. */
let time: TestClock;

beforeAll(async () => {
  const root = join(top, "root");
  const web = join(top, "web");
  repo(root, {
    // Read in a process of its own: flume's modules find their files by their own address.
    "flume/migrations.yaml": execFileSync("node", ["-e", START], { encoding: "utf8" }),
    "flume/tasks/ui-picker-yatv/body.md": "# The ask\n",
  });
  register(root, "web");
  repo(web, {});
  write(top, { ".flume/config.yaml": "root: root\npush_tasks_repo: false\n" });
  for (const [path, day, text] of WEB) {
    write(web, { [path]: "" });
    writeFileSync(join(web, path), text);
    const changed = new Date(Date.UTC(2026, 11, day, 12));
    utimesSync(join(web, path), changed, changed);
  }
  const keep = new Date(Date.UTC(2026, 0, 1));
  utimesSync(join(web, ".keep"), keep, keep);
  // A process of its own: the daemon cannot run inside the simulated browser.
  processes = standIns(join(top, "work"));
  daemon = spawn("node", [bin, "serve"], { cwd: top, env: { ...env, PATH: processes.path } });
  url = await serveAddress(daemon);
});
afterAll(async () => {
  const exited = new Promise((done) => daemon.once("exit", done));
  daemon.kill("SIGTERM");
  await exited;
  rmSync(top, { recursive: true, force: true });
});

let root: Root | undefined;

function close() {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
}

beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  localStorage.clear();
  sessionStorage.clear();
  elsewhere.clear();
  requests = [];
  time = stopClock();
  reload.mockReset();
  browser.reload = reload;
  vi.stubGlobal("fetch", async (address: string, { signal, ...init }: RequestInit = {}) => {
    waiting++;
    try {
      const asked = `${init.method ?? "GET"} ${address}`;
      requests.push(asked);
      const other = elsewhere.get(asked) ?? elsewhere.get("*");
      if (other) return await other(signal);
      const response = await realFetch(url + address, init);
      return new Response(await response.text(), { status: response.status });
    } finally {
      waiting--;
    }
  });
  window.scrollTo = ((_x: number, y: number) => {
    Object.assign(window, { scrollY: y });
  }) as typeof window.scrollTo;
  Element.prototype.scrollIntoView = vi.fn();
  // The simulated browser has no layout: everything stands at the top, but for the tests that lay out.
  Range.prototype.getBoundingClientRect = () => new DOMRect();
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
  };
});

afterEach(() => {
  close();
  vi.unstubAllGlobals();
});

/** Lets requests answer and the page settle. */
async function settle() {
  // Each turn is an act of its own: React applies what arrived when an act ends.
  for (let quiet = 0; quiet < 3; quiet = waiting === 0 ? quiet + 1 : 0) {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
  }
}

/** Opens an address as a fresh browser tab does. */
async function open(address: string) {
  close();
  history.pushState(null, "", address);
  const element = document.body.appendChild(document.createElement("div"));
  const tab = createRoot(element);
  root = tab;
  await act(async () => tab.render(<App />));
  await settle();
}

/** The question for the number of waiting requests alone. */
const NUMBER = "GET /api/changes?waiting=1";

/** Lets a page that is open ask once whether something changed, and show it. */
async function ask() {
  await act(async () => time.advance(5000));
  await settle();
}

const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector);
const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
const texts = (selector: string) => $$(selector).map((element) => element.textContent);
const link = (text: string) => $$("a").find((a) => a.textContent?.includes(text)) as HTMLElement;
const picker = () => $<HTMLSelectElement>('select[aria-label="Project"]')?.value;

async function click(element: Element | undefined | null) {
  await act(async () => (element as HTMLElement).click());
  await settle();
}

async function move(direction: "back" | "forward") {
  history[direction]();
  await settle();
}

async function type(value: string) {
  const field = $<HTMLInputElement>('input[type="search"]') as HTMLInputElement;
  await act(async () => field.focus());
  await settle();
  await act(async () => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    set?.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
  return field;
}

async function choose(label: string, value: string) {
  const select = $<HTMLSelectElement>(`select[aria-label="${label}"]`) as HTMLSelectElement;
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
}

const enter = async (field: Element) => {
  await act(async () => {
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  await settle();
};

describe("projects and folders", () => {
  // s-057c
  it("starts a new device on the flume root's top folder", async () => {
    await open("/docs");
    expect(location.pathname).toBe("/docs/root/");
    expect(picker()).toBe("root");
    expect(texts(".list strong")).toContain("flume/");
  });

  // s-c21b
  it("lists the root and the projects under All projects, and follows them to a file", async () => {
    await open("/docs");
    await choose("Project", "*");
    expect(location.pathname).toBe("/docs");
    expect(texts(".list > li > a > strong")).toEqual(["root", "web"]);
    await click(link("web"));
    await click(link("docs/"));
    await click(link("other.md"));
    expect($(".markdown h1")?.textContent).toBe("Other");
    expect(picker()).toBe("*");
  });

  // s-39fe
  it("remembers the picked project on the device", async () => {
    await open("/docs");
    await choose("Project", "web");
    await open("/docs");
    expect(location.pathname).toBe("/docs/web/");
  });

  // s-67b5
  it("opens a deep link with its project picked, and a folder without its slash", async () => {
    localStorage.setItem("flume.repo", "*");
    await open("/docs/web/docs/other.md");
    expect(picker()).toBe("web");
    await open("/docs/web/docs");
    expect(location.pathname).toBe("/docs/web/docs/");
    expect(link("guide.md")).toBeDefined();
  });

  // s-f3c8
  it("shows when each file changed, and what changed last, newest first", async () => {
    await open("/docs/web/");
    expect($('.list a[href="/docs/web/config.yaml"] time')?.getAttribute("datetime")).toBe(
      "2026-12-16T12:00:00.000Z",
    );
    const recent = $$('section[aria-label="Recently changed"] strong').map((e) => e.textContent);
    expect(recent.slice(0, 3)).toEqual(["big.txt", "main.ts", "config.yaml"]);
  });

  // s-1ce7
  it("leaves hidden folders and files out of a folder and of what changed last", async () => {
    await open("/docs/web/");
    expect(texts(".list strong")).toContain("docs/");
    expect(texts(".list strong")).not.toContain(".notes/");
    const recent = () => texts('section[aria-label="Recently changed"] strong');
    expect(recent()).toContain("big.txt");
    expect(recent()).not.toContain("hidden.md");
    await choose("Project", "*");
    await open("/docs");
    expect(recent()).toContain("big.txt");
    expect(recent()).not.toContain("hidden.md");
  });

  // s-cbb4
  it("says when there is nothing at an address", async () => {
    await open("/docs/web/nowhere.md");
    expect($('[role="alert"]')?.textContent).toContain("Not found");
  });
});

describe("the login of another device (r-3d22)", () => {
  const answers = (status: number, body: unknown) => () =>
    new Response(JSON.stringify(body), { status });
  const button = () => $$("header button").find((b) => b.textContent === "Log out");
  const OTHER = "/docs/web/docs/other.md";

  it("s-4803: has a button to log out only when logged in", async () => {
    await open(OTHER);
    expect(requests).toContain("GET /api/login");
    expect(button()).toBeUndefined();
    const failures = [answers(500, { error: "x" }), () => Promise.reject(new TypeError("gone"))];
    for (const failing of failures) {
      elsewhere.set("GET /api/login", failing);
      await open(OTHER);
      expect($(".markdown h1")?.textContent).toBe("Other");
      expect(button()).toBeUndefined();
    }
    elsewhere.set("GET /api/login", answers(200, { logged_in: true }));
    await open(OTHER);
    expect($(".markdown h1")?.textContent).toBe("Other");
    expect(button()).toBeDefined();
    expect(reload).not.toHaveBeenCalled();
  });

  it("s-4213: logs out and loads the page again", async () => {
    elsewhere.set("GET /api/login", answers(200, { logged_in: true }));
    await open(OTHER);
    reload.mockImplementation(() => requests.push("reload"));
    requests = [];
    await click(button());
    expect(requests).toEqual(["POST /api/logout", "reload"]);
  });

  it("s-f6e6: loads the page again when the login has ended", async () => {
    await open("/docs/web/docs/");
    elsewhere.set("*", answers(401, { error: "log in first" }));
    await click(link("other.md"));
    expect(reload).toHaveBeenCalled();
    expect(location.pathname).toBe(OTHER);
    expect($('[role="alert"]')).toBeNull();

    // The list of projects has no file to ask about: the question for the number finds it out.
    elsewhere.clear();
    reload.mockReset();
    await open("/docs");
    await choose("Project", "*");
    elsewhere.set("*", answers(401, { error: "log in first" }));
    await act(async () => time.advance(29_999));
    await settle();
    expect(reload).not.toHaveBeenCalled();
    await act(async () => time.advance(1));
    await settle();
    expect(reload).toHaveBeenCalledOnce();
    expect($('[role="alert"]')).toBeNull();
  });
});

describe("a document", () => {
  // s-36c6
  it("shows tables, quotes, lists, code and task boxes in their form", async () => {
    await open("/docs/web/docs/page.md");
    expect(texts(".scroll table th")).toEqual(["Name", "Value"]);
    expect(texts(".scroll table td")).toEqual(["a", "1"]);
    expect($(".markdown blockquote p")?.textContent).toContain("of two lines.");
    expect($(".markdown ol li ol li")?.textContent).toBe("nested");
    expect($(".markdown pre code")?.textContent).toBe('const a = "<b>";\n');
    expect(
      $$('.markdown input[type="checkbox"]').map((e) => (e as HTMLInputElement).checked),
    ).toEqual([true, false]);
  });

  // s-5b18
  it("shows raw HTML as text and runs none of it", async () => {
    await open("/docs/web/docs/page.md");
    expect($(".markdown script")).toBeNull();
    expect($(".markdown b")).toBeNull();
    expect(texts(".markdown pre").map((t) => t?.trim())).toContain(
      "<script>window.ran = true</script>",
    );
    expect($(".markdown")?.textContent).toContain("Inline <b>html</b> too.");
    expect("ran" in window).toBe(false);
  });

  // s-03fb
  it("folds front matter into Details, as keys and values", async () => {
    await open("/docs/web/docs/page.md");
    expect($<HTMLDetailsElement>("details.front")?.open).toBe(false);
    expect(texts("details.front th")).toEqual(["id", "repos"]);
    expect(texts("details.front td")).toEqual(["fl-yatv", "web, api"]);
    expect($(".markdown")?.textContent).not.toContain("fl-yatv");
  });

  // s-5e6b
  it("links to what the repo has, and shows the rest as text", async () => {
    await open("/docs/web/docs/page.md");
    const hrefs = Object.fromEntries(
      $$(".markdown a").map((a) => [a.textContent, a.getAttribute("href")]),
    );
    expect(hrefs).toEqual({
      relative: "/docs/web/docs/other.md",
      guide: "/docs/web/docs/guide.md",
      "by label": "/docs/web/docs/other.md",
      "https://example.com": "https://example.com",
      far: "https://example.com/x.png",
    });
    expect(texts(".markdown .missing")).toEqual(["gone", "gone too"]);
    expect($(".markdown img")?.getAttribute("src")).toBe("/docs/web/docs/shot.png");
    await click($(".markdown a[href$='guide.md']"));
    expect($(".markdown h1")?.textContent).toBe("Guide");
  });

  // s-694f
  it("links to a hidden file, which opens", async () => {
    await open("/docs/web/docs/pointer.md");
    const address = "/docs/web/.notes/hidden.md";
    expect($$(".markdown a").map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["to hidden", address],
      ["by wiki", address],
    ]);
    await click(link("to hidden"));
    expect(location.pathname).toBe(address);
    expect($(".markdown h1")?.textContent).toBe("Hidden");
  });

  // s-eadb
  it("opens a sheet of its headings, with no new history entry", async () => {
    await open("/docs/web/docs/page.md");
    const entries = history.length;
    await click($(".contents-button"));
    expect($<HTMLDialogElement>("dialog")?.open).toBe(true);
    expect(texts("dialog li button")).toEqual(["Title", "Links"]);
    await click($$("dialog li button")[1]);
    expect($<HTMLDialogElement>("dialog")?.open).toBe(false);
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(history.length).toBe(entries);
  });
});

describe("what a page asks for (r-dc0e)", () => {
  const documents = () => requests.filter((r) => r.startsWith("GET /api/documents/"));
  const asked = (what: string) => documents().filter((r) => r.includes(`/documents/${what}`));

  it("asks where the links of a document lead, and never for every file", async () => {
    await open("/docs/web/docs/page.md");
    expect(documents().map((r) => r.replace(/\?.*/, ""))).toEqual([
      "GET /api/documents/repos",
      "GET /api/documents/folder",
      "GET /api/documents/file",
      "GET /api/documents/lookup",
    ]);
    await open("/docs/web/docs/other.md");
    await open("/docs/web/config.yaml");
    expect(asked("lookup")).toHaveLength(1);
    await open("/docs/web/");
    expect(asked("recent")).toEqual(["GET /api/documents/recent?repo=web"]);
    expect(asked("files")).toEqual([]);
  });

  it("asks in several short requests when there are many links", async () => {
    const lines = Array.from({ length: 400 }, (_, i) => `- [n${i}](gone/number-${i}.md)`);
    const text = [...lines, "- [there](other.md)", `- [long](${"x".repeat(9000)})`, ""].join("\n");
    writeFileSync(join(top, "web/many.md"), text);
    writeFileSync(join(top, "web/docs/many.md"), text);
    try {
      await open("/docs/web/docs/many.md");
      expect(asked("lookup").length).toBeGreaterThan(2);
      for (const request of asked("lookup"))
        expect(request.split("?")[1]?.length).toBeLessThanOrEqual(8192);
      expect($$(".markdown a").map((a) => a.getAttribute("href"))).toEqual([
        "/docs/web/docs/other.md",
      ]);
    } finally {
      rmSync(join(top, "web/many.md"));
      rmSync(join(top, "web/docs/many.md"));
    }
  });

  const question = "GET /api/changes?repo=web&file=docs%2Fpage.md";

  it("s-403b: loads next to nothing when many files come and go", async () => {
    const many = join(top, "web/burst");
    const names = Array.from({ length: 1000 }, (_, i) => join(many, `${i}.md`));
    const create = () => {
      for (const name of names) writeFileSync(name, "x\n");
    };
    mkdirSync(many);
    try {
      await open("/docs/web/docs/page.md");
      requests = [];
      processes.clear();
      create();
      await ask();
      for (const name of names) rmSync(name);
      await ask();
      expect({ requests, calls: processes.calls() }).toEqual({
        requests: [question, question],
        calls: [],
      });
      requests = [];
      create();
      for (let i = 0; i < 6; i++) await ask();
      for (const name of names) rmSync(name);
      const withNumber = requests.filter((r) => r === `${question}&waiting=1`);
      expect([requests.length, withNumber.length]).toEqual([6, 1]);
      expect(processes.calls()).toEqual([]);

      writeFileSync(join(many, "first.md"), "x\n");
      await open("/docs/web/burst/");
      requests = [];
      processes.clear();
      create();
      await ask();
      expect(texts(".list strong, .list span")).toHaveLength(1001);
      for (const name of names) rmSync(name);
      await ask();
      expect(texts(".list span")).toEqual(["first.md"]);
      await ask();
      await ask();
      const loads = requests.filter((r) => !r.startsWith("GET /api/changes?"));
      expect(loads).toEqual(Array(2).fill("GET /api/documents/folder?repo=web&path=burst"));
      expect(processes.calls()).toHaveLength(2);
    } finally {
      rmSync(many, { recursive: true });
    }
  });

  it("s-f5fe: loads a changed file once, and then only asks", async () => {
    const page = join(top, "web/docs/page.md");
    const other = join(top, "web/docs/other.md");
    const day = (n: number) => new Date(Date.UTC(2026, 11, n, 12));
    try {
      await open("/docs/web/docs/page.md");
      requests = [];
      writeFileSync(page, "# New\n");
      await ask();
      const load = "GET /api/documents/file?repo=web&path=docs%2Fpage.md";
      expect(requests).toEqual([question, load]);
      processes.clear();
      requests = [];
      for (let i = 0; i < 3; i++) await ask();
      writeFileSync(other, "# Other\n");
      await ask();
      await act(async () => time.advance(4999));
      await settle();
      expect({ requests, calls: processes.calls() }).toEqual({
        requests: Array(4).fill(question),
        calls: [],
      });
      requests = [];
      for (let i = 0; i < 8; i++) await ask();
      // 30 seconds after the page was opened the number is asked for too, in the same question.
      expect({ requests, calls: processes.calls() }).toEqual({
        requests: [
          `${question}&waiting=1`,
          ...Array(5).fill(question),
          `${question}&waiting=1`,
          question,
        ],
        calls: [],
      });
    } finally {
      writeFileSync(page, DOCUMENT);
      utimesSync(page, day(12), day(12));
      utimesSync(other, day(13), day(13));
    }
  });
});

/** Files of the project that a test changes, with their text and day, put back at its end. */
function putBack(...paths: string[]) {
  for (const [path, day, text] of WEB.filter(([path]) => paths.includes(path))) {
    const changed = new Date(Date.UTC(2026, 11, day, 12));
    write(join(top, "web"), { [path]: text });
    utimesSync(join(top, "web", path), changed, changed);
  }
}
const heading = () => $(".markdown h1")?.textContent;
const gone = () => $(".note")?.textContent ?? "";
const inWeb = (path: string) => join(top, "web", path);

describe("an open page follows the disk (r-2a64)", () => {
  const OTHER = "/docs/web/docs/other.md";
  const change = (text: string) => writeFileSync(inWeb("docs/other.md"), text);
  afterEach(() => putBack("docs/other.md"));

  it("follows a file that back leads to and that was not shown before, as after a reload", async () => {
    const path = "docs/unseen.md";
    writeFileSync(inWeb(path), "# Unseen\n");
    try {
      history.pushState(null, "", `/docs/web/${path}`);
      await open(OTHER);
      await move("back");
      expect(heading()).toBe("Unseen");
      writeFileSync(inWeb(path), "# Changed\n");
      await ask();
      expect(heading()).toBe("Changed");
    } finally {
      rmSync(inWeb(path));
    }
  });

  it("s-6c50: an open file, whoever changes it", async () => {
    const tasks = join(top, "root");
    const flume = (input: string, ...args: string[]) =>
      execFileSync("node", [bin, ...args], { cwd: tasks, env, encoding: "utf8", input });
    flume("", "task", "new", "--area", "ui", "--slug", "followed", "Followed");
    const folder = readdirSync(join(tasks, "flume/tasks")).find((n) => n.includes("followed"));
    const path = `flume/tasks/${folder}/body.md`;
    try {
      await open(`/docs/root/${path}`);
      const entries = history.length;
      flume("# By flume\n", "task", "write", folder?.slice(-4) as string, "body");
      await ask();
      expect(heading()).toBe("By flume");

      writeFileSync(join(tasks, path), "# By an editor\n\n## More\n");
      await ask();
      expect(heading()).toBe("By an editor");
      expect(texts("dialog li button")).toEqual(["By an editor", "More"]);
      execFileSync("git", ["checkout", "-q", "--", path], { cwd: tasks });
      await ask();
      expect(heading()).toBe("By flume");
      expect(texts("dialog li button")).toEqual(["By flume"]);
      expect(history.length).toBe(entries);
    } finally {
      rmSync(join(tasks, "flume/tasks", folder as string), { recursive: true });
    }
  });

  it("s-7a81: an open folder, also one opened without its last slash", async () => {
    const files = { "live/a.md": "a\n", "live/b.md": "b\n" };
    try {
      for (const address of ["/docs/web/live/", "/docs/web/live"]) {
        write(top, { "web/live/a.md": files["live/a.md"], "web/live/b.md": files["live/b.md"] });
        await open(address);
        expect(texts(".list > li > a > :first-child")).toEqual(["a.md", "b.md"]);
        write(join(top, "web"), {
          "live/c.md": "c\n",
          "live/sub/d.md": "d\n",
          "live/secret.md": "s\n",
          "live/.gitignore": "secret.md\n",
        });
        rmSync(inWeb("live/a.md"));
        const day = new Date(Date.UTC(2026, 10, 1));
        utimesSync(inWeb("live/b.md"), day, day);
        await ask();
        expect(texts(".list > li > a > :first-child")).toEqual(["sub/", "b.md", "c.md"]);
        expect($(".list time")?.getAttribute("datetime")).toBe(day.toISOString());
        rmSync(inWeb("live"), { recursive: true });
      }
    } finally {
      rmSync(inWeb("live"), { recursive: true, force: true });
    }
  });

  it("s-a682: a new part of a task, and a new file at the top of a project", async () => {
    const task = "flume/tasks/live-abcd";
    const parts = () => texts(".parts a");
    const title = `GET /api/documents/file?${new URLSearchParams({ repo: "root", path: `${task}/task.yaml` })}`;
    write(join(top, "root"), {
      [`${task}/task.yaml`]: "title: Live\n",
      [`${task}/body.md`]: "# Body\n",
      [`${task}/plan.md`]: "# Plan\n",
    });
    try {
      await open(`/docs/root/${task}/body.md`);
      expect(parts()).toEqual(["body", "plan"]);
      requests = [];
      write(join(top, "root"), { [`${task}/design.md`]: "# Design\n" });
      await ask();
      expect(parts()).toEqual(["body", "design", "plan"]);
      expect(fileNavs()).toEqual([[["Next >", "design.md"]], [["Next >", "design.md"]]]);
      expect(document.title).toBe("body - Live - flume");
      writeFileSync(join(top, "root", task, "body.md"), "# Another body\n");
      await ask();
      expect(heading()).toBe("Another body");
      expect(requests).not.toContain(title);

      await open("/docs/web/config.yaml");
      processes.clear();
      write(join(top, "web"), { "d.md": "d\n" });
      await ask();
      expect(fileNavs()[0]?.at(-1)).toEqual(["Next >", "d.md"]);
      const lists = processes.calls("git").filter((call) => call.includes("ls-files"));
      expect(lists.length).toBeGreaterThan(0);
      for (const call of lists) expect(call).toMatch(/ -- \S/);
    } finally {
      rmSync(join(top, "root", task), { recursive: true });
      rmSync(inWeb("d.md"), { force: true });
    }
  });

  it("s-42fc: says that a file is gone, and shows it when it is back", async () => {
    await open(OTHER);
    rmSync(inWeb("docs/other.md"));
    await ask();
    expect(heading()).toBe("Other");
    expect(gone()).toContain("This file is gone");
    requests = [];
    await ask();
    expect(requests).toEqual(["GET /api/changes?repo=web&file=docs%2Fother.md"]);
    change("# Back\n");
    await ask();
    expect(heading()).toBe("Back");
    expect($(".note")).toBeNull();

    const task = join(top, "root/flume/tasks/left-abcd");
    write(task, { "task.yaml": "title: Left\n", "body.md": "# B\n", "plan.md": "# Plan\n" });
    try {
      await open("/docs/root/flume/tasks/left-abcd/plan.md");
      expect(document.title).toBe("plan - Left - flume");
      expect(fileNavs()).toHaveLength(2);
      rmSync(task, { recursive: true });
      await ask();
      expect(heading()).toBe("Plan");
      expect(gone()).toContain("This file is gone");
      expect([$(".parts"), fileNavs()]).toEqual([null, []]);
      expect(document.title).toBe("plan.md - left-abcd - flume");
      requests = [];
      await ask();
      expect(requests).toHaveLength(1);
      write(task, { "a.md": "a\n" });
      await open("/docs/root/flume/tasks/left-abcd/");
      rmSync(task, { recursive: true });
      await ask();
      expect(gone()).toContain("This folder is gone");
      expect(link("a.md")).toBeDefined();
    } finally {
      rmSync(task, { recursive: true, force: true });
    }
  });

  it("s-dbe2: never shows the new text of a file that git now ignores", async () => {
    await open(OTHER);
    expect(fileNavs()).toHaveLength(2);
    write(join(top, "web"), { "docs/.gitignore": "other.md\n" });
    try {
      change("# THE SECRET\n");
      await ask();
      expect(heading()).toBe("Other");
      expect(gone()).toContain("git now ignores it");
      expect(fileNavs()).toEqual([]);
      expect(document.body.textContent).not.toContain("THE SECRET");
    } finally {
      rmSync(inWeb("docs/.gitignore"));
    }
  });

  it("s-5dc7: draws nothing and loads nothing while nothing changes", async () => {
    for (const [address, asked] of [
      [OTHER, "file=docs%2Fother.md"],
      ["/docs/web/docs/", "folder=docs"],
    ]) {
      await open(address as string);
      const drawn = vi.fn();
      const watcher = new MutationObserver(drawn);
      watcher.observe(document, { subtree: true, childList: true, characterData: true });
      requests = [];
      processes.clear();
      for (let i = 0; i < 4; i++) await ask();
      // Only its time: the file's page shows no time, and is not drawn either.
      if (address === OTHER) {
        utimesSync(inWeb("docs/other.md"), new Date(), new Date());
        expect(processes.calls()).toEqual([]);
        await ask();
        requests = requests.filter((r) => !r.includes("/documents/file"));
        expect(requests).toHaveLength(5);
      } else expect(processes.calls()).toEqual([]);
      expect(new Set(requests)).toEqual(new Set([`GET /api/changes?repo=web&${asked}`]));
      watcher.disconnect();
      expect(drawn).not.toHaveBeenCalled();
    }
  });

  it("s-ce35: asks nothing while hidden, and at once when it is shown again", async () => {
    let visible = true;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (visible ? "visible" : "hidden"),
    });
    const show = async (yes: boolean) => {
      visible = yes;
      await act(async () => document.dispatchEvent(new Event("visibilitychange")));
      await settle();
    };
    try {
      await open(OTHER);
      requests = [];
      await show(false);
      change("# Meanwhile\n");
      for (let i = 0; i < 20; i++) await ask();
      expect(requests).toEqual([]);
      await show(true);
      expect(heading()).toBe("Meanwhile");

      elsewhere.set("*", () => Promise.reject(new TypeError("no network")));
      requests = [];
      for (let s = 0; s < 120; s += 5) await ask();
      // After 5, 10, 20, 30 and 30 seconds.
      expect(requests).toHaveLength(5);
      expect(heading()).toBe("Meanwhile");
      change("# Back on the network\n");
      elsewhere.clear();
      await act(async () => window.dispatchEvent(new Event("online")));
      await settle();
      expect(heading()).toBe("Back on the network");

      // The daemon begins to answer the request for the text, and the rest never comes.
      const text = "GET /api/documents/file?repo=web&path=docs%2Fother.md";
      elsewhere.set(text, (signal) => {
        const start = (body: ReadableStreamDefaultController) =>
          signal?.addEventListener("abort", () => body.error(new Error("given up")));
        return new Response(new ReadableStream({ start }));
      });
      change("# After a lost load\n");
      await ask();
      elsewhere.clear();
      requests = [];
      await act(async () => time.advance(30_000));
      await settle();
      await ask();
      const load = requests.filter((r) => r !== NUMBER);
      expect([heading(), load]).toEqual(["Back on the network", []]);
      await ask();
      expect(heading()).toBe("After a lost load");
    } finally {
      Reflect.deleteProperty(document, "visibilityState");
    }
  });

  it("asks at once for a page reached by back, and keeps its newest text", async () => {
    await open(OTHER);
    change("# Second\n");
    await ask();
    await click($('nav.path a[href="/docs/web/docs/"]'));
    await move("back");
    expect(heading()).toBe("Second");
    await move("forward");
    change("# Third\n");
    await move("back");
    expect(heading()).toBe("Third");
  });

  it("drops what comes after the reader has left the page", async () => {
    await open(OTHER);
    change("# Late\n");
    let answer = () => {};
    const held = new Promise<void>((done) => {
      answer = done;
    });
    const load = "/api/documents/file?repo=web&path=docs%2Fother.md";
    elsewhere.set(`GET ${load}`, async () => {
      await held;
      return realFetch(url + load);
    });
    await act(async () => time.advance(5000));
    await vi.waitFor(() => expect(requests).toContain(`GET ${load}`));
    await act(async () => link("docs").click());
    answer();
    await settle();
    expect(location.pathname).toBe("/docs/web/docs/");
    expect($(".list")).not.toBeNull();
    expect($(".markdown")).toBeNull();
  });

  it("changes nothing when a load fails, and tries again", async () => {
    await open(OTHER);
    change("# New\n");
    const load = "GET /api/documents/file?repo=web&path=docs%2Fother.md";
    elsewhere.set(load, () => Response.json({ error: "no" }, { status: 500 }));
    await ask();
    expect([heading(), $(".note"), $('[role="alert"]')]).toEqual(["Other", null, null]);
    elsewhere.clear();
    await ask();
    expect(heading()).toBe("Other");
    await ask();
    expect(heading()).toBe("New");
  });

  it("gets the folder of a file when it could not be read at first", async () => {
    const folder = "GET /api/documents/folder?repo=web&path=docs";
    elsewhere.set(folder, () => Response.json({}, { status: 500 }));
    await open(OTHER);
    expect(fileNavs()).toEqual([]);
    change("# New\n");
    await ask();
    expect([heading(), fileNavs()]).toEqual(["New", []]);
    elsewhere.clear();
    await ask();
    expect(fileNavs()).toHaveLength(2);
  });
});

/** Runs flume in the tasks repo: as the agent scout, or as the human. */
const flumeAs = (who: "scout" | "human", ...args: string[]) =>
  execFileSync("node", [bin, ...args], {
    cwd: join(top, "root"),
    env: who === "human" ? env : { ...env, AGENT_NAME: who },
    encoding: "utf8",
  });
/** A new task of scout's; gives its ID and its folder. */
function newTask(slug: string): { id: string; folder: string } {
  flumeAs("scout", "task", "new", "--area", "ui", "--slug", slug, `Task ${slug}`);
  const tasks = join(top, "root/flume/tasks");
  const folder = readdirSync(tasks).find((name) => name.includes(slug)) as string;
  const id = folder.slice(-4);
  flumeAs("scout", "task", "claim", id);
  return { id, folder: join(tasks, folder) };
}
const askHuman = (id: string, question: string, ...about: string[]) =>
  flumeAs(
    ...["scout" as const, "task", "ask", id, "human", "--for", "decision"],
    ...(about.length > 0 ? about : ["--standalone"]),
    question,
  );
const answerFor = (id: string) => flumeAs("scout", "task", "return", id, "--consent", "yes");
/** The number in the header, "" for none. */
const number = () => $("header .waiting .count")?.textContent ?? "";

describe("the number of waiting requests (r-b19b)", () => {
  const OTHER = "/docs/web/docs/other.md";
  const give = (body: unknown) => () => Response.json(body);
  /** Lets the daemon forget its last look at the requests, and then the page ask again. */
  const askAfter = async (ms: number) => {
    await resultIsOld();
    await act(async () => time.advance(ms));
    await settle();
  };

  it("s-c3ac: shows the link on every page, and no number when nothing waits", async () => {
    for (const address of ["/docs/web/docs/other.md", "/docs/web/docs/", "/docs/web/nowhere.md"]) {
      await open(address);
      expect($("header .waiting")?.getAttribute("href")).toBe("/waiting");
      expect([$("header .waiting")?.getAttribute("aria-label"), number()]).toEqual([
        "Waiting on you",
        "",
      ]);
    }
    await choose("Project", "*");
    expect([$("header .waiting")?.textContent, number()]).toEqual(["Waiting", ""]);
  });

  it("s-9312: follows requests and answers on a document, and at once when shown again", async () => {
    const { id, folder } = newTask("counted");
    let visible = true;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      get: () => (visible ? "visible" : "hidden"),
    });
    const show = (yes: boolean) => {
      visible = yes;
      return act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    };
    try {
      await open(OTHER);
      expect(number()).toBe("");
      askHuman(id, "Go?");
      await askAfter(30_000);
      expect(number()).toBe("1");
      expect($("header .waiting")?.getAttribute("aria-label")).toBe("Waiting on you, 1");
      answerFor(id);
      await askAfter(35_000);
      expect(number()).toBe("");
      await show(false);
      askHuman(id, "Again?");
      await resultIsOld();
      await show(true);
      await settle();
      expect(number()).toBe("1");
    } finally {
      Reflect.deleteProperty(document, "visibilityState");
      rmSync(folder, { recursive: true });
    }
  });

  it("s-d5be: is asked for on opening and every 30 seconds, whatever the page shows", async () => {
    await open(OTHER);
    await choose("Project", "*");
    for (const go of [async () => {}, () => open("/docs/web/nowhere.md")]) {
      requests = [];
      await go();
      const asked = () => requests.filter((r) => r.includes("/api/changes"));
      const before = asked().length;
      await act(async () => time.advance(29_999));
      await settle();
      expect(asked()).toHaveLength(before);
      await act(async () => time.advance(1));
      await settle();
      expect(asked().slice(before)).toEqual([NUMBER]);
    }
    await open(OTHER);
    expect(requests.filter((r) => r === NUMBER)).not.toHaveLength(0);
    requests = [];
    for (let i = 0; i < 6; i++) await ask();
    const question = "GET /api/changes?repo=web&file=docs%2Fother.md";
    expect(requests).toEqual([...Array(5).fill(question), `${question}&waiting=1`]);
  });

  it("s-94fd: stays from page to page until another one is there", async () => {
    elsewhere.set(NUMBER, give({ waiting: 3, waiting_version: "x" }));
    await open(OTHER);
    expect(number()).toBe("3");
    const answers: [() => Response | Promise<Response>, string][] = [
      [() => Promise.reject(new TypeError("no network")), "3"],
      [() => Response.json({ error: "another form" }, { status: 409 }), "3"],
      [give({}), "3"],
      [give({ waiting: 2, waiting_version: "y" }), "2"],
      [give({ waiting: 0, waiting_version: "z" }), ""],
    ];
    for (const [answer, expected] of answers) {
      const shown = number();
      let release = () => {};
      const held = new Promise<void>((done) => {
        release = done;
      });
      elsewhere.set(NUMBER, async () => {
        await held;
        return answer();
      });
      const to = location.pathname === OTHER ? "docs" : "other.md";
      await act(async () => link(to).click());
      await vi.waitFor(async () => {
        await act(() => new Promise<void>((done) => setTimeout(done, 5)));
        expect($("main")?.textContent).not.toContain("Loading...");
      });
      expect(number()).toBe(shown);
      release();
      await settle();
      expect(number()).toBe(expected);
    }
    elsewhere.set(NUMBER, give({}));
    await open(OTHER);
    expect([number(), heading()]).toEqual(["", "Other"]);
  });
});

describe("waiting on you (r-5e26)", () => {
  // s-f5fe
  it("loads the requests once when one changed, and then only asks", async () => {
    const { folder, title } = request("once", "Go?", "# Design\n\nOld.\n");
    request("still", "Go?");
    await open("/waiting");
    writeFileSync(join(folder, "design.md"), "# Design\n\nNew.\n");
    await resultIsOld();
    requests = [];
    await ask();
    expect(requests).toEqual([NUMBER, "GET /api/waiting"]);
    expect(part(title)?.textContent).toBe("Design\nNew.");
    requests = [];
    processes.clear();
    for (let i = 0; i < 8; i++) await ask();
    await act(async () => time.advance(4999));
    await settle();
    expect({ requests, calls: processes.calls() }).toEqual({
      requests: Array(8).fill(NUMBER),
      calls: [],
    });
  });

  const requestsShown = () => $$(".request");
  const shown = (title: string) =>
    requestsShown().find((one) => one.getAttribute("aria-label") === title) as HTMLElement;
  const notes = (title: string) =>
    [...shown(title).querySelectorAll(".note")].map((one) => one.textContent);
  const part = (title: string) => shown(title).querySelector(".text-part .markdown");
  const hrefs = (element: Element | null, selector = "a") =>
    [...(element?.querySelectorAll(selector) ?? [])].map((a) => a.getAttribute("href"));
  const made: string[] = [];
  /** A task with a design, which asks the human something about it. */
  function request(slug: string, question: string, design = "", ...headings: string[]) {
    const { id, folder } = newTask(slug);
    made.push(folder);
    if (design === "") askHuman(id, question);
    else {
      writeFileSync(join(folder, "design.md"), design);
      const named = headings.flatMap((heading) => ["--heading", heading]);
      askHuman(id, question, "--document", "design", ...named);
    }
    const address = `/docs/root/flume/tasks/${folder.split("/").at(-1)}/`;
    return { id, folder, address, title: `Task ${slug}` };
  }
  /** Says in a task.yaml when it was asked; requests made in one second have no order of their own. */
  const since = ({ folder }: { folder: string }, hour: number) => {
    const file = join(folder, "task.yaml");
    const yaml = readFileSync(file, "utf8");
    const at = `asked_at: 2026-12-0${hour}T12:00:00Z`;
    writeFileSync(file, yaml.replace(/^asked_at: .*$/m, at));
  };
  afterEach(() => {
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  it("s-8bb7: lists every request, and leads to the task and back", async () => {
    const second = request("second", "Is **this** right?");
    const first = request("first", "Go?");
    since(second, 2);
    since(first, 1);
    const yaml = readFileSync(join(first.folder, "task.yaml"), "utf8");
    writeFileSync(join(first.folder, "task.yaml"), `${yaml}project: web\n`);
    const lent = newTask("lent");
    made.push(lent.folder);
    flumeAs("scout", "task", "ask", lent.id, "helper", "--for", "review", "Look?");

    await open("/docs/web/docs/other.md");
    await click($("header .waiting"));
    expect([location.pathname, picker()]).toEqual(["/waiting", "web"]);
    expect(requestsShown().map((one) => one.getAttribute("aria-label"))).toEqual([
      first.title,
      second.title,
    ]);
    expect(shown(first.title).textContent).toContain("web");
    const text = shown(second.title).textContent?.replace(/\s+/g, " ");
    expect(text).toMatch(/scout asks for decision, since Dec 2(, 2026|, \d+:00 [AP]M)/);
    expect(shown(second.title).querySelector(".question strong")?.textContent).toBe("this");
    await click(link(second.title));
    expect(location.pathname).toBe(second.address);
    await move("back");
    expect([location.pathname, requestsShown().length]).toEqual(["/waiting", 2]);
  });

  it("s-aec6: shows all that stands under the named heading, and nothing else", async () => {
    const design = [
      ...["# Design", "", "Before.", "", "## Risks", "", "See [there] and a note[^n].", ""],
      ...["| a | b |", "|---|---|", "| 1 | 2 |", "", "### Under it", "", "Deep.", ""],
      ...["<script>window.ran = true</script>", "", "## Later", "", "After.", ""],
      ...["[there]: https://example.com/there", "[^n]: The note.", ""],
    ].join("\n");
    const { title, address } = request("part", "Go?", design, "Risks");
    await open("/waiting");
    const text = part(title)?.textContent;
    for (const words of ["Risks", "Under it", "Deep.", "window.ran", "The note."])
      expect(text).toContain(words);
    for (const words of ["Before.", "Later", "After."]) expect(text).not.toContain(words);
    expect(part(title)?.querySelector("table th")).not.toBeNull();
    expect(part(title)?.querySelector("script")).toBeNull();
    expect((window as any).ran).toBeUndefined();
    expect(hrefs(part(title))).toContain("https://example.com/there");
    expect([notes(title), number()]).toEqual([[], "1"]);
    await click(link("Open design in full"));
    expect(location.pathname + location.hash).toBe(`${address}design.md#risks`);
    expect(heading()).toBe("Design");
  });

  it("s-580d: folds a long text, which opens by the button and by the keyboard", async () => {
    const long = request("long", "Go?", "# Design\n\nLong, with [a link](body.md).\n");
    const short = request("short", "Go?", "# Design\n\nShort.\n");
    const height = (of: number) =>
      function (this: Element) {
        return this.classList.contains("text-part") && this.textContent?.includes("Long") ? of : 50;
      };
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockImplementation(height(900));
    vi.spyOn(Element.prototype, "clientHeight", "get").mockImplementation(height(600));
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      return new DOMRect(0, 0, 100, this.classList.contains("text-part") ? 600 : 800);
    });
    const button = (title: string) => shown(title).querySelector("button");
    const folded = (title: string) => shown(title).querySelector(".folded") !== null;
    try {
      await open("/waiting");
      expect([folded(long.title), button(short.title)]).toEqual([true, null]);
      await click(button(long.title));
      expect([folded(long.title), button(long.title)]).toEqual([false, null]);
      await click(link(short.title));
      await move("back");
      expect(folded(long.title)).toBe(false);

      // Asked anew it is another request, and folded.
      since(long, 3);
      await open("/waiting");
      expect(folded(long.title)).toBe(true);
      await act(async () => part(long.title)?.querySelector("a")?.focus());
      expect(folded(long.title)).toBe(false);
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("s-8968: says what became of the text", async () => {
    const design = "# Design\n\n## Risks\n\nOld.\n";
    const changed = request("changed", "Go?", design, "Risks");
    const renamed = request("renamed", "Go?", design, "Risks");
    const deleted = request("deleted", "Go?", design, "Risks");
    writeFileSync(join(changed.folder, "design.md"), design.replace("Old.", "New."));
    writeFileSync(join(renamed.folder, "design.md"), "# Design\n\nWhole.\n\n## Dangers\n");
    rmSync(join(deleted.folder, "design.md"));
    await open("/waiting");
    const after = "This text changed after the agent asked.";
    expect(notes(changed.title)).toEqual([after]);
    expect(part(changed.title)?.textContent).toBe("Risks\nNew.");
    expect(notes(renamed.title)).toEqual([after, 'No longer in the document: "Risks"']);
    expect(part(renamed.title)?.textContent).toBe("Design\nWhole.\nDangers");
    expect(notes(deleted.title)).toEqual(["The document is gone."]);
    expect(part(deleted.title)).toBeNull();
    expect(shown(deleted.title).textContent).not.toContain("in full");
  });

  it("s-3992: shows a question alone, and where an older one is", async () => {
    const alone = request("alone", "Blue or green?");
    const older = request("older", "Never shown");
    const file = join(older.folder, "task.yaml");
    const yaml = readFileSync(file, "utf8");
    writeFileSync(file, yaml.replace(/^asked_(by|at|question): .*\n/gm, ""));
    await open("/waiting");
    expect(shown(alone.title).textContent).toContain("Blue or green?");
    expect(hrefs(shown(alone.title))).toEqual([alone.address]);
    expect(part(alone.title)).toBeNull();
    expect(shown(older.title).textContent).toContain("The question is in the task's comments");
    expect(shown(older.title).textContent).not.toContain("since");
    expect(hrefs(shown(older.title))).toEqual([older.address, `${older.address}comments.md`]);
    expect(requestsShown()[0]).toBe(shown(older.title));
  });

  it("s-ceec: says that nothing waits", async () => {
    await open("/waiting");
    expect($("main")?.textContent).toContain("Nothing is waiting on you.");
    expect([requestsShown(), number(), document.title]).toEqual([[], "", "Waiting on you - flume"]);
  });

  it("s-cb54: leads where the links lead in the document", async () => {
    const text = "# D\n\n[b](body.md) [h](#d) [gone](gone.md) note[^1]\n\n[^1]: N.\n";
    const one = request("links", "See [body](body.md) and [it](#d).", text);
    const two = request("notes", "Look [there](#d).", "# D\n\nnote[^1]\n\n[^1]: M.\n");
    const none = request("nowhere", "See [it](#d) and [body](body.md).");
    await open("/waiting");
    const full = `${one.address}design.md#d`;
    expect(hrefs(part(one.title), "p a").slice(0, 2)).toEqual([`${one.address}body.md`, full]);
    expect(part(one.title)?.querySelector(".missing")?.textContent).toBe("gone");
    expect(hrefs(shown(one.title).querySelector(".question"))).toEqual([
      `${one.address}body.md`,
      full,
    ]);
    expect(hrefs(shown(none.title).querySelector(".question"))).toEqual([`${none.address}body.md`]);
    for (const { title } of [one, two]) {
      const note = part(title)?.querySelector("sup a")?.getAttribute("href") ?? "";
      const at = document.getElementById(note.slice(1));
      expect([at !== null, part(title)?.contains(at)]).toEqual([true, true]);
    }
    const ids = $$("[id]").map((element) => element.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(requests.filter((r) => r.includes("/lookup"))).toHaveLength(1);
  });

  /** Lets the daemon forget its last look, and the page ask once more. */
  const askAnew = async () => {
    await resultIsOld();
    await ask();
  };
  const titles = () => requestsShown().map((one) => one.getAttribute("aria-label"));
  const say = (text: string) => $("main")?.textContent?.includes(text);

  it("s-af4a: takes a request away once it is answered, whoever records it", async () => {
    const one = request("one", "Go?");
    const two = request("two", "Go?");
    since(one, 1);
    since(two, 2);
    await open("/waiting");
    expect([titles(), number()]).toEqual([[one.title, two.title], "2"]);
    answerFor(one.id);
    await askAnew();
    expect([titles(), number()]).toEqual([[two.title], "1"]);
    flumeAs("human", "task", "return", two.id, "Yes.");
    await askAnew();
    expect([titles(), number()]).toEqual([[], ""]);
    expect(say("Nothing is waiting on you.")).toBe(true);
  });

  it("s-da78: shows a new request and a new text, and leaves the others as they are", async () => {
    const one = request("one", "See [b](body.md).", "# Design\n\nOld [b](body.md).\n");
    const two = request("two", "See [b](body.md).");
    since(one, 1);
    since(two, 2);
    vi.spyOn(Element.prototype, "scrollHeight", "get").mockReturnValue(900);
    vi.spyOn(Element.prototype, "clientHeight", "get").mockReturnValue(600);
    try {
      await open("/waiting");
      await click(shown(one.title).querySelector("button"));
      const kept = shown(two.title);
      const drawn = vi.fn();
      const watcher = new MutationObserver(drawn);
      watcher.observe(kept, { subtree: true, childList: true, characterData: true });
      const three = request("three", "Go?");
      writeFileSync(join(one.folder, "design.md"), "# Design\n\nNew.\n");
      requests = [];
      await askAnew();
      expect([titles(), number()]).toEqual([[one.title, two.title, three.title], "3"]);
      expect(part(one.title)?.textContent).toBe("Design\nNew.");
      expect(notes(one.title)).toEqual(["This text changed after the agent asked."]);
      expect(shown(one.title).querySelector(".folded")).toBeNull();
      expect(shown(two.title)).toBe(kept);
      watcher.disconnect();
      expect(drawn).not.toHaveBeenCalled();
      expect(requests.filter((r) => r.includes("/lookup"))).toHaveLength(1);
      expect(requests.find((r) => r.includes("/lookup"))).not.toContain("two");
    } finally {
      vi.restoreAllMocks();
    }
  });

  it("s-f23e: says that it may be out of date while the daemon does not answer", async () => {
    const { title } = request("one", "Go?");
    await open("/waiting");
    elsewhere.set("*", () => Promise.reject(new TypeError("no network")));
    await ask();
    expect([titles(), number(), say("may be out of date")]).toEqual([[title], "1", true]);
    elsewhere.clear();
    await ask();
    expect(say("may be out of date")).toBe(true);
    await ask();
    expect([titles(), say("may be out of date")]).toEqual([[title], false]);
  });

  it("s-9866: brings a request up to date when the selection moves to another", async () => {
    const one = request("one", "First question");
    const two = request("two", "Second question");
    since(one, 1);
    since(two, 2);
    await open("/waiting");
    const selection = document.getSelection() as Selection;
    const select = async (title: string) => {
      await act(async () => {
        selection.selectAllChildren(shown(title).querySelector(".question p") as Element);
        document.dispatchEvent(new Event("selectionchange"));
      });
      await settle();
    };
    await select(one.title);
    answerFor(one.id);
    await askAnew();
    expect([titles(), number()]).toEqual([[one.title, two.title], "1"]);
    requests = [];
    await select(two.title);
    expect([titles(), selection.toString()]).toEqual([[two.title], "Second question"]);
    expect(requests).toEqual([]);
    selection.removeAllRanges();
  });

  it("s-e882: recovers by itself when the requests could not be loaded at first", async () => {
    const LOAD = "GET /api/waiting";
    const noNetwork = () => Promise.reject(new TypeError("no network"));
    const error = () => Response.json({ error: "broken" }, { status: 500 });
    const alert = () => $('[role="alert"]') !== null;
    const { id, title } = request("one", "Go?");
    await resultIsOld();
    for (const failing of [noNetwork, error]) {
      // At the next question that is answered.
      elsewhere.set(LOAD, failing);
      await open("/waiting");
      expect([alert(), titles(), number()]).toEqual([true, [], "1"]);
      elsewhere.clear();
      await ask();
      expect([alert(), titles(), say("may be out of date")]).toEqual([false, [title], false]);

      // At once when the network is back.
      elsewhere.set("*", failing);
      await open("/waiting");
      expect(alert()).toBe(true);
      elsewhere.clear();
      await act(async () => void window.dispatchEvent(new Event("online")));
      await settle();
      expect([alert(), titles()]).toEqual([false, [title]]);
    }

    // At once when it is reached by back.
    close();
    elsewhere.set(LOAD, noNetwork);
    await open("/docs/web/docs/other.md");
    await click($("header .waiting"));
    await click(link("Back to the documents"));
    elsewhere.clear();
    await move("back");
    expect([location.pathname, alert(), titles()]).toEqual(["/waiting", false, [title]]);
    // And it follows from then on.
    answerFor(id);
    await askAnew();
    expect([titles(), number()]).toEqual([[], ""]);

    // Also when nothing waits.
    elsewhere.set(LOAD, noNetwork);
    await open("/waiting");
    expect(alert()).toBe(true);
    elsewhere.clear();
    await ask();
    expect([alert(), say("Nothing is waiting on you.")]).toEqual([false, true]);
  });

  it("s-4b5a: shows the requests to a device that logged in, and the login when that ended", async () => {
    const { title } = request("away", "Go?");
    elsewhere.set("GET /api/login", () => Response.json({ logged_in: true }));
    await open("/waiting");
    expect(shown(title)).toBeDefined();
    expect(texts("header button")).toEqual(["Log out"]);
    elsewhere.set("*", () => Response.json({ error: "log in first" }, { status: 401 }));
    await open("/waiting");
    expect(reload).toHaveBeenCalled();
    expect($('[role="alert"]')).toBeNull();
  });
});

describe("the reader is not disturbed (r-ca4c)", () => {
  const ROW = 20;
  const ROWS =
    "main .path, main .note, main .files, main .markdown > :not(ul), main li, main pre, .parts, main .request > :is(h2, p)";

  /** A layout in which each line of the page is one row high, under the page's scroll position. */
  function layOut() {
    const linesIn = (element: Element) =>
      element.matches("pre") ? (element.textContent?.split("\n").length ?? 1) : 1;
    const box = (row: number, rows = 1) =>
      new DOMRect(0, row * ROW - window.scrollY, 100, rows * ROW);
    const rowOf = (element: Element) => {
      let row = 0;
      for (const one of $$(ROWS)) {
        if (one === element) return row;
        row += linesIn(one);
      }
      return row;
    };
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      // Sticky: it stays at the top of the window.
      if (this.matches(".parts")) return new DOMRect(0, 0, 100, ROW);
      return box(rowOf(this), linesIn(this));
    });
    Range.prototype.getBoundingClientRect = function () {
      const pre = this.startContainer.parentElement?.closest("pre") as Element;
      const before = this.startContainer.textContent?.slice(0, this.startOffset) ?? "";
      return box(rowOf(pre) + before.split("\n").length - 1);
    };
  }
  afterEach(() => {
    vi.restoreAllMocks();
    document.getSelection()?.removeAllRanges();
    window.scrollTo(0, 0);
    putBack("docs/other.md");
    for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
  });

  const numbered = (from: number, to: number) =>
    Array.from({ length: to - from }, (_, i) => `line ${from + i}`);

  it("s-1d16: keeps a paragraph, a line and a file where it is on the screen", async () => {
    const at = inWeb("docs/other.md");
    layOut();
    writeFileSync(at, numbered(0, 200).join("\n\n"));
    await open("/docs/web/docs/other.md");
    for (const scrolled of [0, 1000]) {
      writeFileSync(at, numbered(0, 200).join("\n\n"));
      await ask();
      window.scrollTo(0, scrolled);
      const first = $$(".markdown p").find((p) => p.getBoundingClientRect().top >= 0);
      const [text, top] = [first?.textContent, first?.getBoundingClientRect().top];
      const more = ["new 1", "new 2", "new 3", ...numbered(0, 150), "new 4", ...numbered(150, 200)];
      writeFileSync(at, more.join("\n\n"));
      await ask();
      const now = () =>
        $$(".markdown p")
          .find((p) => p.textContent === text)
          ?.getBoundingClientRect().top;
      expect(now()).toBe(top);
      expect(window.scrollY).toBe(scrolled + 3 * ROW);
      // The line that says that it is gone moves the text too, and so does a new Next.
      rmSync(at);
      await ask();
      expect(gone()).toContain("gone");
      expect(now()).toBe(top);
    }

    const log = "live.txt";
    const folder = inWeb("live");
    try {
      write(join(top, "web"), { [log]: numbered(0, 200).join("\n\n") });
      await open(`/docs/web/${log}`);
      window.scrollTo(0, 1010);
      writeFileSync(inWeb(log), ["new", ...numbered(0, 200)].join("\n\n"));
      await ask();
      expect(window.scrollY).toBe(1010 + 2 * ROW);

      const name = (n: number) => `live/f${n + 100}.md`;
      const files = Object.fromEntries(numbered(0, 100).map((text, n) => [name(n), text]));
      write(join(top, "web"), files);
      await open("/docs/web/live/");
      window.scrollTo(0, 800);
      write(join(top, "web"), { "live/a.md": "a\n", "live/b.md": "b\n", "live/z.md": "z\n" });
      await ask();
      expect(window.scrollY).toBe(800 + 2 * ROW);
    } finally {
      rmSync(inWeb(log), { force: true });
      rmSync(folder, { recursive: true, force: true });
    }
  });

  const made: string[] = [];
  /** A request with a document of so many lines. */
  const request = (slug: string, hour: number, lines = 20) => {
    const { id, folder } = newTask(slug);
    made.push(folder);
    writeFileSync(
      join(folder, "design.md"),
      numbered(0, lines)
        .map((l) => `${slug} ${l}`)
        .join("\n\n"),
    );
    askHuman(id, `Is ${slug} right?`, "--document", "design");
    const file = join(folder, "task.yaml");
    const yaml = readFileSync(file, "utf8");
    const at = `asked_at: 2026-12-0${hour}T12:00:00Z`;
    writeFileSync(file, yaml.replace(/^asked_at: .*$/m, at));
    return { id, folder, title: `Task ${slug}` };
  };
  const askAnew = async () => {
    await resultIsOld();
    await ask();
  };
  const titles = () => $$(".request").map((one) => one.getAttribute("aria-label"));
  const line = (text: string) => $$(".markdown p").find((p) => p.textContent === text);

  it("s-d448: keeps the place and the selected requests while others come and go", async () => {
    layOut();
    const one = request("one", 1);
    const two = request("two", 2);
    const three = request("three", 3);
    await open("/waiting");
    const top = (line("two line 7")?.getBoundingClientRect().top ?? 0) + window.scrollY;
    window.scrollTo(0, top);
    answerFor(one.id);
    await askAnew();
    expect(titles()).toEqual([two.title, three.title]);
    expect(line("two line 7")?.getBoundingClientRect().top).toBe(0);
    expect(window.scrollY).toBeLessThan(top);

    const selection = document.getSelection() as Selection;
    const from = line("two line 9") as Element;
    await act(async () => {
      selection.setBaseAndExtent(from, 0, line("three line 2") as Element, 1);
      document.dispatchEvent(new Event("selectionchange"));
    });
    const selected = selection.toString();
    expect(selected).toContain("three line 1");
    const four = request("four", 4);
    answerFor(two.id);
    writeFileSync(join(three.folder, "design.md"), "Another text.\n");
    await askAnew();
    expect(titles()).toEqual([two.title, three.title, four.title]);
    expect([number(), selection.toString(), line("two line 9")]).toEqual(["2", selected, from]);
    expect(line("Another text.")).toBeUndefined();

    requests = [];
    await act(async () => {
      selection.removeAllRanges();
      document.dispatchEvent(new Event("selectionchange"));
    });
    await settle();
    expect(titles()).toEqual([three.title, four.title]);
    expect(line("Another text.")).toBeDefined();
    expect(requests).toEqual([]);
  });

  it("s-bffd: keeps what is read in place when the request above it goes", async () => {
    layOut();
    const selection = document.getSelection() as Selection;
    const topOf = (text: string) => line(text)?.getBoundingClientRect().top as number;
    /** Scrolls a line to the top of the window, and gives how far two others move when two goes. */
    const moves = async (lines: number, atTop: string, below: number, selected?: string) => {
      const one = request("one", 1);
      const two = request("two", 2, lines);
      const three = request("three", 3);
      await open("/waiting");
      window.scrollTo(0, 0);
      window.scrollTo(0, topOf(atTop) + below * ROW);
      const texts = ["one line 19", "three line 3"];
      const before = texts.map(topOf);
      expect(before[1]).toBeGreaterThan(0);
      expect(before[1]).toBeLessThan(window.innerHeight);
      if (selected) {
        await act(async () => {
          selection.selectAllChildren(line(selected) as Element);
          document.dispatchEvent(new Event("selectionchange"));
        });
      }
      answerFor(two.id);
      await askAnew();
      expect(titles()).toEqual([one.title, three.title]);
      expect(selection.toString()).toBe(selected ?? "");
      const moved = texts.map((text, n) => topOf(text) - (before[n] as number));
      selection.removeAllRanges();
      close();
      for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
      return moved;
    };
    // Its last lines are in view: the last of its text, and the link to the document below that.
    for (const below of [0, 1]) {
      expect((await moves(20, "two line 19", below))[1]).toBe(0);
      expect((await moves(20, "two line 19", below, "three line 3"))[1]).toBe(0);
    }
    // All of a short one is in view, and the end of the first above it.
    expect((await moves(3, "one line 19", 0))[0]).toBe(0);
    expect((await moves(3, "one line 19", 0, "three line 3"))[1]).toBe(0);
  });

  it("s-e2d3: keeps a selection, and shows the new text once it is gone", async () => {
    await open("/docs/web/docs/other.md");
    const title = $(".markdown h1") as HTMLElement;
    const selection = document.getSelection() as Selection;
    const select = async (element?: Element) => {
      await act(async () => {
        if (element) selection.selectAllChildren(element);
        else selection.removeAllRanges();
        document.dispatchEvent(new Event("selectionchange"));
      });
      await settle();
    };
    await select(title);
    requests = [];
    writeFileSync(inWeb("docs/other.md"), "# New\n");
    for (let i = 0; i < 5; i++) await ask();
    expect(requests).toEqual([]);
    expect(selection.toString()).toBe("Other");
    expect($(".markdown h1")).toBe(title);
    await select();
    expect(heading()).toBe("New");
    expect(requests.filter((r) => r.includes("/changes"))).toHaveLength(1);
  });

  it("draws a new text only when the page has stood still", async () => {
    await open("/docs/web/docs/other.md");
    writeFileSync(inWeb("docs/other.md"), "# New\n");
    await act(async () => time.advance(4900));
    window.dispatchEvent(new Event("scroll"));
    await act(async () => time.advance(100));
    await settle();
    expect(heading()).toBe("Other");
    await act(async () => time.advance(100));
    await settle();
    expect(heading()).toBe("New");
  });
});

describe("other files", () => {
  // s-6289
  it("shows YAML and TypeScript as their text, unchanged", async () => {
    await open("/docs/web/config.yaml");
    expect($("pre.text")?.textContent).toBe(YAML);
    await open("/docs/web/src/main.ts");
    expect($$("pre.text").at(-1)?.textContent).toBe(SOURCE);
  });

  // s-c87a
  it("says a large file is cut", async () => {
    await open("/docs/web/big.txt");
    expect($(".note")?.textContent).toContain("2.9 MB");
  });

  // s-657b
  it("leaves an image to the browser", async () => {
    await open("/docs/web/docs/");
    expect(link("shot.png").hasAttribute("data-full")).toBe(true);
  });
});

describe("history", () => {
  // s-2d7b
  it("goes back to the folder and forward to the first file, where each was left", async () => {
    await open("/docs/web/docs/");
    window.scrollTo(0, 40);
    await click(link("page.md"));
    expect(window.scrollY).toBe(0);
    window.scrollTo(0, 500);
    await click($(".markdown a[href$='other.md']"));
    expect(window.scrollY).toBe(0);
    await move("back");
    expect(location.pathname).toBe("/docs/web/docs/page.md");
    expect(window.scrollY).toBe(500);
    await move("back");
    expect(location.pathname).toBe("/docs/web/docs/");
    expect(link("guide.md")).toBeDefined();
    expect(window.scrollY).toBe(40);
    await move("forward");
    expect($(".markdown h1")?.textContent).toBe("Title");
    expect(window.scrollY).toBe(500);
  });
});

describe("a link an agent gives", () => {
  // s-8f99
  it("opens the file flume ui link names, with its project picked", async () => {
    localStorage.setItem("flume.repo", "*");
    const link = execFileSync("node", [bin, "ui", "link", "docs/guide.md"], {
      cwd: join(top, "web"),
      env,
      encoding: "utf8",
    }).trim();
    expect(link).toBe(`${url}/docs/web/docs/guide.md`);
    await open(new URL(link).pathname);
    expect($(".markdown h1")?.textContent).toBe("Guide");
    expect(picker()).toBe("web");
  });
});

describe("finding a document", () => {
  // s-2b1a
  it("opens a result on a tap, or the first on Enter, and lists it under Recent", async () => {
    await open("/docs/web/");
    const entries = history.length;
    await type("gde");
    expect(texts(".results strong")[0]).toBe("guide.md");
    expect(history.length).toBe(entries);
    await click($(".results a"));
    expect(location.pathname).toBe("/docs/web/docs/guide.md");
    expect(texts('select[aria-label="Recent"] option')).toEqual(["Recent", "docs/guide.md (web)"]);
    await enter(await type("othr"));
    expect(location.pathname).toBe("/docs/web/docs/other.md");
    await choose("Recent", "1");
    expect(location.pathname).toBe("/docs/web/docs/guide.md");
  });

  // s-b52b
  it("finds no hidden file, in the project or in all", async () => {
    await open("/docs/web/");
    await type("hidden.md");
    expect($(".results")?.textContent).toContain("No file matches.");
    await click($(".results button"));
    expect($(".results")?.textContent).toContain("No file matches.");
    expect($(".results button")).toBeNull();
  });

  // s-bb7b
  it("offers to search all projects, and opens another project's ticket by its ID", async () => {
    await open("/docs/web/");
    await type("body");
    expect($(".results")?.textContent).toContain("No file matches.");
    await click($(".results button"));
    expect(texts(".results strong")).toEqual(["body.md"]);
    await open("/docs/web/");
    await enter(await type("fl-yatv"));
    expect(location.pathname).toBe("/docs/root/flume/tasks/ui-picker-yatv/body.md");
  });
});

/** The lines of Prev and Next on the page, each as its links' texts and tooltips. */
const fileNavs = () =>
  $$('nav[aria-label="Files of the folder"]').map((nav) =>
    [...nav.querySelectorAll("a")].map((a) => [a.textContent, a.title]),
  );

/** Follows Next to the last file, and gives the names of the files passed, the first one too. */
async function followNext(): Promise<string[]> {
  const name = () => decodeURIComponent(location.pathname.split("/").at(-1) ?? "");
  const passed = [name()];
  for (let next = link("Next >"); next; next = link("Next >")) {
    await click(next);
    passed.push(name());
  }
  return passed;
}

describe("the previous and next file (r-5d08)", () => {
  const files = ["guide.md", "other.md", "page.md", "pointer.md"];

  it("s-259f: go through a folder in its order, past images and hidden files", async () => {
    const hidden = join(top, "web/docs/.hidden.md");
    const between = join(top, "web/docs/home.png");
    writeFileSync(hidden, "# Hidden\n");
    writeFileSync(between, "not really a picture");
    try {
      await open("/docs/web/docs/");
      const [first, ...others] = files;
      const listed = [first, "home.png", ...others, "shot.png"];
      expect(texts(".list > li > a > :first-child")).toEqual(listed);
      await open("/docs/web/docs/guide.md");
      expect(await followNext()).toEqual(files);
      for (const [n, file] of files.entries()) {
        await open(`/docs/web/docs/${file}`);
        const line = [];
        if (n > 0) line.push(["< Prev", files[n - 1]]);
        if (n < files.length - 1) line.push(["Next >", files[n + 1]]);
        expect(fileNavs()).toEqual([line, line]);
      }
      await click(link("< Prev"));
      expect(location.pathname).toBe("/docs/web/docs/page.md");
    } finally {
      rmSync(hidden);
      rmSync(between);
    }
  });

  it("s-c904: are left out where there is no other file", async () => {
    const hidden = join(top, "web/docs/.hidden.md");
    writeFileSync(hidden, "# Hidden\n");
    try {
      for (const file of ["src/main.ts", "docs/.hidden.md"]) {
        await open(`/docs/web/${file}`);
        expect($("main nav.path")).not.toBeNull();
        expect(fileNavs()).toEqual([]);
      }
    } finally {
      rmSync(hidden);
    }
  });

  it("s-e4cb: lead back to the file where it was left", async () => {
    await open("/docs/web/docs/guide.md");
    window.scrollTo(0, 300);
    await click(link("Next >"));
    expect($(".markdown h1")?.textContent).toBe("Other");
    expect(window.scrollY).toBe(0);
    await move("back");
    expect($(".markdown h1")?.textContent).toBe("Guide");
    expect(window.scrollY).toBe(300);
  });
});

describe("the title of a page (r-6a7f)", () => {
  const NAMED = "flume/tasks/named-ijkl";
  const TITLE = "Kinds: a default workflow, overridden per kind";
  /** Tasks without a title that can be read, and what their task.yaml holds. */
  const UNNAMED: [string, string][] = [
    ["flume/tasks/broken-mnop", 'title: "never closed\n'],
    ["flume/tasks/without-qrst", "kind: feature\n"],
    ["flume/tasks/empty-uvwx", 'title: ""\n'],
    ["flume/tasks/number-yzab", "title: 12\n"],
  ];
  const page = (task: string, name = "") => `/docs/root/${task}/${name}`;
  const file = (path: string, repo = "root") =>
    `GET /api/documents/file?${new URLSearchParams({ repo, path })}`;
  const toPart = (name: string) => $$(".parts a").find((a) => a.textContent === name);

  let release = () => {};
  /** Keeps a request waiting until the function it returns gives the answer. */
  function hold(request: string) {
    let answer = (_: Response) => {};
    const held = new Promise<Response>((done) => {
      answer = done;
    });
    elsewhere.set(request, () => held);
    release = () => answer(Response.json({}));
    return (body: unknown) => answer(Response.json(body));
  }
  // A test that fails before it answers would leave the next ones waiting for ever.
  afterEach(() => release());

  /** Opens an address while a request is held, where `open` would wait for its answer. */
  async function openWaiting(address: string, shown: string) {
    close();
    history.pushState(null, "", address);
    const tab = createRoot(document.body.appendChild(document.createElement("div")));
    root = tab;
    await act(async () => tab.render(<App />));
    await until(() => expect($(".markdown h1")?.textContent).toBe(shown));
  }
  const until = (look: () => void) =>
    vi.waitFor(async () => {
      await act(() => new Promise<void>((done) => setTimeout(done, 5)));
      look();
    });

  beforeAll(() => {
    const wrapped = 'title: "Kinds: a default workflow,\n  overridden per kind"\n';
    for (const [task, yaml] of [[NAMED, wrapped] as const, ...UNNAMED]) {
      write(join(top, "root"), {
        [`${task}/task.yaml`]: yaml,
        [`${task}/body.md`]: "# The body\n",
        [`${task}/intent.md`]: "# The intent\n",
        [`${task}/plan.md`]: "# The plan\n",
      });
    }
    write(join(top, "web"), {
      "other-tool/task.yaml": "title: x\n",
      "other-tool/readme.md": "# R\n",
    });
  });
  afterAll(() => {
    for (const [task] of [[NAMED], ...UNNAMED]) {
      rmSync(join(top, "root", task as string), { recursive: true });
    }
    rmSync(join(top, "web/other-tool"), { recursive: true });
  });

  it("s-7976: names other files and folders by their own name first", async () => {
    const titles = [
      ["/docs/web/docs/other.md", "other.md - docs - flume"],
      ["/docs/web/config.yaml", "config.yaml - web - flume"],
      ["/docs/web/docs/", "docs/ - web - flume"],
      ["/docs/web/docs", "docs/ - web - flume"],
      ["/docs/web/", "web - flume"],
    ];
    for (const [address, title] of titles) {
      await open(address as string);
      expect(document.title).toBe(title);
    }
    await choose("Project", "*");
    expect(location.pathname).toBe("/docs");
    expect(document.title).toBe("flume");
    await open("/waiting");
    expect(document.title).toBe("Waiting on you - flume");
  });

  it("has the title its address gives where there is nothing to show", async () => {
    await open("/docs/web/docs/nowhere.md");
    expect($('[role="alert"]')).not.toBeNull();
    expect(document.title).toBe("nowhere.md - docs - flume");
  });

  it("s-13ab: names a task's pages by the part and the task's title", async () => {
    const titles = [
      [page(NAMED, "intent.md"), `intent - ${TITLE} - flume`],
      [page(NAMED, "task.yaml"), `task.yaml - ${TITLE} - flume`],
      [page(NAMED), `${TITLE} - flume`],
      [page(NAMED).slice(0, -1), `${TITLE} - flume`],
    ];
    for (const [address, title] of titles) {
      await open(address as string);
      expect(document.title).toBe(title);
    }
  });

  it("s-0a6a: has the folder's name where the task's title cannot be read", async () => {
    for (const [task] of UNNAMED) {
      await open(page(task, "intent.md"));
      expect($(".markdown h1")?.textContent).toBe("The intent");
      expect(document.title).toBe(`intent - ${task.split("/").at(-1)} - flume`);
    }
    elsewhere.set(file(`${NAMED}/task.yaml`), () => Response.json({}, { status: 500 }));
    await open(page(NAMED, "intent.md"));
    expect($(".markdown h1")?.textContent).toBe("The intent");
    expect(document.title).toBe("intent - named-ijkl - flume");
  });

  it("s-4e2c: gives each part its own title at once, also back and forward", async () => {
    await open(page(NAMED, "intent.md"));
    const answer = hold(file(`${NAMED}/plan.md`));
    await act(async () => toPart("plan")?.click());
    expect($("main")?.textContent).toContain("Loading...");
    expect(document.title).toBe(`plan - ${TITLE} - flume`);
    answer({ repo: "root", path: `${NAMED}/plan.md`, kind: "text", text: "x", size: 1 });
    await settle();
    expect(document.title).toBe(`plan - ${TITLE} - flume`);
    await move("back");
    expect(document.title).toBe(`intent - ${TITLE} - flume`);
    await move("forward");
    expect(document.title).toBe(`plan - ${TITLE} - flume`);
  });

  it("s-08c3: asks for a task's title once on coming to it, and nowhere else", async () => {
    const asked = () => requests.filter((request) => request === file(`${NAMED}/task.yaml`));
    await open(page(NAMED, "body.md"));
    expect(asked()).toHaveLength(1);
    await click(toPart("intent"));
    await click(toPart("plan"));
    await move("back");
    expect($(".markdown h1")?.textContent).toBe("The intent");
    expect(asked()).toHaveLength(1);
    await click($('nav.path a[href="/docs/root/flume/"]'));
    expect(location.pathname).toBe("/docs/root/flume/");
    expect(asked()).toHaveLength(1);
    await move("back");
    expect(document.title).toBe(`intent - ${TITLE} - flume`);
    expect(asked()).toHaveLength(2);
    requests = [];
    for (const path of ["docs/", "docs/other.md", "other-tool/", "other-tool/readme.md"]) {
      await open(`/docs/web/${path}`);
    }
    expect(requests.filter((request) => request.includes("task.yaml"))).toEqual([]);
  });

  it("never gives one task's title to another's page", async () => {
    const [other] = UNNAMED[1] as [string, string];
    await open(page(NAMED, "intent.md"));
    expect(document.title).toBe(`intent - ${TITLE} - flume`);
    const titles: string[] = [];
    Object.defineProperty(document, "title", {
      configurable: true,
      set: (title: string) => void titles.push(title),
    });
    try {
      const out = $("main")?.appendChild(document.createElement("a"));
      out?.setAttribute("href", page(other, "plan.md"));
      await click(out);
      expect(location.pathname).toBe(page(other, "plan.md"));
      const wrong = () => titles.filter((title) => title.startsWith(`plan - ${TITLE}`));
      expect([titles.at(-1), wrong()]).toEqual(["plan - without-qrst - flume", []]);
      await move("back");
      expect(titles.at(-1)).toBe(`intent - ${TITLE} - flume`);
      // Straight to a page that was kept, with no "Loading..." between.
      await move("forward");
      expect([titles.at(-1), wrong()]).toEqual(["plan - without-qrst - flume", []]);
    } finally {
      Reflect.deleteProperty(document, "title");
    }
  });

  it("shows the part while the task's title is on its way", async () => {
    const answer = hold(file(`${NAMED}/task.yaml`));
    await openWaiting(page(NAMED, "intent.md"), "The intent");
    expect(requests).toContain(file(`${NAMED}/task.yaml`));
    expect(document.title).toBe("intent - named-ijkl - flume");
    answer({ text: "title: Late\n" });
    await settle();
    expect(document.title).toBe("intent - Late - flume");
  });

  it("drops a task's title that comes after the reader has left", async () => {
    const answer = hold(file(`${NAMED}/task.yaml`));
    await openWaiting(page(NAMED, "intent.md"), "The intent");
    await act(async () => $('nav.path a[href="/docs/root/flume/"]')?.click());
    await until(() => expect($(".list")).not.toBeNull());
    expect(document.title).toBe("flume/ - root - flume");
    answer({ text: "title: Late\n" });
    await settle();
    expect(document.title).toBe("flume/ - root - flume");
  });
});

describe("a task's parts (r-4435)", () => {
  const TASKS = ["flume/tasks/open-abcd", "flume/archive/tasks/done-efgh"];
  const PARTS = ["body", "design", "notes on tests", "plan", "comments"];
  const folder = (task: string) => `/docs/root/${task}/`;
  const part = (task: string, name: string) => folder(task) + encodeURIComponent(`${name}.md`);
  const header = () => texts('nav[aria-label="Parts of the task"] a');
  const marked = () => texts('nav[aria-label="Parts of the task"] a[aria-current="page"]');
  const OPEN = TASKS[0] as string;

  beforeAll(() => {
    for (const task of TASKS) {
      const files = PARTS.map((name) => [`${task}/${name}.md`, `# The ${name}\n`]);
      write(join(top, "root"), {
        ...Object.fromEntries(files),
        [`${task}/task.yaml`]: "title: x\n",
        [`${task}/history.jsonl`]: "{}\n",
      });
    }
    write(join(top, "web"), { "other-tool/task.yaml": "a: 1\n", "other-tool/readme.md": "# R\n" });
  });
  afterAll(() => {
    for (const task of TASKS) rmSync(join(top, "root", task), { recursive: true });
    rmSync(join(top, "web/other-tool"), { recursive: true });
  });

  it("s-f6da: links to each part in order, on each part and on the task's folder", async () => {
    for (const task of TASKS) {
      await open(part(task, "body"));
      for (const name of PARTS) {
        await click($$(".parts a").find((a) => a.textContent === name));
        expect(location.pathname).toBe(part(task, name));
        expect($(".markdown h1")?.textContent).toBe(`The ${name}`);
        expect(header()).toEqual(PARTS);
        expect(marked()).toEqual([name]);
      }
      await open(folder(task));
      expect(header()).toEqual(PARTS);
      expect(marked()).toEqual([]);
    }
  });

  it("has Prev and Next beside the header, in the order of the folder's page", async () => {
    await open(folder(OPEN));
    const listed = texts(".list > li > a > :first-child");
    expect(listed).toEqual(expect.arrayContaining(["task.yaml", "history.jsonl"]));
    await click(link(listed[0] as string));
    const passed = await followNext();
    expect(passed).toEqual(listed);
    expect(header()).toEqual(PARTS);
  });

  it("s-023c: shows the header on a task's other files, and marks none", async () => {
    for (const name of ["task.yaml", "history.jsonl"]) {
      await open(folder(OPEN) + name);
      expect($("pre.text")).not.toBeNull();
      expect(header()).toEqual(PARTS);
      expect(marked()).toEqual([]);
    }
  });

  it("s-e194: shows no header in a folder that is not a task's", async () => {
    for (const address of ["docs/", "docs/other.md", "other-tool/", "other-tool/readme.md"]) {
      await open(`/docs/web/${address}`);
      expect($("main nav.path")).not.toBeNull();
      expect($(".parts")).toBeNull();
    }
  });

  it("s-8116: shows the whole of a link that the keyboard reaches, and leaves the line for a click", async () => {
    await open(part(OPEN, "design"));
    const nav = $(".parts") as HTMLElement;
    const links = $$(".parts a");
    // jsdom has no layout: a line 250 px wide, on links of 100 px side by side.
    Object.defineProperty(nav, "clientWidth", { value: 250 });
    links.forEach((a, n) => {
      Object.defineProperty(a, "offsetLeft", { value: n * 100 });
      Object.defineProperty(a, "offsetWidth", { value: 100 });
    });
    /** Where the line stands after the nth link has the focus, from `start`. */
    const focus = async (n: number, start: number, by: "keyboard" | "mouse") => {
      // Nothing has the focus first: jsdom matches :focus-visible only when Tab came from elsewhere.
      (document.activeElement as HTMLElement | null)?.blur();
      const event =
        by === "keyboard"
          ? new KeyboardEvent("keydown", { key: "Tab", bubbles: true })
          : new MouseEvent("mousedown", { bubbles: true });
      nav.scrollLeft = start;
      await act(async () => {
        (by === "keyboard" ? document.body : links[n])?.dispatchEvent(event);
        links[n]?.focus();
      });
      expect(document.activeElement).toBe(links[n]);
      return nav.scrollLeft;
    };
    const wholly = (n: number, at: number) => at <= n * 100 && at + 250 >= (n + 1) * 100;

    // A link of its own for each: jsdom keeps its first answer on :focus-visible for an element.
    expect(wholly(2, await focus(2, 20, "keyboard"))).toBe(true); // cut off on the right
    expect(wholly(1, await focus(1, 120, "keyboard"))).toBe(true); // cut off on the left
    expect(await focus(4, 270, "keyboard")).toBe(270); // in view
    expect(await focus(3, 320, "mouse")).toBe(320); // cut off, and left so
  });

  it("shows the file without the header when its folder cannot be read", async () => {
    const query = new URLSearchParams({ repo: "root", path: OPEN });
    elsewhere.set(`GET /api/documents/folder?${query}`, () => Response.json({}, { status: 500 }));
    await open(part(OPEN, "plan"));
    expect($(".markdown h1")?.textContent).toBe("The plan");
    expect($(".parts")).toBeNull();
    expect($('[role="alert"]')).toBeNull();
  });

  it("keeps the header while the next part loads, and drops it on the way elsewhere", async () => {
    await open(part(OPEN, "body"));
    /** Follows the link and looks at the page before the file's answer has come. */
    const follow = async (link: Element | null | undefined, path: string, look: () => void) => {
      let answer = (_: Response) => {};
      const held = new Promise<Response>((done) => {
        answer = done;
      });
      const query = new URLSearchParams({ repo: "root", path });
      elsewhere.set(`GET /api/documents/file?${query}`, () => held);
      await act(async () => (link as HTMLElement).click());
      expect($("main")?.textContent).toContain("Loading...");
      look();
      answer(Response.json({ error: "no" }, { status: 500 }));
      await settle();
    };
    await follow($$(".parts a").at(-1), `${OPEN}/comments.md`, () => {
      expect(header()).toEqual(PARTS);
      expect(marked()).toEqual(["comments"]);
    });
    await open(part(OPEN, "body"));
    const out = $("main")?.appendChild(document.createElement("a"));
    const other = "flume/tasks/ui-picker-yatv/body.md";
    out?.setAttribute("href", `/docs/root/${other}`);
    await follow(out, other, () => expect($(".parts")).toBeNull());
  });
});
