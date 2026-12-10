import { fileURLToPath } from "node:url";

import { defineConfig } from "@playwright/test";

// Ports of their own, so the tests never meet a running npm run dev.
const webPort = 5273;
const apiPort = 8273;
const ports = {
  ACCOUNTABLE_WEB_PORT: String(webPort),
  ACCOUNTABLE_API_PORT: String(apiPort),
};
const root = fileURLToPath(new URL("..", import.meta.url));

export default defineConfig({
  testDir: "tests",
  forbidOnly: true,
  retries: 0,
  reporter: [
    ["list"],
    ["html", { outputFolder: "../playwright-report", open: "never" }],
  ],
  outputDir: "../test-results",
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    // The installed Google Chrome, the one browser Accountable supports.
    channel: "chrome",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: `uv run --locked uvicorn accountable.main:app --host 127.0.0.1 --port ${apiPort}`,
      url: `http://127.0.0.1:${apiPort}/api/health`,
      cwd: root,
      env: ports,
      reuseExistingServer: false,
    },
    {
      command: "npx vite",
      url: `http://127.0.0.1:${webPort}`,
      cwd: `${root}/frontend`,
      env: ports,
      reuseExistingServer: false,
    },
  ],
});
