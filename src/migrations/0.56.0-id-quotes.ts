// Task IDs in task.yaml are always in double quotes (49jt), and so is any other text there that YAML
// 1.2 reads as a number, true, false or null without quotes, such as the title 3.10. The values are
// replaced where they stand, so every other byte of a file stays as it is.
import { isUtf8 } from "node:buffer";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import { isMap, isScalar, isSeq, parseDocument, type Scalar, visit } from "yaml";
import type { Changes, Migration } from "./types.ts";

const names = (folder: string): string[] =>
  existsSync(folder) && statSync(folder).isDirectory() ? readdirSync(folder).sort() : [];

/** The text of a task.yaml with the quotes it lacks; an Error when it cannot be read. */
function quoted(text: string): string | Error {
  const doc = parseDocument(text); // the library's defaults: what another reader of YAML 1.2 sees
  const { contents } = doc;
  if (doc.errors.length > 0 || !isMap(contents))
    return new Error(doc.errors[0]?.message.split("\n")[0] ?? "not a set of fields");

  const found = new Set<Scalar>();
  const id = (node: unknown) => {
    if (isScalar(node) && (node.type === "PLAIN" || node.type === "QUOTE_SINGLE")) found.add(node);
  };
  for (const key of ["id", "parent"]) id(contents.get(key, true));
  for (const key of ["blocked_by", "related"]) {
    const list = contents.get(key, true);
    if (isSeq(list)) list.items.forEach(id);
  }
  visit(doc, {
    Scalar(_, node) {
      if (node.type === "PLAIN" && typeof node.value !== "string") found.add(node);
    },
  });

  let out = text;
  const start = (n: Scalar) => n.range?.[0] ?? 0;
  for (const node of [...found].sort((a, b) => start(b) - start(a))) {
    // An empty value (`project:`) is no text: quotes directly after the colon would break the file.
    if (!node.range || !node.source) continue;
    const [from, to] = node.range;
    out = out.slice(0, from) + JSON.stringify(node.source) + out.slice(to);
  }
  return out;
}

function compute(repo: string, dir: string): Changes {
  const layers = ["", ...names(join(repo, dir, "projects")).map((p) => `projects/${p}`)];
  const writes: { path: string; text: string }[] = [];
  const bad: string[] = [];
  for (const layer of layers) {
    for (const state of ["tasks", "archive/tasks"]) {
      const folder = posix.join(dir, layer, state);
      for (const name of names(join(repo, folder))) {
        const path = `${folder}/${name}/task.yaml`;
        const file = join(repo, path);
        if (!existsSync(file) || !statSync(file).isFile()) continue;
        const bytes = readFileSync(file);
        const before = bytes.toString("utf8");
        const text = isUtf8(bytes) ? quoted(before) : new Error("not UTF-8");
        if (text instanceof Error) bad.push(`${path}: ${text.message}`);
        else if (text !== before) writes.push({ path, text });
      }
    }
  }
  if (bad.length > 0)
    throw new Error(`these files cannot be read. Correct and commit them:\n  ${bad.join("\n  ")}`);
  return { writes };
}

export const idQuotes: Migration = { name: "id-quotes", from: "0.36.0", to: "0.56.0", compute };
