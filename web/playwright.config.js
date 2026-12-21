import { defineConfig } from '@playwright/test';
export default defineConfig({
  testMatch: '**/*.spec.ts',
  use: {
    channel: process.env.BROWSER_CHANNEL || 'chrome',
    baseURL: 'http://127.0.0.1:4176',
    screenshot: 'off',
    video: 'off',
    trace: 'off',
  },
  webServer: { command: 'npx vite preview --host 127.0.0.1 --port 4176 --strictPort', port: 4176 },
});
