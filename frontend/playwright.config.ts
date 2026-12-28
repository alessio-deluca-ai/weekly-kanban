import { defineConfig, devices } from "@playwright/test";

// LIVE=1 runs only the tests that call the real AI, which need the key in .env.
const isLive = process.env.LIVE === "1";
// Another E2E_PORT lets two parts of the tests run at the same time.
const port = process.env.E2E_PORT ?? "8001";
const baseURL = `http://127.0.0.1:${port}`;

// The week opens as columns. These run again with the list, with all there is in the week.
const asList = {
  testMatch: /(ai|calendar|details|look|plan|preview|week)\.spec\.ts/,
  storageState: {
    cookies: [],
    origins: [
      { origin: baseURL, localStorage: [{ name: "week-layout-1", value: "list" }] },
    ],
  },
};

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
    command: `docker build -t pm .. && docker run --rm --name pm-e2e-${port} -p 127.0.0.1:${port}:8000 -e LINEAR_DEMO=1 ${isLive ? "--env-file ../.env" : ""} pm`,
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
    {
      // The engine of Safari.
      name: "webkit",
      use: { ...devices["Desktop Safari"] },
    },
    {
      name: "chromium-list",
      testMatch: asList.testMatch,
      use: { ...devices["Desktop Chrome"], storageState: asList.storageState },
    },
    {
      name: "webkit-list",
      testMatch: asList.testMatch,
      use: { ...devices["Desktop Safari"], storageState: asList.storageState },
    },
  ],
});
