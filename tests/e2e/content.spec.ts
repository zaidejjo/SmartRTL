// E2E: content-script behavior on the fixture page (real extension loaded).
import { expect, test } from './extension-fixtures';

const FIXTURE = 'http://localhost:3839/chat-page.html';

test('auto mode: Arabic paragraph RTL, English LTR', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.msg-arabic')).toHaveCSS('direction', 'rtl');
  await expect(page.locator('.msg-arabic')).toHaveCSS('text-align', 'right');
  await expect(page.locator('.msg-english')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.msg-english')).toHaveCSS('text-align', 'left');
});

test('layout containers are never styled (sidebar stays native)', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.sidebar')).not.toHaveAttribute('style');
  await expect(page.locator('nav')).not.toHaveAttribute('style');
  await expect(page.locator('.app')).not.toHaveAttribute('style');
  // sidebar stays on the left: its left edge starts near the app's left edge
  const sidebarX = await page.locator('.sidebar').boundingBox();
  const appX = await page.locator('.app').boundingBox();
  expect(sidebarX?.x).toBeCloseTo(appX?.x ?? -1, 0);
});

test('code blocks are untouched (excluded selector)', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.code-sample')).not.toHaveAttribute('style');
});

test('typing Arabic in a textarea applies dir=rtl instantly', async ({ page }) => {
  await page.goto(FIXTURE);
  const ta = page.locator('.chat-input');
  await ta.fill('مرحبا بك في العالم');
  await expect(ta).toHaveAttribute('dir', 'rtl');
  await expect(ta).toHaveCSS('direction', 'rtl');
  await expect(ta).toHaveCSS('text-align', 'right');
});

test('streaming into a strong re-processes its paragraph (toggle-bug fix)', async ({ page }) => {
  await page.goto(FIXTURE);
  await page.evaluate(() => {
    const strong = document.querySelector('.stream strong');
    if (strong) strong.textContent = 'النص العربي المتدفق وصل الآن';
  });
  await expect(page.locator('.stream')).toHaveCSS('direction', 'rtl');
});

test('mode change via storage applies instantly (popup write path)', async ({
  page,
  context,
  extensionId,
}) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.msg-arabic')).toHaveCSS('direction', 'rtl');

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/index.html`);
  await popup.evaluate(
    () =>
      new Promise((resolvePromise) => {
        chrome.storage.local.set({ smartRtlMode: 'force-ltr' }, () => resolvePromise(null));
      }),
  );

  // storage.onChanged in the content script re-scans with the new mode
  await expect(page.locator('.msg-arabic')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.msg-arabic')).toHaveCSS('text-align', 'left');
  await popup.close();
});

test('per-site block resets styles and disables the extension', async ({ page, context, extensionId }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.msg-arabic')).toHaveCSS('direction', 'rtl');

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/index.html`);
  await popup.evaluate(
    () =>
      new Promise((resolvePromise) => {
        chrome.storage.local.set({ smartRtlBlockedSites: ['localhost'] }, () => resolvePromise(null));
      }),
  );

  // blocked site: styles stripped back to native (no direction left inline)
  await expect(page.locator('.msg-arabic')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.msg-arabic')).not.toHaveAttribute('style', /direction/);
  await popup.close();
});

test('ratio rule: English-dominant mixed text stays LTR', async ({ page }) => {
  await page.goto(FIXTURE);
  const el = page.locator('.msg-english');
  await expect(el).toHaveCSS('direction', 'ltr');
});

test('dir=auto semantics: Arabic-led line with English words is RTL', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.msg-arabic-led')).toHaveCSS('direction', 'rtl');
  await expect(page.locator('.msg-arabic-led')).toHaveCSS('text-align', 'right');
});

test('dir=auto semantics: digit-heavy math line with Arabic tail stays LTR', async ({ page }) => {
  await page.goto(FIXTURE);
  await expect(page.locator('.msg-math')).toHaveCSS('direction', 'ltr');
  await expect(page.locator('.msg-math')).toHaveCSS('text-align', 'left');
});
