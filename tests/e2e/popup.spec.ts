// E2E: popup UI (real extension loaded, stable extension ID via manifest key).
import { expect, test } from './extension-fixtures';

test('popup loads with brand and manifest version', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/index.html`);
  await expect(page.locator('.brand-title')).toHaveText('SmartRTL');
  // version comes from the manifest (single source of truth)
  const version = await page.locator('.version').textContent();
  expect(version).toMatch(/^v\d+\.\d+\.\d+$/);
});

test('master toggle writes smartRtlEnabled to storage', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/index.html`);
  await expect(page.locator('.power-btn')).toBeVisible();

  await page.locator('.power-btn').click();
  const stored = await page.evaluate(
    () =>
      new Promise((resolvePromise) => {
        chrome.storage.local.get(['smartRtlEnabled'], (r: { smartRtlEnabled?: boolean }) =>
          resolvePromise(r.smartRtlEnabled),
        );
      }),
  );
  expect(stored).toBe(false);
});

test('mode buttons write smartRtlMode to storage', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/index.html`);

  await page.locator('.segment-btn', { hasText: 'Force RTL' }).click();
  const stored = await page.evaluate(
    () =>
      new Promise((resolvePromise) => {
        chrome.storage.local.get(['smartRtlMode'], (r: { smartRtlMode?: string }) =>
          resolvePromise(r.smartRtlMode),
        );
      }),
  );
  expect(stored).toBe('force-rtl');
});

test('language switch persists and translates the UI', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/index.html`);

  await page.locator('.lang-dropdown').selectOption('ar');
  await expect(page.locator('.brand-title')).toBeVisible();
  // section label translated via _locales (single source of truth)
  await expect(page.locator('.section-label').first()).toHaveText('حالة الإضافة');

  const stored = await page.evaluate(
    () =>
      new Promise((resolvePromise) => {
        chrome.storage.local.get(['smartRtlLang'], (r: { smartRtlLang?: string }) =>
          resolvePromise(r.smartRtlLang),
        );
      }),
  );
  expect(stored).toBe('ar');
});

test('page status shows unsupported for the popup page itself', async ({ page, extensionId }) => {
  await page.goto(`chrome-extension://${extensionId}/index.html`);
  // the popup tab itself is not a content-script-matched page
  await expect(page.locator('.status-text')).toHaveText('Not active on this page');
});
