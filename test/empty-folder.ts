// Each worker runs in an empty folder of the temporary HOME (8ess), not in the checkout: a command
// that a test runs without naming a folder then finds no workspace, and so no running daemon.
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const empty = join(homedir(), "empty");
mkdirSync(empty, { recursive: true });
process.chdir(empty);
