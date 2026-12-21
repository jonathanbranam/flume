import { defineConfig } from "vite";

// The daemon serves the built files under /ui/ and index.html at every /docs address. Its
// Content-Security-Policy allows only files of its own address, so nothing is inlined: no inline
// script and no data: addresses.
export default defineConfig({
  base: "/ui/",
  oxc: { jsx: { runtime: "automatic" } },
  build: {
    outDir: "dist",
    assetsDir: "",
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1000,
  },
});
