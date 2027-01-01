import { defineConfig } from "vitest/config";

// Every test here may start a daemon or run several CLI processes (about 150 ms each on an idle
// machine), so under load a test can take longer than vitest's 5 s default. The 30 s timeout is set
// once here for all suites; a suite that needs longer sets its own (pack-install uses 60 s).
// A test that hangs now takes 30 s to report instead of 5 s (fl-wh4c, fl-natq).
// Workers are capped at 6: with vitest's default (one per core) two checks running at once on a busy
// machine starved the CLI tests past their timeouts; 6 passes under that load (fl-mhjm).
export default defineConfig({
  test: {
    globalSetup: "./test/global-home.ts",
    setupFiles: "./test/empty-folder.ts",
    testTimeout: 30_000,
    maxWorkers: 6,
  },
});
