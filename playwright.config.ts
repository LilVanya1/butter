// 0.0.3b: browser smoke test of the single-file build (file://, like the player opens it).
//   npm run build && npm run e2e         (CHROME_PATH=/usr/bin/google-chrome to use an installed Chrome)
import { existsSync } from 'node:fs';
import { chromium, defineConfig } from '@playwright/test';

function findBrowser(): string | undefined {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (existsSync(chromium.executablePath())) return undefined;
  return [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].find((p) => existsSync(p));
}

const executablePath = findBrowser();

export default defineConfig({
  testDir: 'tests/e2e',
  testMatch: '*.e2e.ts',
  timeout: 60_000,
  reporter: 'list',
  use: {
    browserName: 'chromium',
    headless: true,
    viewport: { width: 1600, height: 1000 },
    launchOptions: executablePath ? { executablePath } : {},
  },
});
