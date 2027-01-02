// The UI's build, as `npm run build` makes it, into a folder of the test's own.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const flume = fileURLToPath(new URL("../..", import.meta.url));
const out = mkdtempSync(join(tmpdir(), "flume-ui-build-"));

beforeAll(() => {
  const vite = join(flume, "node_modules/vite/bin/vite.js");
  execFileSync("node", [vite, "build", "ui", "--outDir", out, "--emptyOutDir"], {
    cwd: flume,
    // Vitest's own NODE_ENV would make it a development build.
    env: { ...process.env, NODE_ENV: "production" },
    stdio: "ignore",
  });
});
afterAll(() => rmSync(out, { recursive: true, force: true }));

/** What the built files with that ending hold. */
const read = (end: string) =>
  readdirSync(out)
    .filter((name) => name.endsWith(end))
    .map((name) => readFileSync(join(out, name), "utf8"))
    .join("");

describe("the built UI", () => {
  // s-802a
  it("has a page that loads only its own built files, with nothing inline", () => {
    const page = readFileSync(join(out, "index.html"), "utf8");
    const addresses = [...page.matchAll(/(?:src|href)="([^"]*)"/g)].map((match) => match[1] ?? "");
    expect(addresses.length).toBeGreaterThan(1);
    const built = readdirSync(out);
    for (const address of addresses) {
      expect(address.startsWith("/ui/")).toBe(true);
      expect(built).toContain(address.slice("/ui/".length));
    }
    expect(page).not.toMatch(/<style|\sstyle=/);
    expect(page).not.toMatch(/<script(?![^>]*\ssrc=)/);
  });

  // s-fc5e
  it("does not turn off selecting or copying text", () => {
    expect(read(".css")).not.toMatch(/user-select\s*:\s*none/);
    expect(read(".js")).not.toMatch(/addEventListener\(\W(selectstart|copy|contextmenu)\W/);
  });

  it("s-9b33: keeps the header of a task's parts at the top, and headings below it", () => {
    const css = read(".css");
    const rule = (selector: string) =>
      css.split(`${selector}{`)[1]?.split("}")[0]?.split(";") ?? [];
    const header = rule("}.parts");
    expect(header).toEqual(expect.arrayContaining(["position:sticky", "top:0"]));
    const height = header.find((line) => line.startsWith("height:"))?.slice("height:".length);
    expect(height).toMatch(/^[\d.]+rem$/);
    expect(rule(":root:has(.parts)")).toEqual([`scroll-padding-top:${height}`]);
    // Takes the links out of the strip that the padding keeps free, so Tab leaves the page still.
    expect(rule("}.parts a")).toContain(`scroll-margin-top:-${height}`);
  });
});
