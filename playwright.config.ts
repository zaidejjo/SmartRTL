import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30000,
  globalSetup: './tests/e2e/prepare.mjs',
  retries: 0,
  reporter: [['list']],
  webServer: {
    command: 'node tests/e2e/server.mjs',
    url: 'http://localhost:3839',
    reuseExistingServer: true,
  },
});
