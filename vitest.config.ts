import { defineConfig } from "vitest/config";

// Every test here may start a daemon or run several CLI processes (about 150 ms each on an idle
// machine), so under load a test can take longer than vitest's 5 s default. The 30 s timeout is set
// once here for all suites; a suite that needs longer sets its own (pack-install uses 60 s).
// A test that hangs now takes 30 s to report instead of 5 s (fl-wh4c, fl-natq).
export default defineConfig({
  test: {
    testTimeout: 30_000,
  },
});
