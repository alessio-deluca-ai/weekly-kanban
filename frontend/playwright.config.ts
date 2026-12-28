import { defineConfig, devices } from "@playwright/test";

// LIVE=1 runs only the tests that call the real AI, which need the key in .env.
const isLive = process.env.LIVE === "1";
const baseURL = "http://127.0.0.1:8001";

export default defineConfig({
  testDir: "./tests",
  grep: isLive ? /@live/ : undefined,
  grepInvert: isLive ? undefined : /@live/,
  timeout: 60_000,
  expect: {
    timeout: 10_000,
  },
  // The tests share one board, so they run one at a time.
  workers: 1,
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  // A throwaway container with no volume and invented Linear tasks, so the real board
  // and the real tasks are never touched.
  webServer: {
    command: `docker build -t pm .. && docker run --rm --name pm-e2e -p 127.0.0.1:8001:8000 -e LINEAR_DEMO=1 ${isLive ? "--env-file ../.env" : ""} pm`,
    url: `${baseURL}/api/health`,
    reuseExistingServer: false,
    timeout: 300_000,
    gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
