// What a change to a task wrote can be undone (m2fg): src/core/change.ts by itself, in a folder of
// its own, without git or a daemon.
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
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
import { dirname, join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  appendFile,
  asWritten,
  keep,
  makeFolder,
  moveFolder,
  NotPutBack,
  removeFile,
  whole,
  writeFile,
} from "../src/core/change.ts";

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "flume-change-"));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const at = (path: string) => join(dir, path);
/** Write as somebody else than flume does. */
const put = (path: string, text: string) => {
  mkdirSync(dirname(at(path)), { recursive: true });
  writeFileSync(at(path), text);
};
/** Every folder (with a slash) and every file with its text. */
const all = () =>
  Object.fromEntries(
    readdirSync(dir, { recursive: true, encoding: "utf8" })
      .sort()
      .map((p) =>
        statSync(at(p)).isDirectory() ? [`${p}/`, ""] : [p, readFileSync(at(p), "latin1")],
      ),
  );
const no = new Error("no");
/** Run a change that fails at its end; the paths that it says were left, relative to the folder. */
const failing = (change: () => void): string[] => {
  let thrown: unknown;
  try {
    whole(() => {
      change();
      throw no;
    });
  } catch (e) {
    thrown = e;
  }
  if (thrown === no) return [];
  expect(thrown).toBeInstanceOf(NotPutBack);
  expect((thrown as Error).cause).toBe(no);
  return (thrown as NotPutBack).files.map((f) => f.slice(dir.length + 1)).sort();
};

