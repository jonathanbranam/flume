// @vitest-environment jsdom
// The human answers a request on the page (ze2a): r-eb9a and r-fa15 of design/specs/documents.md.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resultIsOld } from "../waiting-fixture.ts";
import {
  $,
  $$,
  answerFor,
  ask,
  askedOn,
  click,
  elsewhere,
  env,
  flumeAs,
  link,
  newTask,
  number,
  open,
  reload,
  requests,
  settle,
  startPages,
  time,
  top,
} from "./pages.tsx";

startPages([["docs/other.md", 13, "# Other\n"]]);

const made: string[] = [];
beforeEach(() => {
  const agents = join(env.HOME as string, ".flume/agents");
  mkdirSync(agents, { recursive: true });
  const at = "2026-12-01T00:00:00.000Z";
  const entry = `name: scout\nproject: ""\nrole: ""\npane: ""\nfolder: ${top}\ncreated: ${at}\nlast_launch: ${at}\n`;
  writeFileSync(join(agents, "scout.yaml"), entry);
});
afterEach(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true });
  rmSync(join(top, ".flume/notifications"), { recursive: true, force: true });
  document.getSelection()?.removeAllRanges();
  Reflect.deleteProperty(navigator, "clipboard");
  vi.restoreAllMocks();
});

const DESIGN = "# Design\n\nOld.\n";
/** A task of scout's that waits on the human, about a design or, for input, about nothing. */
function request(slug: string, day: number, what: "decision" | "input" = "decision") {
  const { id, folder } = newTask(slug);
  made.push(folder);
  const on = what === "decision" ? ["--document", "design"] : ["--standalone"];
  if (what === "decision") writeFileSync(join(folder, "design.md"), DESIGN);
  flumeAs("scout", "task", "ask", id, "human", "--for", what, ...on, "Go?");
  askedOn(folder, day);
  const files = () =>
    ["comments.md", "history.jsonl"].map((f) => readFileSync(join(folder, f), "utf8")).join("");
  const comments = () => readFileSync(join(folder, "comments.md"), "utf8");
  const edit = (text: string) => writeFileSync(join(folder, "design.md"), text);
  return { id, folder, title: `Task ${slug}`, files, comments, edit };
}
type Made = ReturnType<typeof request>;
const shown = (title: string) =>
  $$(".request").find((one) => one.getAttribute("aria-label") === title) as HTMLElement;
const titles = () => $$(".request").map((one) => one.getAttribute("aria-label"));
const box = (title: string) => shown(title).querySelector("textarea") as HTMLTextAreaElement;
const buttons = (title: string) => [
  ...shown(title).querySelectorAll<HTMLButtonElement>(".buttons button"),
];
/** The labels of the buttons that are on. */
const on = (title: string) =>
  buttons(title)
    .filter((one) => !one.disabled)
    .map((one) => one.textContent);
const why = (title: string) => shown(title).querySelector(".answer > .muted")?.textContent;
const notes = (title: string) =>
  [...shown(title).querySelectorAll(".answer .note")].map((one) => one.textContent);
/** What stands in place of a request, in one line. */
const done = (title: string) =>
  shown(title).querySelector(".done")?.textContent?.replace(/\s+/g, " ") ?? "";
const typed = (title: string) => shown(title).querySelector(".typed pre")?.textContent;
/** What the note says over the typed text. */
const over = (title: string) => shown(title).querySelector(".typed p")?.textContent;
const MAY_HOLD = "What you typed here, which that answer may already hold:";
const press = (title: string, label: string) =>
  click([...shown(title).querySelectorAll("button")].find((one) => one.textContent === label));
