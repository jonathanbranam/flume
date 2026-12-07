/** The one `--no-header` option every list command takes (fl-gk9s). */
export const NO_HEADER = ["--no-header", "print the rows without the header row"] as const;

/**
 * A list as text: the header row, then the rows, columns aligned by spaces (fl-gk9s). Trailing
 * spaces are cut, so the last column is never padded. A line break or tab in a value becomes one
 * space. The first line is the header; the widths count it, so dropping it keeps the alignment.
 */
export function tableLines(headers: string[], rows: string[][]): string[] {
  const all = [headers, ...rows].map((r) => r.map((v) => v.replace(/\s*[\t\r\n]\s*/g, " ")));
  const widths = headers.map((_, c) => Math.max(...all.map((r) => (r[c] ?? "").length)));
  return all.map((r) =>
    headers
      .map((_, c) => (r[c] ?? "").padEnd(widths[c] as number))
      .join("  ")
      .trimEnd(),
  );
}

/** Print a list on standard output; `header` false (--no-header) leaves the header row out. */
export function printTable(headers: string[], rows: string[][], header = true): void {
  const lines = tableLines(headers, rows).slice(header ? 0 : 1);
  process.stdout.write(lines.map((l) => `${l}\n`).join(""));
}
