// @vitest-environment jsdom
// The pages, driven in a simulated browser against a real daemon in a temporary workspace.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { mkdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../ui/src/App.tsx";
import { browser } from "../../ui/src/api.ts";
import { type Processes, standIns } from "../count-work.ts";
import { register, repo, sandbox, write } from "../layout-fixture.ts";
import { serveAddress } from "../serve-ready.ts";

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
const elsewhere = new Map<string, () => Response | Promise<Response>>();
/** Each request the page made, as "METHOD address". */
let requests: string[] = [];
const reload = vi.fn();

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
  reload.mockReset();
  browser.reload = reload;
  vi.stubGlobal("fetch", async (address: string, init?: RequestInit) => {
    waiting++;
    try {
      const asked = `${init?.method ?? "GET"} ${address}`;
      requests.push(asked);
      const other = elsewhere.get(asked) ?? elsewhere.get("*");
      if (other) return await other();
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

  /** What the page asks and the daemon starts from `change` on, until well after it. */
  async function effectsOf(change: () => void) {
    await open("/docs/web/docs/page.md");
    requests = [];
    processes.clear();
    change();
    await act(() => new Promise<void>((done) => setTimeout(done, 1000)));
    await settle();
    return { requests, calls: processes.calls() };
  }
  const nothing = { requests: [], calls: [] };

  it("s-403b: does nothing when many files come and go", async () => {
    const many = join(top, "web/burst");
    const done = await effectsOf(() => {
      mkdirSync(many);
      for (let i = 0; i < 1000; i++) writeFileSync(join(many, `${i}.md`), "x\n");
      rmSync(many, { recursive: true });
    });
    expect(done).toEqual(nothing);
  });

  it("s-f5fe: does nothing by itself when one file changes", async () => {
    const file = join(top, "web/docs/other.md");
    const day = new Date(Date.UTC(2026, 11, 13, 12));
    const done = await effectsOf(() => writeFileSync(file, "# Other\n"));
    utimesSync(file, day, day);
    expect(done).toEqual(nothing);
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
