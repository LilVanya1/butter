// 0.0.3b: browser smoke test of the single-file build (file://, like the player opens it).
//   npm run build && npm run e2e         (CHROME_PATH=/usr/bin/google-chrome to use an installed Chrome)
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1600, height: 1000 },
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
});
