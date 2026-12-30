// A workflow is a folder (fl-cq5g): every layer's workflows/NAME.md becomes
// workflows/NAME/workflow.md, and its workflow.md, which overlays standard,
// workflows/standard/workflow.md.
import { isUtf8 } from "node:buffer";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import type { Changes, Migration } from "./types.ts";

const NAME = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

const names = (folder: string): string[] =>
  existsSync(folder) && statSync(folder).isDirectory() ? readdirSync(folder).sort() : [];

/** The layer folders of the flume root `root`: workspace, each project, and each of their packs. */
function layers(root: string): string[] {
  const projects = names(join(root, "projects")).filter((p) => NAME.test(p));
  return ["workspace", ...projects.map((p) => `projects/${p}`)].flatMap((layer) => [
    layer,
    ...names(join(root, layer, "packs"))
      .filter((n) => statSync(join(root, layer, "packs", n)).isDirectory())
      .map((n) => `${layer}/packs/${n}`),
  ]);
}

function compute(repo: string, dir: string): Changes {
  const root = join(repo, dir);
  const writes: { path: string; text: string }[] = [];
  const deletes: string[] = [];
  const problems: string[] = [];
  for (const layer of layers(root)) {
    const at = (file: string) => posix.join(dir, layer, file);
    const files = names(join(root, layer, "workflows"))
      .filter((f) => f.endsWith(".md") && NAME.test(f))
      .map((f) => ({ name: f.slice(0, -3), file: `workflows/${f}` }))
      .filter(({ file }) => statSync(join(root, layer, file)).isFile());
    if (existsSync(join(root, layer, "workflow.md"))) {
      if (files.some((f) => f.name === "standard"))
        problems.push(
          `${at("workflow.md")} and ${at("workflows/standard.md")} both change the standard workflow: make them one file`,
        );
      files.push({ name: "standard", file: "workflow.md" });
    }
    for (const { name, file } of files) {
      const to = `workflows/${name}/workflow.md`;
      if (existsSync(join(root, layer, to))) {
        problems.push(`${at(file)} and ${at(to)} both exist: make them one file, ${at(to)}`);
        continue;
      }
      const bytes = readFileSync(join(root, layer, file));
      if (!isUtf8(bytes)) {
        problems.push(`${at(file)} is not UTF-8`);
        continue;
      }
      writes.push({ path: at(to), text: bytes.toString("utf8") });
      deletes.push(at(file));
    }
  }
  if (problems.length > 0) throw new Error(problems.join("\n"));
  return { writes, deletes };
}

export const workflowFolders: Migration = {
  name: "workflow-folders",
  from: "0.29.0",
  to: "0.36.0",
  compute,
};
