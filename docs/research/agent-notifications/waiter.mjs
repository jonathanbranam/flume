// Prototype (fl-upf5): a blocking wait against a localhost server.
//   node waiter.mjs serve <port>   outside the agent; each line typed releases the open waits
//   node waiter.mjs wait <port>    the agent runs this in the background; it prints the notice and exits
// http.get, not fetch: Node's fetch gives up after 300 s without response headers.
import http from "node:http";
import { createInterface } from "node:readline";

const [role, port] = process.argv.slice(2);
const started = Date.now();
const age = () => `${Math.round((Date.now() - started) / 1000)}s`;

if (role === "serve") {
  const waiting = new Set();
  http
    .createServer((_req, res) => waiting.add(res))
    .listen(Number(port), "127.0.0.1", () => console.log("serving; type a notice and press Enter"));
  createInterface({ input: process.stdin }).on("line", (line) => {
    console.log(`released ${waiting.size} wait(s)`);
    for (const res of waiting) res.end(line);
    waiting.clear();
  });
} else {
  http
    .get(`http://127.0.0.1:${port}/wait`, (res) => {
      let body = "";
      res.on("data", (d) => (body += d));
      res.on("end", () => console.log(`notice after ${age()}: ${body}`));
    })
    .on("error", (e) => {
      console.log(`wait failed after ${age()}: ${e.message}`);
      process.exitCode = 1;
    });
}
