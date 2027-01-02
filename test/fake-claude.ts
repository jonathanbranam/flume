// Stands in for claude in a real tmux pane: an input box that shows what is typed. Enter runs the line
// in a shell, away from the terminal. It ends with 143 when it is told to end (SIGTERM), and with 0 at
// "/exit" or the end of its input. With an argument, a file, it writes its process ID there once it can
// be told to end.
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const rule = "\u2500".repeat(40);
const input = process.stdin;
let line = "";

const draw = () => process.stdout.write(`\n${rule}\n\u276f ${line}\n${rule}\n`);
const end = (code: number) => {
  if (input.isTTY) input.setRawMode(false);
  process.exit(code);
};
const enter = () => {
  const command = line;
  line = "";
  if (command === "/exit") end(0);
  spawnSync("sh", ["-c", command], { stdio: ["ignore", "inherit", "inherit"] });
};

process.on("SIGTERM", () => end(143));
if (input.isTTY) input.setRawMode(true);
draw();
input.setEncoding("utf8");
input.on("data", (data) => {
  for (const part of String(data).split(/(\r|\n)/)) {
    if (part === "\r" || part === "\n") enter();
    else line += part;
  }
  draw();
});
input.on("end", () => end(0));
if (process.argv[2]) writeFileSync(process.argv[2], String(process.pid));
