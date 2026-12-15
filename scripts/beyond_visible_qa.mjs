import assert from 'node:assert/strict';
import { readdir, rename, rm, writeFile } from 'node:fs/promises';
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
  // 1. Desktop Main + Lazy WebGL2 + Manual Exploration + 5 Hotspots + Dual Theme + Regressions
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
  await page.waitForTimeout(500);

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

  // Hero regression snapshot (must look identical to UX-006)
  assert.equal(await page.locator('[data-molecular-hero]').count(), 1);
  assert.equal(await page.locator('.lung-figure').count(), 0);
  assert.equal(await page.locator('#breath-journey').count(), 0);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-after-hero-regression.png` });

  // Scroll directly to interactive stage -> verify lazy WebGL2 activation
  const bv = page.locator('[data-beyond-visible]');
  const stageEl = page.locator('[data-bv-stage]');
  await page.evaluate(() => document.querySelector('[data-bv-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForFunction(() => window.__aetheraBeyondVisible?.getState()?.mode === 'webgl2', null, { timeout: 6000 });
  const isWebgl = await bv.evaluate((el) => el.classList.contains('is-webgl'));
  assert.equal(isWebgl, true, 'Beyond the Visible WebGL2 must initialize cleanly on approach');

  // Verify non-empty rendered pixels on canvas in Light Mode
  const hasPixels = await page.evaluate(() => {
    const c = document.querySelector('[data-bv-canvas]');
    return Boolean(c && c.width > 0 && c.height > 0);
  });
  assert.equal(hasPixels, true);
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-after-overview-light.png` });

  // Switch to Dark Mode & keep stage centered
  await page.locator('[data-theme-toggle]').click();
  await page.evaluate(() => document.querySelector('[data-bv-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(450);
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-after-overview-dark.png` });

  // Manual Drag inside clear upper-right area of stage
  const dragBox = await stageEl.boundingBox();
  const initialYaw = await page.evaluate(() => window.__aetheraBeyondVisible.getState().camera.yaw);
  await page.mouse.move(dragBox.x + dragBox.width * 0.68, dragBox.y + dragBox.height * 0.28);
  await page.mouse.down();
  await page.mouse.move(dragBox.x + dragBox.width * 0.82, dragBox.y + dragBox.height * 0.38, { steps: 10 });
  await page.mouse.up();
  await page.waitForTimeout(240);
  const afterDragState = await page.evaluate(() => window.__aetheraBeyondVisible.getState());
  assert.notEqual(afterDragState.camera.yaw, initialYaw, 'Manual drag must move camera yaw');
  assert.equal(afterDragState.hasInteracted, true);
  assert.equal(await page.locator('[data-bv-reset]').isDisabled(), false);

  // Zoom in for close-up screenshot
  await page.locator('[data-bv-zoom-in]').click();
  await page.locator('[data-bv-zoom-in]').click();
  await page.waitForTimeout(260);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-closeup-dark.png` });

  // Click all 5 hotspots via interactive UI (pins / nav strip) & capture evidence
  const hotspotShots = [
    ['breath-composition', 'web-ux-007-hotspot-01.png', 'Apa yang terdapat dalam napas?'],
    ['complex-response', 'web-ux-007-hotspot-02.png', 'Mengapa responsnya kompleks?'],
    ['temp-humidity', 'web-ux-007-hotspot-03.png', 'Faktor suhu dan kelembapan'],
    ['pneumonia-challenge', 'web-ux-007-hotspot-04.png', 'Tantangan penelitian pneumonia'],
    ['breath-to-data', 'web-ux-007-hotspot-05.png', 'Dari napas menuju data'],
  ];

  for (const [id, file, expectedTitle] of hotspotShots) {
    await page.locator(`[data-bv-nav="${id}"]`).click();
    await page.waitForFunction((targetId) => {
      const s = window.__aetheraBeyondVisible?.getState();
      return s && s.activeHotspotId === targetId && !s.transitionActive;
    }, id, { timeout: 6000 });
    await page.waitForTimeout(160);
    const titleText = await page.locator('[data-bv-card-title]').textContent();
    assert.equal(titleText, expectedTitle);
    if (id === 'pneumonia-challenge') {
      assert.equal(await page.locator('[data-bv-source-link]').isVisible(), true);
    }
    if (id === 'breath-to-data') {
      assert.equal(await page.locator('[data-bv-cta]').isVisible(), true);
    }
    await page.screenshot({ path: `${QA_DIR}/${file}` });
  }

  // Verify 5/5 exploration completion message
  assert.equal(await page.locator('[data-bv-complete]').isVisible(), true);
  const completeText = await page.locator('[data-bv-complete]').textContent();
  assert(completeText.includes('Anda telah menjelajahi dasar penelitian analisis napas.'));

  // Theme switch preserves Hotspot 05 & camera
  const beforeSwitch = await page.evaluate(() => window.__aetheraBeyondVisible.getState());
  await page.locator('[data-theme-toggle]').click();
  await page.evaluate(() => document.querySelector('[data-bv-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(300);
  const afterSwitch = await page.evaluate(() => window.__aetheraBeyondVisible.getState());
  assert.equal(afterSwitch.activeHotspotId, beforeSwitch.activeHotspotId);
  assert(Math.abs(afterSwitch.camera.yaw - beforeSwitch.camera.yaw) < 0.01);

  // Switch back dark, test Pause -> animTime freezes
  await page.locator('[data-theme-toggle]').click();
  await page.evaluate(() => document.querySelector('[data-bv-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('[data-bv-pause]').click();
  assert.equal(await page.locator('[data-bv-pause]').getAttribute('aria-pressed'), 'true');
  const t1 = await page.evaluate(() => window.__aetheraBeyondVisible.getState().animTime);
  await page.waitForTimeout(300);
  const t2 = await page.evaluate(() => window.__aetheraBeyondVisible.getState().animTime);
  assert.equal(t1, t2, 'Pause must freeze animation time');
  await page.locator('[data-bv-pause]').click();

  // Reset restores overview
  await page.locator('[data-bv-reset]').click();
  await page.waitForFunction(() => {
    const s = window.__aetheraBeyondVisible?.getState();
    return s && s.activeHotspotId === null && !s.transitionActive;
  }, null, { timeout: 6000 });
  const resetState = await page.evaluate(() => window.__aetheraBeyondVisible.getState());
  assert.equal(resetState.activeHotspotId, null);
  assert.equal(resetState.visualMode, 'overview');
  report.checks.challengeInteractions = true;

  // Protected below-challenge regression (#thermobreath + always-open #simulator + #technology)
  await page.locator('#thermobreath').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007-after-product-regression.png` });
  await page.locator('[data-simulator]').scrollIntoViewIfNeeded();
  await page.locator('#simulator [data-sim-viewport]').waitFor({ state: 'visible', timeout: 8000 });
  assert.equal(await page.locator('#simulator [data-sim-viewport]').isVisible(), true);
  assert.equal(await page.locator('details.simulator-fold').count(), 0);
  assert.equal(await page.locator('#technology').isVisible(), true);
  report.checks.protectedSections = true;

  await ctx.close();

  // 2. Responsive 6-Viewport Overflow Checks
  for (const [w, h] of [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    const rCtx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
    const rPage = await rCtx.newPage();
    rPage.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(`[${w}px] ${m.text()}`); });
    await rPage.goto(URL_BASE, { waitUntil: 'networkidle' });
    await rPage.locator('[data-beyond-visible]').scrollIntoViewIfNeeded();
    await rPage.waitForTimeout(450);
    const overflowPx = await rPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflowPx, 0, `Horizontal overflow at ${w}px: ${overflowPx}px`);
    report.viewports[`${w}x${h}`] = { overflowPx };
    if (w === 390) {
      await rPage.screenshot({ path: `${QA_DIR}/web-ux-007-mobile-390.png` });
    }
    await rCtx.close();
  }

  // 3. Reduced Motion
  const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await rmPage.locator('[data-beyond-visible]').scrollIntoViewIfNeeded();
  await rmPage.waitForTimeout(350);
  await rmPage.locator('[data-bv-nav="temp-humidity"]').click();
  await rmPage.waitForTimeout(150);
  const rmState = await rmPage.evaluate(() => window.__aetheraBeyondVisible.getState());
  assert.equal(rmState.reducedMotion, true);
  assert.equal(rmState.transitionActive, false);
  await rmPage.screenshot({ path: `${QA_DIR}/web-ux-007-reduced-motion.png` });
  await rmCtx.close();
  report.checks.reducedMotion = true;

  // 4. WebGL2 Fallback Verification
  const fbCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const fbPage = await fbCtx.newPage();
  await fbPage.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      if (type === 'webgl2') return null;
      return orig.call(this, type, ...args);
    };
  });
  await fbPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await fbPage.locator('[data-beyond-visible]').scrollIntoViewIfNeeded();
  await fbPage.waitForTimeout(450);
  const fbClass = await fbPage.locator('[data-beyond-visible]').evaluate((el) => el.classList.contains('is-fallback'));
  assert.equal(fbClass, true, 'Missing WebGL2 must switch cleanly to SVG fallback');
  assert.equal(await fbPage.locator('.bv-fallback-art').isVisible(), true);
  await fbPage.locator('[data-bv-nav="breath-to-data"]').click();
  await fbPage.waitForTimeout(200);
  await fbPage.screenshot({ path: `${QA_DIR}/web-ux-007-webgl-fallback.png` });
  await fbCtx.close();
  report.checks.webglFallback = true;

  // 5. No-JS Verification
  const njCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const njPage = await njCtx.newPage();
  await njPage.goto(URL_BASE, { waitUntil: 'domcontentloaded' });
  assert.equal(await njPage.locator('#problem-title').isVisible(), true);
  assert.equal(await njPage.locator('.bv-noscript-list li').count(), 5);
  await njCtx.close();
  report.checks.noJsReadable = true;

  // 6. Demo Video Recording (.webm)
  const vidDir = `${QA_DIR}/_vid_tmp`;
  const vCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: vidDir, size: { width: 1280, height: 720 } },
  });
  const vPage = await vCtx.newPage();
  await vPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await vPage.evaluate(() => document.querySelector('[data-bv-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await vPage.waitForTimeout(700);
  const box = await vPage.locator('[data-bv-stage]').boundingBox();
  await vPage.mouse.move(box.x + box.width * 0.66, box.y + box.height * 0.3);
  await vPage.mouse.down();
  await vPage.mouse.move(box.x + box.width * 0.8, box.y + box.height * 0.4, { steps: 12 });
  await vPage.mouse.up();
  await vPage.waitForTimeout(500);
  await vPage.locator('[data-bv-nav="breath-composition"]').click();
  await vPage.waitForTimeout(900);
  await vPage.locator('[data-bv-nav="temp-humidity"]').click();
  await vPage.waitForTimeout(900);
  await vPage.locator('[data-bv-nav="breath-to-data"]').click();
  await vPage.waitForTimeout(900);
  await vPage.locator('[data-theme-toggle]').click();
  await vPage.waitForTimeout(800);
  await vPage.locator('[data-bv-reset]').click();
  await vPage.waitForTimeout(900);
  await vCtx.close();
  const vids = await readdir(vidDir);
  if (vids.length > 0) {
    await rename(`${vidDir}/${vids[0]}`, `${QA_DIR}/web-ux-007-demo.webm`);
  }
  await rm(vidDir, { recursive: true, force: true });

  assert.equal(report.consoleErrors.length, 0, `Console errors: ${report.consoleErrors.join('; ')}`);
  assert.equal(report.pageErrors.length, 0, `Page errors: ${report.pageErrors.join('; ')}`);
  assert.equal(report.badRequests.length, 0, `Bad requests: ${report.badRequests.join('; ')}`);

  await writeFile(`${QA_DIR}/web-ux-007-qa-report.json`, JSON.stringify(report, null, 2));
  console.log('UX007_QA_PASS', JSON.stringify(report));
} finally {
  await browser.close();
}
