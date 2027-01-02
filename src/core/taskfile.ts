import { Document, isMap, isScalar, isSeq, type Pair, parseDocument, Scalar, YAMLSeq } from "yaml";

export const KINDS = ["feature", "bug", "chore", "docs", "research", "epic"] as const;
export type Kind = (typeof KINDS)[number];

/** A parsed task.yaml: the YAML document keeps field order. */
export interface TaskFile {
  doc: Document;
}

export type ParseResult = { ok: true; file: TaskFile } | { ok: false; error: string };

/**
 * Failsafe: every scalar stays a string. Compat core: a text that YAML 1.2 would read as a number,
 * true, false or null is written in quotes.
 */
const OPTIONS = { schema: "failsafe", compat: "core" } as const;

/** Parse task.yaml. */
export function parseTaskYaml(text: string): ParseResult {
  const doc = parseDocument(text, OPTIONS);
  if (doc.errors.length > 0) {
    return { ok: false, error: `task.yaml not parsable: ${doc.errors[0]?.message}` };
  }
  if (!isMap(doc.contents)) return { ok: false, error: "task.yaml is not a set of fields" };
  return { ok: true, file: { doc } };
}

/** The fields that hold task IDs: one ID, or a list of them. */
const ID_FIELDS = { id: "one", parent: "one", blocked_by: "list", related: "list" } as const;

/** The IDs in a task.yaml, by field. A value of another shape (flume check reports it) has none. */
function idNodes({ doc }: TaskFile): [field: string, ids: Scalar[]][] {
  return Object.entries(ID_FIELDS).map(([field, shape]) => {
    const value = doc.get(field, true);
    const nodes = shape === "one" ? [value] : isSeq(value) ? value.items : [];
    return [field, nodes.filter((n) => isScalar(n))];
  });
}

/** The fields that hold an ID not in double quotes; an empty value is none. */
export function unquotedIdFields(file: TaskFile): string[] {
  return idNodes(file)
    .filter(([, ids]) => ids.some((n) => n.value !== "" && n.type !== Scalar.QUOTE_DOUBLE))
    .map(([field]) => field);
}

/** The text of a task.yaml, with every task ID in double quotes. */
export function serializeTaskYaml(file: TaskFile): string {
  for (const [, ids] of idNodes(file)) for (const n of ids) n.type = Scalar.QUOTE_DOUBLE;
  return file.doc.toString();
}

/** Plain-JS view of the fields (strings, lists of strings). */
export function fields(file: TaskFile): Record<string, unknown> {
  return (file.doc.toJS() ?? {}) as Record<string, unknown>;
}

/** A new area or slug goes after kind: at the end, edits on two git branches would conflict. */
const AFTER: Record<string, string[]> = { area: ["kind"], slug: ["area", "kind"] };

/** The text of a task.yaml without the fields `names`, every other line as it stands. */
export function withoutFields(text: string, names: readonly string[]): string {
  const { contents } = parseDocument(text, { schema: "failsafe" });
  if (!isMap(contents)) return text;
  let out = "";
  let end = 0;
  for (const { key, value } of contents.items as Pair<Scalar, Scalar | YAMLSeq | null>[]) {
    const from = key.range?.[0];
    const to = value?.range?.[2] ?? key.range?.[2];
    if (from === undefined || to === undefined || !names.includes(String(key))) continue;
    out += text.slice(end, from);
    end = to;
  }
  return out + text.slice(end);
}

export function setField(file: TaskFile, key: string, value: string | string[]): void {
  const { doc } = file;
  if (AFTER[key] && !Array.isArray(value) && !doc.has(key) && isMap(doc.contents)) {
    const items = doc.contents.items as Pair[];
    const at = AFTER[key]
      .map((k) => items.findIndex((i) => String(i.key) === k))
      .find((i) => i >= 0);
    items.splice(
      at === undefined ? items.length : at + 1,
      0,
      doc.createPair(key, new Scalar(value)),
    );
    return;
  }
  if (Array.isArray(value)) {
    const seq = new YAMLSeq();
    for (const v of value) seq.items.push(new Scalar(v));
    file.doc.set(key, seq);
  } else {
    file.doc.set(key, new Scalar(value));
  }
}

export function deleteField(file: TaskFile, key: string): void {
  file.doc.delete(key);
}

export function newTaskFile(): TaskFile {
  return { doc: new Document({}, OPTIONS) };
}
