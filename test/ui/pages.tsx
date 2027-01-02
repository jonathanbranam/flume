// The pages in a simulated browser (jsdom) against a real daemon in a temporary workspace, for the tests
// that drive them.
import { type ChildProcess, execFileSync, spawn } from "node:child_process";
import { readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterAll, afterEach, beforeAll, beforeEach, vi } from "vitest";
import { App } from "../../ui/src/App.tsx";
import { browser } from "../../ui/src/api.ts";
import { type Processes, standIns } from "../count-work.ts";
import { register, repo, sandbox, write } from "../layout-fixture.ts";
import { serveAddress } from "../serve-ready.ts";
import { stopClock, type TestClock } from "./clock.ts";

/** The checkout: in the simulated browser import.meta.url may be an address of the web, not of a file. */
export const REPO = join(import.meta.dirname, "../..");
export const bin = join(REPO, "bin/flume.js");
const START = `import("${join(REPO, "src/migrations/format.ts")}").then((m) => process.stdout.write(m.startText()))`;
export const { top, env } = sandbox("flume-ui-");
const realFetch = globalThis.fetch;
let daemon: ChildProcess;
/** What the daemon starts. */
export let processes: Processes;
export let url: string;
/** Requests the page is still waiting for. */
let waiting = 0;
/** What the daemon would answer a device elsewhere, by "METHOD address"; `real` asks the daemon itself. */
export const elsewhere = new Map<
  string,
  (
    signal: AbortSignal | null | undefined,
    real: () => Promise<Response>,
  ) => Response | Promise<Response>
>();
/** Each request the page made, as "METHOD address". */
export const requests: string[] = [];
export const reload = vi.fn();
/** The pages' clock: an open page asks whether something changed only when a test moves it. */
export let time: TestClock;

let root: Root | undefined;

export function close() {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = "";
}

/** Starts the daemon for the tests of a file, whose project `web` holds `files`: each with its day and text. */
export function startPages(files: [string, number, string][]) {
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
    for (const [path, day, text] of files) {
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

  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    localStorage.clear();
    sessionStorage.clear();
    elsewhere.clear();
    requests.length = 0;
    time = stopClock();
    reload.mockReset();
    browser.reload = reload;
    vi.stubGlobal("fetch", async (address: string, { signal, ...init }: RequestInit = {}) => {
      waiting++;
      try {
        const asked = `${init.method ?? "GET"} ${address}`;
        requests.push(asked);
        const other = elsewhere.get(asked) ?? elsewhere.get("*");
        const real = async () => {
          // As a browser does, which names the page that sends something.
          const headers = new Headers(init.headers);
          if (init.method === "POST") headers.set("origin", url);
          const response = await realFetch(url + address, { ...init, headers });
          return new Response(await response.text(), { status: response.status });
        };
        return other ? await other(signal, real) : await real();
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
}

/** Lets requests answer and the page settle. */
export async function settle() {
  // Each turn is an act of its own: React applies what arrived when an act ends.
  for (let quiet = 0; quiet < 3; quiet = waiting === 0 ? quiet + 1 : 0) {
    await act(() => new Promise<void>((done) => setTimeout(done, 5)));
  }
}

/** Starts to open an address as a fresh browser tab does, and waits for nothing. */
export async function begin(address: string) {
  close();
  history.pushState(null, "", address);
  const element = document.body.appendChild(document.createElement("div"));
  const tab = createRoot(element);
  root = tab;
  await act(async () => tab.render(<App />));
}

/** Opens an address as a fresh browser tab does. */
export async function open(address: string) {
  await begin(address);
  await settle();
}

/** The question for the number of waiting requests alone. */
export const NUMBER = "GET /api/changes?waiting=1";

/** Lets a page that is open ask once whether something changed, and show it. */
export async function ask() {
  await act(async () => time.advance(5000));
  await settle();
}

export const $ = <T extends Element = HTMLElement>(selector: string) =>
  document.querySelector<T>(selector);
export const $$ = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
export const texts = (selector: string) => $$(selector).map((element) => element.textContent);
export const link = (text: string) =>
  $$("a").find((a) => a.textContent?.includes(text)) as HTMLElement;
export const picker = () => $<HTMLSelectElement>('select[aria-label="Project"]')?.value;

export async function click(element: Element | undefined | null) {
  await act(async () => (element as HTMLElement).click());
  await settle();
}

export async function move(direction: "back" | "forward") {
  history[direction]();
  await settle();
}

export async function type(value: string) {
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

export async function choose(label: string, value: string) {
  const select = $<HTMLSelectElement>(`select[aria-label="${label}"]`) as HTMLSelectElement;
  await act(async () => {
    select.value = value;
    select.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
}

export const enter = async (field: Element) => {
  await act(async () => {
    field.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  await settle();
};

/** Runs flume in the tasks repo: as the agent scout, or as the human. */
export const flumeAs = (who: "scout" | "human", ...args: string[]) =>
  execFileSync("node", [bin, ...args], {
    cwd: join(top, "root"),
    env: who === "human" ? env : { ...env, AGENT_NAME: who },
    encoding: "utf8",
  });
/** A new task of scout's; gives its ID and its folder. */
export function newTask(slug: string): { id: string; folder: string } {
  flumeAs("scout", "task", "new", "--area", "ui", "--slug", slug, `Task ${slug}`);
  const tasks = join(top, "root/flume/tasks");
  const folder = readdirSync(tasks).find((name) => name.includes(slug)) as string;
  const id = folder.slice(-4);
  flumeAs("scout", "task", "claim", id);
  return { id, folder: join(tasks, folder) };
}
export const askHuman = (id: string, question: string, ...about: string[]) =>
  flumeAs(
    ...["scout" as const, "task", "ask", id, "human", "--for", "decision"],
    ...(about.length > 0 ? about : ["--standalone"]),
    question,
  );
export const answerFor = (id: string) =>
  flumeAs("scout", "task", "return", id, "--answer", "approved", "--consent", "yes");
/** The number in the header, "" for none. */
export const number = () => $("header .waiting .count")?.textContent ?? "";

/** Says in a task.yaml when it was asked; requests made in one second have no order of their own. */
export function askedOn(folder: string, day: number) {
  const file = join(folder, "task.yaml");
  const at = `asked_at: 2026-12-0${day}T12:00:00Z`;
  writeFileSync(file, readFileSync(file, "utf8").replace(/^asked_at: .*$/m, at));
}
