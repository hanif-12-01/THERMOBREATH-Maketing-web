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
  // 1. Desktop Hybrid Scroll + Manual Exploration + Dual Theme + Regressions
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
  await page.waitForTimeout(450);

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

  // Hero Regression Snapshot
  assert.equal(await page.locator('[data-molecular-hero]').count(), 1);
  assert.equal(await page.locator('.lung-figure').count(), 0);
  assert.equal(await page.locator('#breath-journey').count(), 0);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-hero-regression.png` });

  // Scroll into The Science Within -> lazy WebGL2 init
  await page.evaluate(() => document.querySelector('#the-science-within')?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await page.waitForFunction(() => window.__aetheraScienceWithin?.getState()?.mode === 'webgl2', null, { timeout: 6000 });
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-overview-light.png` });

  // Switch Dark Mode & capture overview-dark
  await page.locator('[data-theme-toggle]').click();
  await page.evaluate(() => document.querySelector('#the-science-within')?.scrollIntoView({ block: 'start', behavior: 'instant' }));
  await page.waitForTimeout(380);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-overview-dark.png` });

  // Guided Scroll through Chapters 01 -> 05 (reversible!)
  const chapterFiles = [
    [0, 'web-ux-007r-chapter-01.png'],
    [1, 'web-ux-007r-chapter-02.png'],
    [2, 'web-ux-007r-chapter-03.png'],
    [3, 'web-ux-007r-chapter-04.png'],
    [4, 'web-ux-007r-chapter-05.png'],
  ];
  for (const [idx, file] of chapterFiles) {
    await page.evaluate((i) => {
      const story = document.querySelector('[data-sw-story]');
      const stage = document.querySelector('[data-sw-stage]');
      if (!story) return;
      const storyAbsTop = window.scrollY + story.getBoundingClientRect().top;
      const stageH = stage ? stage.getBoundingClientRect().height : 580;
      const travel = Math.max(240, story.getBoundingClientRect().height - stageH * 0.9);
      const frac = i / 4;
      window.scrollTo({ top: storyAbsTop - 86 + frac * travel, behavior: 'instant' });
    }, idx);
    await page.waitForTimeout(320);
    const curState = await page.evaluate(() => window.__aetheraScienceWithin.getState());
    assert.equal(curState.interactionMode, 'guided', `Should remain guided on scroll at Ch ${idx + 1}`);
    assert.equal(curState.activeChapter, idx, `Expected Ch ${idx + 1} during guided scroll`);
    await page.screenshot({ path: `${QA_DIR}/${file}` });
  }

  // Test Ch 04 variable chips
  await page.locator('[data-sw-var="kelembapan"]').click();
  const varDetail = await page.locator('[data-sw-var-detail]').textContent();
  assert(varDetail.includes('Uap air'));

  // Test Reverse Scroll from Ch 05 back to Ch 02 (frac = 0.25)
  await page.evaluate(() => {
    const story = document.querySelector('[data-sw-story]');
    const stage = document.querySelector('[data-sw-stage]');
    const storyAbsTop = window.scrollY + story.getBoundingClientRect().top;
    const stageH = stage ? stage.getBoundingClientRect().height : 580;
    const travel = Math.max(240, story.getBoundingClientRect().height - stageH * 0.9);
    window.scrollTo({ top: storyAbsTop - 86 + 0.25 * travel, behavior: 'instant' });
  });
  await page.waitForTimeout(300);
  const revState = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.equal(revState.activeChapter, 1, 'Reverse scroll must return cleanly to Chapter 02');
  report.checks.guidedScrollAndReverse = true;

  // Activate Manual Exploration ("Jelajahi secara manual") + Drag Orbit + Zoom
  await page.evaluate(() => document.querySelector('[data-sw-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('[data-sw-mode-toggle]').click();
  await page.waitForTimeout(200);
  const manualStart = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.equal(manualStart.interactionMode, 'manual');

  const stageBox = await page.locator('[data-sw-stage]').boundingBox();
  await page.mouse.move(stageBox.x + stageBox.width * 0.55, stageBox.y + stageBox.height * 0.42);
  await page.mouse.down();
  await page.mouse.move(stageBox.x + stageBox.width * 0.72, stageBox.y + stageBox.height * 0.32, { steps: 10 });
  await page.mouse.up();
  await page.locator('[data-sw-zoom-in]').click();
  await page.waitForTimeout(250);
  const afterManual = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.notEqual(afterManual.camera.yaw, manualStart.camera.yaw);
  assert.equal(afterManual.cameraOwner, 'manual');
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-manual-mode.png` });

  // Verify scrolling while in manual mode does NOT overwrite manual camera!
  await page.evaluate(() => window.scrollBy({ top: 220, behavior: 'instant' }));
  await page.waitForTimeout(180);
  const manualAfterScroll = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.equal(manualAfterScroll.camera.yaw, afterManual.camera.yaw, 'Scroll must NOT hijack manual camera');

  // Re-center stage, select Hotspot G (Sensor dan AI), preserve across theme toggle
  await page.evaluate(() => document.querySelector('[data-sw-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.locator('[data-sw-nav-hotspot="sensor-and-ai"]').click();
  await page.waitForFunction(() => {
    const s = window.__aetheraScienceWithin?.getState();
    return s && s.activeHotspotId === 'sensor-and-ai' && s.transitionStatus === 'idle';
  }, null, { timeout: 10000 });
  await page.waitForTimeout(180);
  assert.equal(await page.locator('[data-sw-tray-cta]').isVisible(), true);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-hotspot-active.png` });

  const beforeTheme = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  await page.locator('[data-theme-toggle]').click();
  await page.evaluate(() => document.querySelector('[data-sw-stage]')?.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.waitForTimeout(280);
  const afterTheme = await page.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.equal(afterTheme.activeHotspotId, beforeTheme.activeHotspotId);
  assert.equal(afterTheme.interactionMode, 'manual');
  assert(Math.abs(afterTheme.camera.yaw - beforeTheme.camera.yaw) < 0.01);

  // Return to guided ("Kembali ke alur cerita") + Pause
  await page.locator('[data-sw-mode-toggle]').click();
  await page.waitForFunction(() => window.__aetheraScienceWithin?.getState()?.cameraOwner === 'guided', null, { timeout: 6000 });
  await page.locator('[data-sw-pause]').click();
  const p1 = await page.evaluate(() => window.__aetheraScienceWithin.getState().animTime);
  await page.waitForTimeout(260);
  const p2 = await page.evaluate(() => window.__aetheraScienceWithin.getState().animTime);
  assert.equal(p1, p2);
  await page.locator('[data-sw-pause]').click();
  report.checks.manualAndHybrid = true;

  // Protected Product & Simulator regression
  await page.locator('#thermobreath').scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  await page.screenshot({ path: `${QA_DIR}/web-ux-007r-product-regression.png` });
  await page.locator('[data-simulator]').scrollIntoViewIfNeeded();
  await page.locator('#simulator [data-sim-viewport]').waitFor({ state: 'visible', timeout: 8000 });
  assert.equal(await page.locator('details.simulator-fold').count(), 0);
  assert.equal(await page.locator('#technology').isVisible(), true);
  report.checks.protectedSections = true;
  await ctx.close();

  // 2. 6-Viewport Overflow Check
  for (const [w, h] of [[360, 800], [390, 844], [768, 1024], [1024, 768], [1440, 900], [1920, 1080]]) {
    const rCtx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 800 });
    const rPage = await rCtx.newPage();
    rPage.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(`[${w}px] ${m.text()}`); });
    await rPage.goto(URL_BASE, { waitUntil: 'networkidle' });
    await rPage.locator('#the-science-within').scrollIntoViewIfNeeded();
    await rPage.waitForTimeout(420);
    const overflowPx = await rPage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.equal(overflowPx, 0, `Horizontal overflow at ${w}px: ${overflowPx}px`);
    report.viewports[`${w}x${h}`] = { overflowPx };
    if (w === 390) {
      await rPage.screenshot({ path: `${QA_DIR}/web-ux-007r-mobile-390.png` });
    }
    await rCtx.close();
  }

  // 3. Reduced Motion
  const rmCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const rmPage = await rmCtx.newPage();
  await rmPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await rmPage.locator('[data-sw-stage]').scrollIntoViewIfNeeded();
  await rmPage.locator('[data-sw-nav-hotspot="microscopic-world"]').click();
  await rmPage.waitForTimeout(160);
  const rmState = await rmPage.evaluate(() => window.__aetheraScienceWithin.getState());
  assert.equal(rmState.reducedMotion, true);
  assert.equal(rmState.transitionStatus, 'idle');
  await rmPage.screenshot({ path: `${QA_DIR}/web-ux-007r-reduced-motion.png` });
  await rmCtx.close();
  report.checks.reducedMotion = true;

  // 4. WebGL2 Fallback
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
  await fbPage.locator('[data-sw-stage]').scrollIntoViewIfNeeded();
  await fbPage.waitForTimeout(400);
  assert.equal(await fbPage.locator('[data-science-within]').evaluate((el) => el.classList.contains('is-fallback')), true);
  assert.equal(await fbPage.locator('.sw-fallback-art').isVisible(), true);
  await fbPage.locator('[data-sw-nav-hotspot="sensor-and-ai"]').click();
  await fbPage.waitForTimeout(160);
  await fbPage.screenshot({ path: `${QA_DIR}/web-ux-007r-webgl-fallback.png` });
  await fbCtx.close();
  report.checks.webglFallback = true;

  // 5. No-JS Verification
  const njCtx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const njPage = await njCtx.newPage();
  await njPage.goto(URL_BASE, { waitUntil: 'domcontentloaded' });
  assert.equal(await njPage.locator('#problem-title').isVisible(), true);
  assert.equal(await njPage.locator('[data-sw-chapter]').count(), 5);
  assert.equal(await njPage.locator('.sw-noscript-hotspots li').count(), 7);
  await njCtx.close();
  report.checks.noJsReadable = true;

  // 6. Full Hybrid Demo Recording (.webm)
  const vidDir = `${QA_DIR}/_vid_r_tmp`;
  const vCtx = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: vidDir, size: { width: 1280, height: 720 } },
  });
  const vPage = await vCtx.newPage();
  await vPage.goto(URL_BASE, { waitUntil: 'networkidle' });
  await vPage.waitForTimeout(550);
  // Smooth scroll through chapters 01..04
  for (const idx of [0, 1, 2, 3]) {
    await vPage.evaluate((i) => {
      const ch = document.querySelectorAll('[data-sw-chapter]')[i];
      if (ch) window.scrollTo({ top: window.scrollY + ch.getBoundingClientRect().top - window.innerHeight * 0.24, behavior: 'smooth' });
    }, idx);
    await vPage.waitForTimeout(850);
  }
  // Take manual control & drag
  await vPage.locator('[data-sw-mode-toggle]').click();
  const vbox = await vPage.locator('[data-sw-stage]').boundingBox();
  await vPage.mouse.move(vbox.x + vbox.width * 0.55, vbox.y + vbox.height * 0.42);
  await vPage.mouse.down();
  await vPage.mouse.move(vbox.x + vbox.width * 0.72, vbox.y + vbox.height * 0.34, { steps: 12 });
  await vPage.mouse.up();
  await vPage.waitForTimeout(500);
  // Select hotspot G, toggle theme, return to guided, navigate to #thermobreath
  await vPage.locator('[data-sw-nav-hotspot="sensor-and-ai"]').click();
  await vPage.waitForTimeout(950);
  await vPage.locator('[data-theme-toggle]').click();
  await vPage.waitForTimeout(700);
  await vPage.locator('[data-sw-mode-toggle]').click();
  await vPage.waitForTimeout(850);
  await vPage.locator('#thermobreath').scrollIntoViewIfNeeded();
  await vPage.waitForTimeout(650);
  await vCtx.close();

  const vids = await readdir(vidDir);
  if (vids.length > 0) {
    await rename(`${vidDir}/${vids[0]}`, `${QA_DIR}/web-ux-007r-demo.webm`);
  }
  await rm(vidDir, { recursive: true, force: true });

  assert.equal(report.consoleErrors.length, 0, `Console errors: ${report.consoleErrors.join('; ')}`);
  assert.equal(report.pageErrors.length, 0, `Page errors: ${report.pageErrors.join('; ')}`);
  assert.equal(report.badRequests.length, 0, `Bad requests: ${report.badRequests.join('; ')}`);

  await writeFile(`${QA_DIR}/web-ux-007r-qa-report.json`, JSON.stringify(report, null, 2));
  console.log('UX007R_QA_PASS', JSON.stringify(report));
} finally {
  await browser.close();
}
