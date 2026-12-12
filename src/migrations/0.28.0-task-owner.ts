// Every task that somebody has gets an owner field (fl-jde4, fl-n7wu). Until 0.27.0 a task with an
// assignee, no owner and no asked_for was read as owned by its assignee. A lent task (asked_for)
// with no owner has none, and stays that way.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { type Document, isMap, isScalar, parseDocument, Scalar } from "yaml";
import type { Changes, Migration } from "./types.ts";

const names = (folder: string): string[] => (existsSync(folder) ? readdirSync(folder).sort() : []);

const text = (doc: Document, key: string): string => {
  const v = doc.get(key);
  return typeof v === "string" ? v : "";
};

function compute(repo: string, dir: string): Changes {
  // The layout before 0.26.0 kept tasks in tasks/open and tasks/resolved.
  const old = ["open", "resolved"].flatMap((state) => {
    const folder = posix.join(dir, "tasks", state);
    return names(join(repo, folder))
      .filter((n) => !n.startsWith("."))
      .map((n) => `${folder}/${n}`);
  });
  if (old.length > 0)
    throw new Error(
      `tasks in a layout older than 0.26.0. Move each from tasks/open to tasks, or from tasks/resolved to archive/tasks, and commit:\n  ${old.join("\n  ")}`,
    );

  const writes: { path: string; text: string }[] = [];
  const bad: string[] = [];
  for (const folder of [posix.join(dir, "tasks"), posix.join(dir, "archive", "tasks")]) {
    for (const name of names(join(repo, folder))) {
      const path = `${folder}/${name}/task.yaml`;
      const file = join(repo, path);
      if (!existsSync(file) || !statSync(file).isFile()) continue;
      const doc = parseDocument(readFileSync(file, "utf8"), { schema: "failsafe" });
      if (doc.errors.length > 0 || !isMap(doc.contents)) {
        bad.push(`${path}: ${doc.errors[0]?.message.split("\n")[0] ?? "not a set of fields"}`);
        continue;
      }
      const assignee = text(doc, "assignee");
      if (assignee === "" || text(doc, "owner") !== "" || text(doc, "asked_for") !== "") continue;
      const owner = new Scalar(assignee);
      const node = doc.get("assignee", true);
      if (isScalar(node)) owner.type = node.type; // quoted when the assignee is
      doc.set("owner", owner);
      writes.push({ path, text: doc.toString() });
    }
  }
  if (bad.length > 0)
    throw new Error(`these files cannot be read. Correct and commit them:\n  ${bad.join("\n  ")}`);
  return { writes };
}

export const taskOwner: Migration = { name: "task-owner", from: "0.26.0", to: "0.28.0", compute };
