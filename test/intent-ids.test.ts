import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const intent = fileURLToPath(new URL("../docs/intent", import.meta.url));

it("no two intent items have the same ID", () => {
  const files = new Map<string, string[]>();
  for (const f of readdirSync(intent).filter((f) => f.endsWith(".md")))
    for (const [, id = ""] of readFileSync(join(intent, f), "utf8").matchAll(/^## (i-\w+)/gm))
      files.set(id, [...(files.get(id) ?? []), f]);
  expect(files.size).toBeGreaterThan(0);
  const duplicates = [...files].filter(([, where]) => where.length > 1);
  expect(duplicates.map(([id, where]) => `${id}: ${where.join(", ")}`)).toEqual([]);
});
