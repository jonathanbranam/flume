import { parse, stringify } from "yaml";

/** A leading --- block, and the text after it. */
export function splitFrontMatter(text: string): { front?: string; body: string } {
  const match = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(text);
  if (match?.index !== 0) return { body: text };
  return { front: match[1] ?? "", body: text.slice(match[0].length) };
}

/** The keys and values as they are written; null when the block is not a set of fields. */
function fields(front: string): [string, unknown][] | null {
  try {
    const value = parse(front, { schema: "failsafe" });
    if (!value || typeof value !== "object" || Array.isArray(value)) return null;
    return Object.entries(value);
  } catch {
    return null;
  }
}

function show(value: unknown): string {
  if (typeof value === "string") return value;
  if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
    return value.join(", ");
  }
  return stringify(value).trimEnd();
}

/** Folded by default into a "Details" line. */
export function FrontMatter({ front }: { front: string }) {
  const rows = fields(front);
  return (
    <details className="front">
      <summary>Details</summary>
      {rows ? (
        <table>
          <tbody>
            {rows.map(([key, value]) => (
              <tr key={key}>
                <th scope="row">{key}</th>
                <td>{show(value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <pre>{front}</pre>
      )}
    </details>
  );
}