async function write(title: string, text: string) {
  await act(async () => {
    const field = box(title);
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")?.set?.call(field, text);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
const askAnew = async () => {
  await resultIsOld();
  await ask();
};
const address = (id: string) => `POST /api/waiting/${id}/answer`;
const json = (status: number, body: unknown) => () => Response.json(body, { status });
const noNetwork = () => Promise.reject(new TypeError("no network"));
const drafts = () => Object.keys(sessionStorage).filter((key) => key.startsWith("flume.draft."));
const GO_ON = "Go on with the new text";
const CHANGED = "This text changed while you had it open.";

describe("the human answers on the page (r-eb9a)", () => {
  it("s-27ea: approves, and keeps one line in its place", async () => {
    const [one, two] = [request("one", 1), request("two", 2)];
    await open("/waiting");
    expect(number()).toBe("2");
    await press(one.title, "Approve");
    const line = "Approved. scout is not running. It gets the answer when it is started.";
    expect([titles(), done(one.title), number()]).toEqual([[one.title, two.title], line, "1"]);
    expect(box(one.title)).toBeNull();
    expect(one.comments()).toContain("Approved. Returned to scout, by the human in the web UI.");
    await askAnew();
    expect([titles(), done(one.title)]).toEqual([[one.title, two.title], line]);
    await open("/waiting");
    expect(titles()).toEqual([two.title]);
  });

  it("s-67e9: each button is on only when it fits the box", async () => {
    const [one, two] = [request("one", 1), request("two", 2)];
    await open("/waiting");
    const others = ["Approve with these comments", "Submit comments"];
    expect(buttons(one.title).map((b) => b.textContent)).toEqual(["Approve", ...others]);
    expect([on(one.title), why(one.title)]).toEqual([["Approve"], "Write comments to send them."]);
    await write(one.title, "  \n ");
    expect([on(one.title), drafts()]).toEqual([["Approve"], []]);
    await write(one.title, "Mind the **gap**.\n\n- this\n");
    expect([on(one.title), why(one.title)]).toEqual([
      others,
      "Approve sends no comments: empty the box for that, or approve with them.",
    ]);
    await write(two.title, "Not yet.");
    await press(one.title, others[0] as string);
    await press(two.title, others[1] as string);
    expect(one.comments()).toContain("Approved with comments. Returned to scout");
    expect(one.comments()).toContain("\n\nMind the **gap**.\n\n- this");
    expect(two.comments()).toMatch(/Not approved, comments only\. [\s\S]*\n\nNot yet\./);
    expect(done(one.title)).toMatch(/^Approved with comments\. /);
    expect(done(two.title)).toMatch(/^Not approved, comments only\. /);
    expect([typed(one.title), drafts(), number()]).toEqual([undefined, [], ""]);
    expect($("main")?.textContent).toContain("Nothing is waiting on you.");
  });

  it("s-a730: sends an answer where no approval is asked", async () => {
    const one = request("one", 1, "input");
    await open("/waiting");
    expect(shown(one.title).querySelector("label")?.textContent).toBe("Answer");
    expect(buttons(one.title).map((b) => b.textContent)).toEqual(["Send answer"]);
    expect([on(one.title), why(one.title)]).toEqual([[], "Write your answer first."]);
    await write(one.title, "Blue.");
    await press(one.title, "Send answer");
    expect(done(one.title)).toMatch(/^Answer sent\. scout is not running/);
    expect(one.comments()).toContain("\n\nBlue.");
  });

  it("s-2a7e: takes no answer to a text that the human has not seen", async () => {
    const one = request("one", 1);
    await open("/waiting");
    await write(one.title, "Words");
    const selection = document.getSelection() as Selection;
    await act(async () => {
      selection.selectAllChildren(shown(one.title).querySelector(".text-part p") as Element);
      document.dispatchEvent(new Event("selectionchange"));
    });
    one.edit("# Design\n\nNew.\n");
    const before = one.files();
    await press(one.title, "Submit comments");
    const text = () => shown(one.title).querySelector(".text-part p")?.textContent;
    expect([text(), box(one.title).value, on(one.title)]).toEqual(["New.", "Words", []]);
    expect(notes(one.title)[0]).toContain(`${CHANGED} Your answer was not sent.`);
    expect(one.files()).toBe(before);

    await press(one.title, GO_ON);
    expect([notes(one.title), on(one.title).length]).toEqual([[], 2]);
    one.edit("# Design\n\nNewer.\n");
    await askAnew();
    expect([text(), box(one.title).value, on(one.title)]).toEqual(["Newer.", "Words", []]);
    expect(notes(one.title)[0]).toContain(CHANGED);
    expect(notes(one.title)[0]).not.toContain("Your answer was not sent");
    await press(one.title, GO_ON);
    await press(one.title, "Submit comments");
    expect(one.comments()).toContain("\n\nWords");
  });

  it("s-5174: says who answered already, and keeps what was typed", async () => {
    const all = [1, 2, 3, 4].map((day) => request(`r${day}`, day));
    const [one, two, three, four] = all as [Made, Made, Made, Made];
    await open("/waiting");
    await write(one.title, "First words");
    await write(two.title, "Second words");
    answerFor(one.id);
    flumeAs("scout", "task", "assign", two.id, "scout", "--force");
    answerFor(three.id);
    const before = three.files();
    await press(three.title, "Approve");
    answerFor(four.id);
    await askAnew();
    await settle();
    expect(titles()).toEqual([one.title, two.title, three.title]);
    for (const { title } of [one, three])
      expect(done(title)).toMatch(/^Answered already, recorded by scout, .+: approved\. See the/);
    expect(done(two.title)).toMatch(/^This request was taken back/);
    expect(link("See the task's comments").getAttribute("href")).toMatch(/r1-\w{4}\/comments\.md$/);
    expect([typed(one.title), typed(two.title), typed(three.title)]).toEqual([
      "First words",
      "Second words",
      undefined,
    ]);
    await press(one.title, "Discard");
    expect([typed(one.title), drafts().length]).toEqual([undefined, 1]);
    expect(done(one.title)).toMatch(/^Answered already/);
    expect(three.files()).toBe(before);
  });

  it("s-5a3b: keeps what was typed when an answer was not recorded", async () => {
    const one = request("one", 1);
    await open("/waiting");
    await write(one.title, "Words");
    const send = () => press(one.title, "Submit comments");
    elsewhere.set(address(one.id), json(500, { error: "nothing was changed: no space" }));
    await send();
    expect(notes(one.title)).toEqual(["Your answer was not taken: nothing was changed: no space"]);
    expect([box(one.title).value, on(one.title).length]).toEqual(["Words", 2]);

    /** The first answer gets no reply, whether it arrives or not; what comes after it does. */
    const lose = (id: string, arrives: boolean, reply: () => Response | Promise<Response>) => {
      elsewhere.set(address(id), async (_, real) => {
        elsewhere.clear();
        if (arrives) await real();
        return reply();
      });
    };
    /** What a proxy says while the daemon restarts. */
    const badGateway = () => new Response("<h1>502 Bad Gateway</h1>", { status: 502 });
    for (const reply of [noNetwork, badGateway]) {
      lose(one.id, false, reply);
      await send();
      expect(notes(one.title)).toEqual([
        "The daemon did not answer, and has not recorded your answer. Send it again.",
      ]);
    }
    expect([box(one.title).value, on(one.title).length]).toEqual(["Words", 2]);
    elsewhere.set("*", noNetwork);
    await send();
    expect(notes(one.title)).toEqual(["The daemon did not answer. What you typed is still here."]);
    elsewhere.clear();

    // Nor one that hangs.
    elsewhere.set(address(one.id), (signal) => {
      elsewhere.clear();
      return new Promise((_, failed) => {
        signal?.addEventListener("abort", () => failed(new Error("aborted")));
      });
    });
    const label = () => buttons(one.title).find((b) => b.textContent === "Submit comments");
    await act(async () => label()?.click());
    expect([on(one.title), why(one.title)]).toEqual([[], "Sending..."]);
    await act(async () => time.advance(30_000));
    await settle();
    expect(notes(one.title)[0]).toMatch(/^The daemon did not answer, and has not recorded/);

    const two = request("two", 2);
    await open("/waiting");
    await write(two.title, "Words");
    for (const [{ id, title, comments }, reply] of [
      [one, noNetwork],
      [two, badGateway],
    ] as const) {
      lose(id, true, reply);
      await press(title, "Submit comments");
      expect(done(title)).toMatch(
        /^Answered already, by you, in the web UI, .+: not approved, comments only\./,
      );
      expect([over(title), typed(title)]).toEqual([MAY_HOLD, "Words"]);
      expect(comments().match(/Words/g)).toHaveLength(1);
    }
  });

  it("s-7f3b: says who hears of it", async () => {
    const READ = "give it this line: flume agent notifications read";
    const states: [string, string, string?][] = [
      ["can be woken", "Flume notifies scout."],
      ["not running", "scout is not running. It gets the answer when it is started."],
      [
        "no way",
        `scout runs, but flume cannot wake it. It gets the answer with its next flume command. To tell it now, ${READ}`,
        "flume agent notifications read",
      ],
      [
        "not notified",
        "Flume could not notify scout. Tell it yourself: flume task show ID comments",
        "flume task show ID comments",
      ],
      [
        "no agent",
        "There is no agent scout any more, so nobody is told. Give the task to another agent.",
      ],
      ["nobody", "The task belongs to no agent, so nobody is told."],
    ];
    const one = request("one", 1);
    const writeText = vi.fn(async () => {});
    for (const [state, words, copied] of states)
      for (const canCopy of copied ? [true, false] : [true]) {
        if (canCopy)
          Object.defineProperty(navigator, "clipboard", {
            configurable: true,
            value: { writeText },
          });
        else Reflect.deleteProperty(navigator, "clipboard");
        elsewhere.set(address(one.id), json(200, { told: { agent: "scout", state } }));
        await open("/waiting");
        await press(one.title, "Approve");
        const copy = [...shown(one.title).querySelectorAll("button")];
        expect(copy.map((b) => b.textContent)).toEqual(copied && canCopy ? ["Copy"] : []);
        const line = done(one.title).replace(/Copy$/, "");
        expect(line).toBe(`Approved. ${words.replace("ID", one.id)}`);
        if (copy[0]) {
          await click(copy[0]);
          expect(writeText).toHaveBeenLastCalledWith(copied?.replace("ID", one.id));
          expect(copy[0].textContent).toBe("Copied");
        }
      }
  });

  it("s-5614: approves nothing that cannot be shown", async () => {
    const one = request("one", 1);
    rmSync(join(one.folder, "design.md"));
    await open("/waiting");
    expect(on(one.title)).toEqual([]);
    expect(why(one.title)).toMatch(
      /^The document cannot be shown, so it cannot be approved here\./,
    );
    await write(one.title, "Where is it?");
    expect(on(one.title)).toEqual(["Submit comments"]);
    await press(one.title, "Submit comments");
    expect(one.comments()).toContain("Where is it?");
  });

  it("s-87d0: has no box where whoever asks cannot answer", async () => {
    const one = request("one", 1);
    elsewhere.set("GET /api/waiting", async (_, real) =>
      Response.json({ ...(await (await real()).json()), can_answer: false }),
    );
    await open("/waiting");
    expect([box(one.title), shown(one.title).querySelector(".buttons")]).toEqual([null, null]);
    expect(shown(one.title).textContent).toContain(
      "Answering from this device needs a login: flume help web",
    );
  });

  it("s-ed71: keeps what was typed in the tab", async () => {
    const [one, two] = [request("one", 1), request("two", 2)];
    await open("/waiting");
    await write(one.title, "First");
    await write(two.title, "Second");
    await open("/waiting");
    expect([box(one.title).value, box(two.title).value]).toEqual(["First", "Second"]);
    elsewhere.set("*", json(401, { error: "log in first" }));
    await press(one.title, "Submit comments");
    expect(reload).toHaveBeenCalled();
    elsewhere.clear();
    answerFor(one.id);
    await open("/waiting");
    await settle();
    expect(titles()).toEqual([one.title, two.title]);
    expect(done(one.title)).toMatch(/^Answered already, recorded by scout/);
    expect([typed(one.title), box(two.title).value]).toEqual(["First", "Second"]);
    expect(over(one.title)).toBe("What you typed was not recorded:");
    await press(one.title, "Discard");
    expect(drafts()).toHaveLength(1);

    // The human's own press is recorded, and the page is loaded again before the reply comes.
    const three = request("three", 3);
    await open("/waiting");
    await write(three.title, "Mine");
    const draft = { ...sessionStorage };
    await press(three.title, "Submit comments");
    for (const [key, value] of Object.entries(draft)) sessionStorage.setItem(key, value);
    await open("/waiting");
    await settle();
    expect(done(three.title)).toMatch(/^Answered already, by you, in the web UI/);
    expect([over(three.title), typed(three.title)]).toEqual([MAY_HOLD, "Mine"]);
    await press(three.title, "Discard");
    expect(drafts()).toHaveLength(1);
    elsewhere.set("GET /api/login", json(200, { logged_in: true }));
    elsewhere.set("POST /api/logout", json(200, {}));
    await open("/waiting");
    expect([titles(), box(two.title).value]).toEqual([[two.title], "Second"]);
    await click($$("header button").find((b) => b.textContent === "Log out"));
    expect(drafts()).toEqual([]);

    // A browser that keeps nothing.
    vi.stubGlobal("sessionStorage", {
      getItem: () => {
        throw new Error("no storage");
      },
    });
    await open("/waiting");
    await write(two.title, "Third");
    await press(two.title, "Submit comments");
    expect(two.comments()).toContain("Third");
  });

  it("s-8796: has nothing to answer on any other page", async () => {
    const one = request("one", 1);
    const folder = `/docs/root/flume/tasks/${one.folder.split("/").at(-1)}/`;
    for (const at of [`${folder}design.md`, folder, "/docs/web/docs/", "/docs"]) {
      await open(at);
      expect([at, $("main textarea"), $(".answer")]).toEqual([at, null, null]);
      expect($("main")?.textContent).not.toMatch(/Approve|Submit comments|Send answer/);
    }
  });

  it("s-16d0: disturbs nobody who types", async () => {
    const all = [request("one", 1), request("two", 2), request("three", 3)] as const;
    const [one, two, three] = all;
    // Everything of a request is one row, and so are its box and its buttons.
    const rows = "main .request > :is(h2, p), main .request .markdown p, main [data-unit]";
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (
      this: Element,
    ) {
      const row = $$(rows).indexOf(this as HTMLElement);
      if (this.matches(".request")) {
        const lines = $$(rows)
          .filter((one) => this.contains(one))
          .map((one) => one.getBoundingClientRect());
        return new DOMRect(0, 0, 100, (lines.at(-1)?.top ?? 0) + 140);
      }
      return new DOMRect(0, row * 20 - window.scrollY, 100, 20);
    });
    await open("/waiting");
    await write(two.title, "some words");
    const field = box(two.title);
    await act(async () => {
      field.focus();
      field.setSelectionRange(2, 6);
      // As browsers give it: around the field.
      const range = document.createRange();
      range.selectNode(field);
      document.getSelection()?.addRange(range);
      vi.spyOn(Selection.prototype, "toString").mockReturnValue("me w");
      document.dispatchEvent(new Event("selectionchange"));
    });
    const top = () => box(two.title).parentElement?.getBoundingClientRect().top;
    window.scrollTo(0, 60);
    const before = top();
    answerFor(one.id);
    three.edit("# Design\n\nNew.\n");
    await askAnew();
    expect(titles()).toEqual([two.title, three.title]);
    expect(shown(three.title).querySelector(".text-part p")?.textContent).toBe("New.");
    expect([box(two.title), document.activeElement]).toEqual([field, field]);
    expect([field.selectionStart, field.selectionEnd, top()]).toEqual([2, 6, before]);
    expect(document.getSelection()?.rangeCount).toBe(1);

    // The line of an answer stands where the buttons were, and reaches to where the request ended.
    const at = shown(two.title).querySelector(".buttons")?.getBoundingClientRect().top;
    await press(two.title, "Submit comments");
    const line = shown(two.title).querySelector<HTMLElement>(".done");
    expect([line?.getBoundingClientRect().top, line?.style.minHeight]).toEqual([at, "140px"]);
  });
});

describe("agents that do not know yet (r-fa15)", () => {
  it("s-4aa2: lists them with the words of each state", async () => {
    const section = () => $('[aria-label="Agents that do not know yet"]');
    await open("/waiting");
    expect(section()).toBeNull();
    const one = request("one", 1);
    await open("/waiting");
    await press(one.title, "Approve");
    const words = () => section()?.textContent?.replace(/\s+/g, " ") ?? "";
    expect(words()).toMatch(
      /^Agents that do not know yetTask oneYour answer "approved" waits since .+scout is not running\. It gets the answer when it is started\.$/,
    );
    expect(section()?.querySelector("a")?.getAttribute("href")).toMatch(
      /^\/docs\/root\/.*one-\w{4}\/$/,
    );
    flumeAs("scout", "agent", "notifications", "read");
    await askAnew();
    expect(section()).toBeNull();

    const untold = ["no way", "can be woken"].map((state, n) => ({
      ...{ id: `aaa${n}`, title: `T${n}`, folder: "/docs/root/", agent: `a${n}`, answer: "" },
      ...{ at: "2026-12-01T12:00:00Z", state },
    }));
    elsewhere.set(
      "GET /api/waiting",
      json(200, { version: "x", can_answer: true, requests: [], untold }),
    );
    await open("/waiting");
    const items = [...(section()?.querySelectorAll("li") ?? [])].map((li) => li.textContent);
    const READ = "To tell it now, give it this line: flume agent notifications read";
    expect(items[0]).toMatch(/^T0Your answer waits since /);
    expect(items[0]).toContain(
      `a0 runs, but flume cannot wake it. It gets the answer with its next flume command. ${READ}`,
    );
    expect(items[1]).toContain(
      `Flume tried to wake a1, and it has not read the answer yet. ${READ}`,
    );
    expect(requests).toContain("GET /api/waiting");
  });
});
