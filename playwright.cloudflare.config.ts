import { defineConfig, devices } from '@playwright/test';

const remoteBaseURL = process.env.CLOUDFLARE_BASE_URL;

export default defineConfig({
  testDir: './tests',
  testMatch: ['e2e/**/*.spec.ts', 'cloudflare/**/*.spec.ts'],
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: remoteBaseURL ?? 'http://127.0.0.1:8787',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    locale: 'zh-TW',
  },
  projects: [
    { name: 'cloudflare-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: remoteBaseURL ? undefined : {
    command: 'npm run dev:cloudflare',
    url: 'http://127.0.0.1:8787/api/health',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
