import { defineConfig } from "vite"

export default defineConfig({
  base: "./",
  // The states stand is a page of its own, so the demo's palette on :root never reaches its unthemed specimens.
  build: { rollupOptions: { input: { main: "index.html", states: "states.html" } } },
})
