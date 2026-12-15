import { mkdir, writeFile } from 'node:fs/promises';
import { chromium } from 'file:///C:/Users/HP/.vscode/extensions/vscjava.migrate-java-to-azure-1.24.0-win32-x64/node_modules/playwright-core/index.mjs';

const URL_BASE = 'http://127.0.0.1:4173/';
const QA_DIR = 'D:/LOMBA/BTP klik start 4.0/Web pemasaran/docs/qa';
const CHROME = 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const LAUNCH_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
];

await mkdir(QA_DIR, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS });
const metrics = { consoleErrors: [], pageErrors: [], badRequests: [] };

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') metrics.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => metrics.pageErrors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) metrics.badRequests.push(`${r.status()} ${r.url()}`);
  });

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  metrics.perf = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0];
    const paints = performance.getEntriesByType('paint').reduce((acc, p) => {
      acc[p.name] = Math.round(p.startTime);
      return acc;
    }, {});
    const resources = performance.getEntriesByType('resource');
    const transferKb = Math.round(resources.reduce((s, r) => s + (r.transferSize || 0), 0) / 102.4) / 10;
    return {
      domContentLoadedMs: Math.round(nav?.domContentLoadedEventEnd || 0),
      loadMs: Math.round(nav?.loadEventEnd || 0),
      fcpMs: paints['first-contentful-paint'] ?? null,
      resourceCount: resources.length,
      transferKb,
    };
  });

  // Hero regression baseline
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-before-hero.png` });

  // Challenge baseline Light Mode
  const problem = page.locator('section.problem');
  await problem.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-before-challenge-light.png` });

  // Challenge baseline Dark Mode
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-before-challenge-dark.png` });

  // Product regression baseline
  await page.locator('#thermobreath').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-before-product.png` });

  await ctx.close();

  // Mobile 390 baseline
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
  const mPage = await mCtx.newPage();
  await mPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await mPage.locator('section.problem').scrollIntoViewIfNeeded();
  await mPage.waitForTimeout(350);
  await mPage.screenshot({ path: `${QA_DIR}/web-ux-007-before-mobile.png` });
  await mCtx.close();

  await writeFile(`${QA_DIR}/web-ux-007-baseline.json`, JSON.stringify(metrics, null, 2));
  console.log('BASELINE_CAPTURED', JSON.stringify(metrics));
} finally {
  await browser.close();
}
