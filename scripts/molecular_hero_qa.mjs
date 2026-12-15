import assert from 'node:assert/strict';
import { readdir, rename, rm } from 'node:fs/promises';
import { chromium } from 'file:///C:/Users/HP/.vscode/extensions/vscjava.migrate-java-to-azure-1.24.0-win32-x64/node_modules/playwright-core/index.mjs';

const URL_BASE = 'http://127.0.0.1:4173/';
const ROOT = 'D:/LOMBA/BTP klik start 4.0/Web pemasaran';
const QA_DIR = `${ROOT}/docs/qa`;
const CHROME = 'C:/Users/HP/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const LAUNCH_ARGS = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--enable-webgl',
  '--ignore-gpu-blocklist',
];

const browser = await chromium.launch({ executablePath: CHROME, args: LAUNCH_ARGS });
const report = {
  checks: {},
  viewports: {},
  perf: {},
  consoleErrors: [],
  pageErrors: [],
  badRequests: [],
};

try {
  // 1. Desktop Main + Interactions + Scope Regression
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => report.pageErrors.push(e.message));
  page.on('response', (r) => {
    const u = r.url();
    if (r.status() >= 400 || u.includes('/journey/') || u.includes('journey-player')) {
      report.badRequests.push(`${r.status()} ${u}`);
    }
  });

  await page.goto(URL_BASE, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);

  report.perf = await page.evaluate(() => {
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

  assert.equal(await page.locator('[data-molecular-hero]').count(), 1);
  assert.equal(await page.locator('.breath-figure').count(), 0);
  assert.equal(await page.locator('#breath-journey').count(), 0);
  const isWebgl = await page.locator('[data-molecular-hero]').evaluate((el) => el.classList.contains('is-webgl'));
  assert.equal(isWebgl, true, 'Hero WebGL2 must initialize cleanly in Chromium SwiftShader');

  // Light Mode Hero + Canvas buffer verification
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-hero-light.png` });

  // Dark Mode Hero
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-hero-dark.png` });

  // Close-up of Molecular Core (right half of hero)
  await page.screenshot({
    path: `${QA_DIR}/web-ux-006-after-closeup.png`,
    clip: { x: 640, y: 80, width: 760, height: 680 },
  });

  // Pointer move + Drag rotation -> Reset becomes enabled
  await page.mouse.move(1020, 400);
  await page.waitForTimeout(260);
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-pointer.png` });

  await page.mouse.move(1020, 400);
  await page.mouse.down();
  await page.mouse.move(1140, 340, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('[data-mol-reset]').isDisabled(), false, 'Reset button must activate after drag');

  // Press-to-transform -> Transforming -> Signal -> Theme Continuity -> Reset
  await page.locator('[data-mol-transform]').click();
  await page.waitForTimeout(750);
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-transforming.png` });
  await page.waitForFunction(() => document.querySelector('[data-molecular-hero]')?.dataset.molPhase === 'signal', null, { timeout: 6000 });
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-signal.png` });
  const sigText = await page.locator('[data-mol-stage-code]').textContent();
  assert(sigText.includes('STAGE C'), `Expected STAGE C, got "${sigText}"`);

  // Pause & Resume button
  await page.locator('[data-mol-pause]').click();
  assert.equal(await page.locator('[data-mol-pause]').getAttribute('aria-pressed'), 'true');
  await page.locator('[data-mol-pause]').click();
  assert.equal(await page.locator('[data-mol-pause]').getAttribute('aria-pressed'), 'false');

  // Theme switch preserves signal state
  await page.locator('[data-theme-toggle]').click();
  await page.waitForTimeout(250);
  assert.equal(await page.locator('[data-mol-transform]').getAttribute('aria-pressed'), 'true');

  // Reset restores initial core state
  await page.locator('[data-mol-reset]').click();
  await page.waitForTimeout(1600);
  const resetPhase = await page.locator('[data-molecular-hero]').getAttribute('data-mol-phase');
  assert(['idle', 'exploring'].includes(resetPhase), `Expected idle/exploring after reset, got ${resetPhase}`);
  report.checks.heroInteractionsAndMorph = true;

  // Below-hero regression check (#thermobreath + always-open #simulator + #technology)
  await page.locator('#thermobreath').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: `${QA_DIR}/web-ux-006-after-below-hero.png` });

  // Open 3D Explorer & Simulator to verify zero interference
  await page.locator('[data-load]').click();
  await page.waitForFunction(() => document.querySelector('#thermobreath model-viewer')?.loaded, null, { timeout: 15000 });
  await page.locator('[data-simulator]').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector('#simulator model-viewer')?.loaded, null, { timeout: 15000 });
  await page.locator('[data-sim-primary]').click();
  await page.waitForTimeout(800);
  assert.equal((await page.locator('[data-sim-primary]').textContent()).trim(), 'Jeda');

  await page.locator('[data-step="2"]').click();
  assert.equal(await page.locator('[data-step="2"]').getAttribute('aria-pressed'), 'true');
  report.checks.belowHeroRegression = true;
  await ctx.close();

  // 2. 6-Viewport Overflow Check + Mobile Screenshots
  for (const width of [360, 390, 768, 1024, 1440, 1920]) {
    const vCtx = await browser.newContext({ viewport: { width, height: 844 } });
    const vp = await vCtx.newPage();
    await vp.goto(URL_BASE, { waitUntil: 'networkidle' });
    await vp.waitForTimeout(350);
    const metrics = await vp.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    const overflow = metrics.scrollWidth - metrics.clientWidth;
    report.viewports[width] = { ...metrics, overflowPx: overflow };
    assert(overflow <= 0, `Overflow at ${width}px: ${overflow}px`);

    if (width === 390) {
      await vp.screenshot({ path: `${QA_DIR}/web-ux-006-after-mobile-light.png` });
      await vp.locator('[data-theme-toggle]').click();
      await vp.waitForTimeout(350);
      await vp.screenshot({ path: `${QA_DIR}/web-ux-006-after-mobile-dark.png` });
    }
    await vCtx.close();
  }

  // 3. Reduced Motion, No-WebGL2, and No-JS Accessibility Fallbacks
  const rmCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await rmPage.waitForTimeout(350);
  assert.equal(await rmPage.locator('[data-molecular-hero]').getAttribute('data-mol-phase'), 'reducedMotion');
  await rmPage.screenshot({ path: `${QA_DIR}/web-ux-006-after-reduced-motion.png` });
  await rmCtx.close();
  report.checks.reducedMotionFallback = true;

  const noGlCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await noGlCtx.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function patched(type, ...args) {
      if (type === 'webgl2' || type === 'webgl' || type === 'experimental-webgl') return null;
      return orig.call(this, type, ...args);
    };
  });
  const noGlPage = await noGlCtx.newPage();
  await noGlPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await noGlPage.waitForTimeout(350);
  assert.equal(await noGlPage.locator('[data-molecular-hero]').evaluate((el) => el.classList.contains('is-fallback')), true);
  await noGlPage.locator('[data-mol-transform]').click();
  await noGlPage.waitForTimeout(250);
  assert.equal(await noGlPage.locator('[data-molecular-hero]').evaluate((el) => el.classList.contains('is-signal')), true);
  await noGlPage.screenshot({ path: `${QA_DIR}/web-ux-006-after-webgl-fallback.png` });
  await noGlCtx.close();
  report.checks.webglFallbackWorks = true;

  const noJsCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const noJsPage = await noJsCtx.newPage();
  await noJsPage.goto(URL_BASE, { waitUntil: 'domcontentloaded' });
  const h1Visible = await noJsPage.locator('#hero-title').isVisible();
  const svgVisible = await noJsPage.locator('.mol-fallback-art').isVisible();
  assert(h1Visible && svgVisible, 'Headline and Molecular SVG artwork must be visible with JS disabled');
  await noJsCtx.close();
  report.checks.noJsFallbackWorks = true;

  // 4. WebM Demonstration Recording
  const vidDir = `${QA_DIR}/.tmp-ux006-video`;
  await rm(vidDir, { recursive: true, force: true });
  const vRecCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: vidDir, size: { width: 1280, height: 720 } },
  });
  const vp = await vRecCtx.newPage();
  await vp.goto(URL_BASE, { waitUntil: 'networkidle' });
  await vp.waitForTimeout(700);
  await vp.mouse.move(900, 340, { steps: 10 });
  await vp.waitForTimeout(450);
  await vp.mouse.down();
  await vp.mouse.move(1040, 300, { steps: 10 });
  await vp.mouse.up();
  await vp.waitForTimeout(500);
  await vp.locator('[data-mol-transform]').click();
  await vp.waitForTimeout(2100);
  await vp.locator('[data-theme-toggle]').click();
  await vp.waitForTimeout(900);
  await vp.locator('[data-mol-transform]').click();
  await vp.waitForTimeout(1600);
  await vp.locator('#thermobreath').scrollIntoViewIfNeeded();
  await vp.waitForTimeout(700);
  await vp.locator('[data-load]').click();
  await vp.waitForFunction(() => document.querySelector('#thermobreath model-viewer')?.loaded, null, { timeout: 15000 });
  await vp.waitForTimeout(600);
  await vRecCtx.close();

  const vidFiles = await readdir(vidDir);
  if (vidFiles[0]) {
    await rename(`${vidDir}/${vidFiles[0]}`, `${QA_DIR}/web-ux-006-demo.webm`);
  }
  await rm(vidDir, { recursive: true, force: true });

  assert.equal(report.consoleErrors.length, 0, `Console errors: ${report.consoleErrors.join('; ')}`);
  assert.equal(report.pageErrors.length, 0, `Page errors: ${report.pageErrors.join('; ')}`);
  assert.equal(report.badRequests.length, 0, `Bad requests: ${report.badRequests.join('; ')}`);

  console.log('=== UX006_QA_PASS ===');
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
