// What the tests of the daemon's reading addresses share: a built UI, and requests as raw HTTP
// (fetch cleans up paths and will not send another Host).
import { utimesSync } from "node:fs";
import { type IncomingHttpHeaders, request } from "node:http";
import { join } from "node:path";
import { write } from "./layout-fixture.ts";

export const UI_HOST = "box.tail1.ts.net";
export const PAGE = "<!doctype html><title>the built UI</title>\n";

/** A built UI as the daemon sees one: source and, in dist/, what the build made of it. */
export function builtUi(dir: string): string {
  write(dir, {
    "src/main.tsx": "// source\n",
    "dist/index.html": PAGE,
    "dist/assets/app.js": "console.log(1);\n",
  });
  const old = new Date(Date.now() - 60_000);
  utimesSync(join(dir, "src/main.tsx"), old, old);
  return dir;
}

export interface Answer {
  status: number;
  headers: IncomingHttpHeaders;
  text: string;
  json: any;
}

export interface Asked {
  method?: string;
  headers?: Record<string, string>;
  /** What a write sends (default: a task's title). */
  body?: string;
  /** Send the headers and the body, but never the end of the request. */
  unfinished?: boolean;
}

/** One request to the daemon at `url`, its path and headers sent exactly as given. */
export function askAt(url: string, path: string, o: Asked = {}) {
  const u = new URL(url);
  // A write carries a body; its length is given, as Node frames none for a DELETE by itself.
  const writes = !["GET", "HEAD"].includes(o.method ?? "GET");
  const body = writes ? (o.body ?? '{"title":"x"}') : "";
  const length = writes && !o.unfinished ? { "content-length": String(body.length) } : {};
  const headers = { ...length, ...o.headers };
  return new Promise<Answer>((resolve, reject) => {
    const req = request(
      { host: u.hostname, port: u.port, path, method: o.method ?? "GET", headers },
      (res) => {
        let text = "";
        res.setEncoding("utf8");
        res.on("data", (c) => {
          text += c;
        });
        res.on("end", () => {
          const type = res.headers["content-type"] ?? "";
          const json = type.startsWith("application/json") && text ? JSON.parse(text) : undefined;
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text, json });
          if (o.unfinished) req.destroy();
        });
      },
    );
    req.on("error", reject);
    if (o.unfinished) req.write(body);
    else req.end(body);
  });
}

/** As the phone asks through the human's proxy. */
export const phoneAt = (url: string, path: string, o: Asked = {}) =>
  askAt(url, path, {
    ...o,
    headers: { host: UI_HOST, "x-forwarded-for": "100.64.0.1", ...o.headers },
  });

/** Both, to the daemon whose address `url` gives. */
export const asker = (url: () => string) => ({
  ask: (path: string, o?: Asked) => askAt(url(), path, o),
  phone: (path: string, o?: Asked) => phoneAt(url(), path, o),
});
