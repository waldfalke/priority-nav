import { defineConfig } from "@playwright/test"

export default defineConfig({
  testDir: "./tests/browser",
  use: { channel: process.env.PLAYWRIGHT_CHANNEL, baseURL: "http://127.0.0.1:43927" },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 43927 --strictPort",
    url: "http://127.0.0.1:43927",
    reuseExistingServer: false,
  },
})
