// Runs bridle's spec checks. `spec check --require-ids` fails on a malformed spec or a requirement
// without an ID; `spec coverage --require-all` fails on a scenario without a test. Both always run,
// so one run shows both lists.
// Without bridle on PATH (or without design/specs/), the part is skipped with a message.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

if (!existsSync("design/specs")) {
  console.log("spec: no design/specs/ yet, skipping");
  process.exit(0);
}
if (spawnSync("bridle", ["--version"], { stdio: "ignore" }).status !== 0) {
  console.log("spec: bridle not on PATH, skipping spec checks");
  process.exit(0);
}
const spec = (...args) => spawnSync("bridle", ["spec", ...args], { stdio: "inherit" }).status === 0;
const checked = spec("check", "--require-ids");
const covered = spec("coverage", "--require-all");
if (!covered) {
  console.error(
    "spec: an ID counts only when it is the first on its line; give each further ID its own comment line",
  );
}
process.exit(checked && covered ? 0 : 1);
