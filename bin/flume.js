#!/usr/bin/env node
import { enableCompileCache } from "node:module";
import { homedir } from "node:os";
import { join } from "node:path";

// Node keeps what it compiled in this folder, so every command after the first starts faster. It
// is switched on before anything of flume is loaded, hence the import() below. A folder that cannot
// be written (a sandbox) is no error: flume then works as before, only slower.
enableCompileCache(join(process.env.HOME ?? homedir(), ".cache", "flume", "compile"));

// Node runs the TypeScript sources directly (type stripping), so a git pull needs no build.
const { main } = await import("../src/cli/main.ts");

process.exitCode = await main(process.argv.slice(2));
