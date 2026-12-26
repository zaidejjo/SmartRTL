// Playwright fixture: launches Chromium with the built extension loaded.
// Uses the full Chromium binary in new-headless mode (channel: 'chromium'),
// which is the only headless configuration that supports extensions.

import type { BrowserContext, Page } from '@playwright/test';
import { test as base, chromium, expect } from '@playwright/test';
import { mkdtempSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const here = dirname(fileURLToPath(import.meta.url));
const extPath = resolve(here, '.test-extension');
const identity = JSON.parse(readFileSync(resolve(here, 'extension-identity.json'), 'utf8')) as {
  extensionId: string;
};

interface Fixtures {
  context: BrowserContext;
  page: Page;
  extensionId: string;
}

export const test = base.extend<Fixtures>({
  // biome-ignore lint/correctness/noEmptyPattern: playwright fixtures require the object destructuring pattern
  context: async ({}, use) => {
    const profileDir = mkdtempSync(resolve(tmpdir(), 'smartrl-e2e-'));
    const context = await chromium.launchPersistentContext(profileDir, {
      headless: true,
      channel: 'chromium',
      args: [`--disable-extensions-except=${extPath}`, `--load-extension=${extPath}`],
    });
    await use(context);
    await context.close();
  },
  page: async ({ context }, use) => {
    const page = await context.newPage();
    await use(page);
  },
  // biome-ignore lint/correctness/noEmptyPattern: playwright fixtures require the object destructuring pattern
  extensionId: async ({}, use) => {
    await use(identity.extensionId);
  },
});

export { expect };
