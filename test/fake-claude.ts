// Stands in for claude in a real tmux pane: an input box that shows only what came marked as pasted,
// so that flume's paste is checked too. Typed keys are not shown. Enter runs the line in a shell, away
// from the terminal; /exit, or the end of its input, ends it.
import { spawnSync } from "node:child_process";

const [OPEN, CLOSE] = ["\u001b[200~", "\u001b[201~"];
const marks = `${OPEN}|${CLOSE}`.replaceAll("[", "\\[");
const PARTS = new RegExp(`(${marks}|\r|\n)`);
const rule = "\u2500".repeat(40);
const input = process.stdin;
let line = "";
let shown = "";
let pasting = false;

// Pasted text is asked for each time: a stand-in run from this one has switched it off at its end.
const draw = () => process.stdout.write(`\u001b[?2004h\n${rule}\n\u276f ${shown}\n${rule}\n`);
const end = () => {
  process.stdout.write("\u001b[?2004l");
  if (input.isTTY) input.setRawMode(false);
  process.exit(0);
};
const enter = () => {
  const command = line;
  line = "";
  shown = "";
  if (command === "/exit") {
    draw();
    end();
  }
  spawnSync("sh", ["-c", command], { stdio: ["ignore", "inherit", "inherit"] });
};

if (input.isTTY) input.setRawMode(true);
draw();
input.setEncoding("utf8");
input.on("data", (data) => {
  for (const part of String(data).split(PARTS)) {
    if (part === OPEN || part === CLOSE) pasting = part === OPEN;
    else if (part === "\r" || part === "\n") enter();
    else {
      line += part;
      if (pasting) shown += part;
    }
  }
  draw();
});
input.on("end", end);
