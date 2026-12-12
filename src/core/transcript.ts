// Claude Code's session transcript (fl-2b5x): the context in use, read from the end of the file.
// The transcript is Claude Code's own file, not a documented interface: anything unexpected means
// "unknown" (undefined), never an error.
import { closeSync, openSync, readdirSync, readSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

type J = Record<string, unknown>;
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): J => (v && typeof v === "object" ? (v as J) : {});

/** Tokens in the context from a usage object: input plus cache reads and writes. */
export const usageTokens = (u: J): number =>
  num(u.input_tokens) + num(u.cache_creation_input_tokens) + num(u.cache_read_input_tokens);

const CHUNK = 256 * 1024;
const MAX_TAIL = 4 * 1024 * 1024;

/** The tokens of the last assistant message with usage (subagent messages left out) in the text's lines. */
function lastUsage(text: string): number | undefined {
  const lines = text.split("\n");
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i] as string;
    if (!line.includes('"usage"')) continue;
    try {
      const rec = obj(JSON.parse(line));
      if (rec.isSidechain === true) continue;
      const n = usageTokens(obj(obj(rec.message).usage));
      if (n > 0) return n;
    } catch {}
  }
  return undefined;
}

/**
 * The context in use according to the transcript at `path`: reads only the end of the file, a
 * larger piece (up to 4 MB) when the end holds no usage. undefined when none is found or on any error.
 */
export function transcriptTokens(path: string): number | undefined {
  let fd: number | undefined;
  try {
    fd = openSync(path, "r");
    const size = statSync(path).size;
    for (let len = CHUNK; ; len *= 4) {
      const n = Math.min(len, size, MAX_TAIL);
      const buf = Buffer.alloc(n);
      readSync(fd, buf, 0, n, size - n);
      // The first line may be cut in two; it then fails to parse and is skipped.
      const found = lastUsage(buf.toString("utf8"));
      if (found !== undefined) return found;
      if (n >= size || n >= MAX_TAIL) return undefined;
    }
  } catch {
    return undefined;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/** A Claude session ID that is safe in a file name: letters, digits, hyphens, underscores; no dots or slashes. */
export const SESSION_ID_RE = /^[A-Za-z0-9_-]{1,100}$/;

/** `<session>.jsonl` in a folder of <config dir>/projects, or undefined. Config dir: $CLAUDE_CONFIG_DIR, else ~/.claude. */
export function findTranscript(session: string): string | undefined {
  if (!SESSION_ID_RE.test(session)) return undefined;
  const base = process.env.CLAUDE_CONFIG_DIR || join(process.env.HOME ?? homedir(), ".claude");
  try {
    const projects = join(base, "projects");
    for (const d of readdirSync(projects)) {
      const p = join(projects, d, `${session}.jsonl`);
      try {
        if (statSync(p).isFile()) return p;
      } catch {}
    }
  } catch {}
  return undefined;
}