describe("a change that fails is undone", () => {
  it("files changed twice, appended to, made and removed", () => {
    put("t/a", "a\n");
    put("t/log", "one\n");
    put("t/gone", "b\xff\n");
    const before = all();
    const left = failing(() => {
      writeFile(at("t/a"), "b\n");
      writeFile(at("t/a"), "é\n", "latin1");
      expect(readFileSync(at("t/a")).toString("hex")).toBe("e90a");
      appendFile(at("t/log"), "two\n");
      appendFile(at("t/log"), "three\n");
      appendFile(at("t/new-log"), "x\n");
      writeFile(at("t/new"), "n\n");
      writeFile(at("t/made"), "n\n");
      removeFile(at("t/made"));
      removeFile(at("t/gone"));
      expect(asWritten()).toBe(true);
      expect(Object.keys(all())).toEqual(["t/", "t/a", "t/log", "t/new", "t/new-log"]);
    });
    expect([left, all()]).toEqual([[], before]);
  });

  it("several levels of folders", () => {
    put("p/keep", "");
    const before = all();
    const make = () => {
      makeFolder(at("p/q/r/s"));
      makeFolder(at("p/q/r/s"));
      writeFile(at("p/q/r/s/f"), "f\n");
    };
    expect([failing(make), all()]).toEqual([[], before]);
    // As createTask does when it refuses a link: what is gone already counts as undone.
    const gone = () => {
      make();
      rmSync(at("p/q/r/s"), { recursive: true });
    };
    expect([failing(gone), all()]).toEqual([[], before]);
  });

  /** What closing a task does. */
  const close = () => {
    writeFile(at("tasks/t/yaml"), "first\n");
    makeFolder(at("archive/tasks"));
    writeFile(at("tasks/t/yaml"), "closed\n");
    moveFolder(at("tasks/t"), at("archive/tasks/t"));
    appendFile(at("archive/tasks/t/log"), "close\n");
  };
  const task = () => {
    put("tasks/t/yaml", "open\n");
    put("tasks/t/log", "create\n");
    put("tasks/t/design", "design\n");
    put("tasks/t/theirs", "x\n");
  };

  it("a folder moved and written in, with what somebody saved there meanwhile", () => {
    task();
    const before = all();
    const left = failing(() => {
      close();
      expect(asWritten()).toBe(true);
      put("archive/tasks/t/design", "an edit\n");
      put("archive/tasks/t/more", "new\n");
      expect(asWritten()).toBe(true);
    });
    expect(left).toEqual([]);
    expect(all()).toEqual({ ...before, "tasks/t/design": "an edit\n", "tasks/t/more": "new\n" });
  });

  it("a file that somebody changed after flume stays and is named", () => {
    task();
    const before = all();
    const left = failing(() => {
      close();
      appendFileSync(at("archive/tasks/t/log"), "by hand\n");
      expect(asWritten()).toBe(false);
    });
    expect(left).toEqual(["tasks/t/log"]);
    expect(all()).toEqual({ ...before, "tasks/t/log": "create\nclose\nby hand\n" });
    // One that flume wrote twice is left alone, also where the first note would fit again.
    const twice = failing(() => {
      writeFile(at("tasks/t/yaml"), "1\n");
      writeFile(at("tasks/t/yaml"), "2\n");
      put("tasks/t/yaml", "theirs\n");
    });
    expect([twice, all()["tasks/t/yaml"]]).toEqual([["tasks/t/yaml"], "theirs\n"]);
    // One that is as before already is no failure.
    const back = failing(() => {
      writeFile(at("tasks/t/theirs"), "1\n");
      put("tasks/t/theirs", "x\n");
    });
    expect(back).toEqual([]);
  });

  it("a folder flume made, with somebody's file in it, stays and is named", () => {
    const left = failing(() => {
      makeFolder(at("a/b/c"));
      writeFile(at("a/b/c/f"), "f\n");
      put("a/b/theirs", "x\n");
    });
    expect([left, all()]).toEqual([["a/b"], { "a/": "", "a/b/": "", "a/b/theirs": "x\n" }]);
  });

  it("a file that cannot be written back is named, and the rest undone", () => {
    put("t/one", "1\n");
    put("t/two", "2\n");
    const left = failing(() => {
      writeFile(at("t/one"), "changed\n");
      writeFile(at("t/two"), "changed\n");
      // A folder of that name cannot be written, whoever runs the test.
      rmSync(at("t/two"));
      mkdirSync(at("t/two"));
    });
    expect([left, all()]).toEqual([["t/two"], { "t/": "", "t/one": "1\n", "t/two/": "" }]);
  });

  it("a write that fails, and one that breaks off halfway", () => {
    put("t/one", "1\n");
    const before = all();
    expect(() =>
      whole(() => {
        writeFile(at("t/one"), "2\n");
        writeFile(at("none/f"), "x\n");
      }),
    ).toThrow(/ENOENT/);
    expect(all()).toEqual(before);
    // In a process that may write no file over 1 KiB (sh counts in 512 bytes), as on a full disk.
    const module = new URL("../src/core/change.ts", import.meta.url).pathname;
    const script = `
      import { readFileSync, statSync } from "node:fs";
      const { whole, writeFile, appendFile } = await import(${JSON.stringify(module)});
      const file = ${JSON.stringify(at("t/one"))};
      for (const write of [writeFile, appendFile]) {
        let half;
        try {
          whole(() => {
            try { write(file, "x".repeat(5000)); } finally { half = statSync(file).size; }
          });
        } catch (e) {
          console.log(e.code, half > 2 && half < 5000, readFileSync(file, "utf8") === "1\\n");
        }
      }`;
    const run = [
      "-c",
      'ulimit -f 2; exec "$0" --input-type=module -e "$1"',
      process.execPath,
      script,
    ];
    expect(execFileSync("sh", run, { encoding: "utf8" })).toBe("EFBIG true true\n".repeat(2));
    expect(all()).toEqual(before);
  });

  it("the old place of a moved folder is taken: nothing is undone, and all is named", () => {
    task();
    const taken = () => {
      close();
      put("tasks/t/yaml", "another\n");
    };
    const left = failing(taken);
    expect(left).toEqual([
      "archive/tasks/t",
      "archive/tasks/t/log",
      "archive/tasks/t/yaml",
      "tasks/t",
    ]);
    expect(all()).toEqual({
      "archive/": "",
      "archive/tasks/": "",
      "archive/tasks/t/": "",
      "archive/tasks/t/yaml": "closed\n",
      "archive/tasks/t/log": "create\nclose\n",
      "archive/tasks/t/design": "design\n",
      "archive/tasks/t/theirs": "x\n",
      "tasks/": "",
      "tasks/t/": "",
      "tasks/t/yaml": "another\n",
    });
  });

  it("of two moved folders none goes back when one cannot", () => {
    for (const t of ["a", "b"]) put(`${t}/f`, `${t}\n`);
    const move = (theirs: string) => () => {
      for (const t of ["a", "b"]) moveFolder(at(t), at(`${t}2`));
      writeFile(at("a2/f"), "new\n");
      if (theirs) put(theirs, "x\n");
    };
    expect(failing(move("a/g"))).toEqual(["a", "a2", "a2/f", "b", "b2"]);
    expect(all()).toMatchObject({ "a2/f": "new\n", "b2/f": "b\n", "a/g": "x\n" });
    expect(existsSync(at("b"))).toBe(false);
  });

  it("an empty folder at the old place is not in the way", () => {
    task();
    const before = all();
    const left = failing(() => {
      close();
      mkdirSync(at("tasks/t"));
    });
    expect([left, all()]).toEqual([[], before]);
  });
});

describe("a change runs in one go", () => {
  it("one that gives a promise, or runs inside another, is refused", () => {
    put("f", "1\n");
    const later = () => whole(() => Promise.resolve(writeFile(at("f"), "2\n")));
    expect(later).toThrow("one go");
    expect(all()).toEqual({ f: "1\n" });
    expect(() => whole(() => whole(() => {}))).toThrow("inside another");
    expect(whole(() => 5)).toBe(5);
  });

  it("what is kept is not undone, and what succeeded is forgotten", () => {
    const left = failing(() => {
      writeFile(at("kept"), "1\n");
      keep();
    });
    expect([left, all()]).toEqual([[], { kept: "1\n" }]);
    whole(() => writeFile(at("kept"), "2\n"));
    expect([failing(() => {}), all()]).toEqual([[], { kept: "2\n" }]);
  });

  it("with no open change the functions only write", () => {
    makeFolder(at("a/b"));
    writeFile(at("a/b/f"), "1\n");
    appendFile(at("a/b/f"), "2\n");
    writeFile(at("a/b/g"), "g\n");
    removeFile(at("a/b/g"));
    moveFolder(at("a/b"), at("a/c"));
    keep();
    expect(asWritten()).toBe(true);
    expect(failing(() => {})).toEqual([]);
    expect(all()).toEqual({ "a/": "", "a/c/": "", "a/c/f": "1\n2\n" });
  });
});
