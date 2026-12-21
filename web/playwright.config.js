import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: '**/*.spec.ts',
  use: {
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    baseURL: 'http://127.0.0.1:4173',
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
  webServer: { command: 'npm run preview', port: 4173 },
});
