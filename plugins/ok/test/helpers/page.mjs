import { after } from 'node:test';
import { isAbsolute, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '..', 'fixtures');
let browser;

after(async () => browser?.close());

export async function openFixture(file, { width = 1440, height = 900, reducedMotion = false, javaScript = true, query = '' } = {}) {
  browser ??= await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: reducedMotion ? 'reduce' : 'no-preference',
    javaScriptEnabled: javaScript,
  });
  context.setDefaultTimeout(10000);
  const page = await context.newPage();
  await page.goto(pathToFileURL(isAbsolute(file) ? file : join(fixtures, file)).href + query);
  return { page, close: () => context.close() };
}
