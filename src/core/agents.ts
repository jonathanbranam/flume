import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { parseDocument, stringify } from "yaml";

/** One agent entry, ~/.flume/agents/<name>.yaml: a flat mapping of strings. */
export interface Entry {
  name: string;
  project: string;
  role: string;
  pane: string;
  created: string;
  last_launch: string;
  last_seen?: string;
  /** Context use reported by `flume statusline` (fl-22rj): tokens, when, and the Claude session. */
  context_tokens?: string;
  context_updated?: string;
  context_session?: string;
}

/** The entry with its context as JSON-friendly fields: context_tokens a number, or null when none reported. */
export function withContext(e: Entry): Omit<Entry, "context_tokens" | "context_updated"> & {
  context_tokens: number | null;
  context_updated: string | null;
} {
  const n = e.context_tokens === undefined ? Number.NaN : Number(e.context_tokens);
  const { context_session: _s, ...rest } = e;
  return {
    ...rest,
    context_tokens: Number.isFinite(n) ? n : null,
    context_updated: e.context_updated ?? null,
  };
}

/** "123k" for a token count, "-" when there is none. */
export const tokensText = (n: number | null): string =>
  n === null ? "-" : `${Math.round(n / 1000)}k`;

export const flumeHome = () => join(process.env.HOME ?? homedir(), ".flume");
export const agentsDir = () => join(flumeHome(), "agents");
export const entryFile = (name: string) => join(agentsDir(), `${name}.yaml`);

/** The entry for `name`, or undefined when missing or unreadable. Failsafe schema: scalars stay strings. */
export function readEntry(name: string): Entry | undefined {
  try {
    const e = parseDocument(readFileSync(entryFile(name), "utf8"), { schema: "failsafe" }).toJS();
    return e && typeof e === "object" && !Array.isArray(e) ? (e as Entry) : undefined;
  } catch {
    return undefined;
  }
}

export function writeEntry(entry: Entry): void {
  mkdirSync(agentsDir(), { recursive: true });
  writeFileSync(entryFile(entry.name), stringify(entry));
}

/** Set last_seen to now on an existing entry, keeping its other fields; never creates one. */
export function touchSeen(name: string): void {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) return;
  const e = readEntry(name);
  if (e) writeEntry({ ...e, last_seen: new Date().toISOString() });
}
