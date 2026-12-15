import assert from 'node:assert/strict';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const [modulePath, executablePath, origin = 'http://127.0.0.1:4173/', output = 'docs/qa/web-ux-004'] = process.argv.slice(2);
if (!modulePath) throw new Error('Pass the path to an installed playwright/index.mjs');

const { chromium } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({
  executablePath,
  args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});

const results = { functional: {}, edgeCases: {}, viewports: [], errors: [] };
const signalPath = '/demo/thermobreath-simulated-signals.json';
const glbPath = '/models/thermobreath-exploded.glb';

async function open(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, ...options });
  page.setDefaultTimeout(15000);
  page.on('pageerror', (err) => results.errors.push(`pageerror: ${err.message}`));
  return page;
}

const simState = (page, expected) =>
  page.waitForFunction((val) => document.querySelector('[data-simulator]')?.dataset.state === val, expected, { timeout: 30000 });

const simPhase = (page, expected) =>
  page.waitForFunction((val) => document.querySelector('[data-simulator]')?.dataset.phase === val, expected);

const shot = (page, name) =>
  page.locator('#simulator').screenshot({
    path: `${output}-sim-${name}.png`,
    style: '.topbar { position: static !important; } .skip { visibility: hidden !important; }',
  });

async function inspectDevice(page) {
  return page.evaluate(() => {
    const sim = document.querySelector('[data-simulator]');
    const mv = sim.querySelector('model-viewer');
    const gas = sim.querySelector('[data-sim-gas-path]');
    const elec = sim.querySelector('[data-sim-elec-path]');
    const mos = sim.querySelector('[data-sim-mos-pulse]');
    const front = mv?.model?.materials.find((m) => m.name.startsWith('casing_front__TB_Housing_White'));
    const lcd = mv?.model?.materials.find((m) => m.name.includes('LCD | Simulasi nonklinis'));
    return {
      state: sim.dataset.state,
      phase: sim.dataset.phase,
      deviceKind: sim.dataset.deviceKind,
      cameraMode: sim.dataset.deviceCameraMode,
      mvCount: sim.querySelectorAll('model-viewer').length,
      loaded: Boolean(mv?.loaded),
      currentTime: mv ? Number(mv.currentTime.toFixed(4)) : null,
      orbit: mv ? mv.getAttribute('camera-orbit') : null,
      frontAlphaMode: front?.getAlphaMode?.() ?? null,
      frontAlpha: front ? Number(front.pbrMetallicRoughness.baseColorFactor[3].toFixed(3)) : null,
      hasCanvasLcd: Boolean(lcd?.pbrMetallicRoughness?.baseColorTexture?.texture?.source?.element?.tagName === 'CANVAS'),
      gasVisible: gas ? getComputedStyle(gas).display !== 'none' : false,
      elecVisible: elec ? getComputedStyle(elec).display !== 'none' : false,
      mosVisible: mos ? getComputedStyle(mos).display !== 'none' : false,
      sample: sim.querySelector('[data-sim-readings]')?.dataset.sample ?? null,
      lcdText: sim.querySelector('[data-sim-lcd]')?.textContent ?? null,
      stagePill: sim.querySelector('[data-sim-stage-pill]')?.textContent ?? null,
    };
  });
}

try {
  // 1. Desktop active 3D simulator full lifecycle + 3D button + guided/manual + edge cases
  const page = await open();
  const requests = [];
  page.on('request', (req) => requests.push(new URL(req.url()).pathname));
  await page.goto(new URL('#simulator', origin).href, { waitUntil: 'networkidle' });

  // Lazy loading check
  assert(!requests.some((p) => p.endsWith(signalPath) || p.endsWith('/simulator.mjs') || p.endsWith(glbPath)));
  results.functional.lazyLoad = true;

  const sim = page.locator('[data-simulator]');
  const toggle = sim.locator(':scope > summary');
  await toggle.click();
  await page.waitForFunction(() => {
    const s = document.querySelector('[data-simulator]');
    return s?.dataset.deviceKind === '3d' && s.querySelector('model-viewer')?.loaded === true;
  }, null, { timeout: 20000 });
  await page.waitForTimeout(250);

  const readyInfo = await inspectDevice(page);
  assert.equal(readyInfo.loaded, true);
  assert.equal(readyInfo.hasCanvasLcd, true);
  assert.equal(readyInfo.currentTime, 0);
  assert.equal(readyInfo.frontAlphaMode, 'OPAQUE');
  assert.equal(readyInfo.frontAlpha, 1);
  assert.equal(readyInfo.gasVisible, false);
  await shot(page, 'ready');
  results.functional.ready3dAndCanvasLcd = true;

  // Test 3D physical operation button hotspot & full automatic lifecycle (no blocking screenshots mid-flight)
  const btn3d = sim.locator('[data-sim-3d-button]');
  await btn3d.waitFor({ state: 'visible' });
  await btn3d.click();
  await simState(page, 'initializing');
  results.functional.device3dButton = true;

  await simState(page, 'baseline');
  await page.waitForFunction(() => (document.querySelector('[data-simulator] model-viewer')?.currentTime ?? 0) > 0.35);
  const baseInfo = await inspectDevice(page);
  assert(baseInfo.currentTime > 0.35, `Expected casing open in baseline, got ${baseInfo.currentTime}`);
  assert.equal(baseInfo.frontAlphaMode, 'BLEND');
  assert(baseInfo.frontAlpha < 0.4);
  assert.equal(baseInfo.mosVisible, true);
  results.functional.baselineReveal = true;

  await simState(page, 'exposure');
  await page.waitForFunction(() => Number(document.querySelector('[data-sim-readings]')?.dataset.sample ?? -1) >= 14);
  const expInfo = await inspectDevice(page);
  assert(expInfo.currentTime > 0.4);
  assert.equal(expInfo.gasVisible, true);
  assert.equal(expInfo.elecVisible, true);
  assert.equal(expInfo.mosVisible, true);
  assert(Number(expInfo.sample) >= 10 && Number(expInfo.sample) <= 30);
  results.functional.exposureAirflowAndSync = true;

  await simState(page, 'recovery');
  await page.waitForFunction(() => Number(document.querySelector('[data-sim-readings]')?.dataset.sample ?? -1) >= 34);
  const recInfo = await inspectDevice(page);
  assert.equal(recInfo.gasVisible, false);
  assert.equal(recInfo.mosVisible, true);
  assert(Number(recInfo.sample) >= 31);
  results.functional.recoverySync = true;

  await simState(page, 'completed');
  await page.waitForTimeout(250);
  const doneInfo = await inspectDevice(page);
  assert.equal(doneInfo.currentTime, 0);
  assert.equal(doneInfo.frontAlphaMode, 'OPAQUE');
  assert.equal(doneInfo.frontAlpha, 1);
  assert.equal(doneInfo.gasVisible, false);
  assert.equal(doneInfo.sample, '50');
  assert(await sim.locator('[data-sim-next-actions]').isVisible());
  await shot(page, 'completed');
  results.functional.completedReassembly = true;

  // Manual exploration mode + cutaway + zoom + reset camera (from Completed action)
  await sim.locator('[data-sim-explore-manual]').click();
  assert.equal((await inspectDevice(page)).cameraMode, 'manual');
  await sim.locator('[data-sim-cutaway]').click();
  await page.waitForTimeout(350);
  const manualInfo = await inspectDevice(page);
  assert(manualInfo.currentTime > 0.4);
  assert(manualInfo.frontAlpha < 0.4);
  const beforeZoomRadius = await page.evaluate(() => document.querySelector('[data-simulator] model-viewer').getCameraOrbit().radius);
  await sim.locator('[data-sim-zoom="in"]').click();
  await page.waitForFunction((prev) => document.querySelector('[data-simulator] model-viewer').getCameraOrbit().radius < prev * 0.9, beforeZoomRadius);
  const afterZoomInRadius = await page.evaluate(() => document.querySelector('[data-simulator] model-viewer').getCameraOrbit().radius);
  assert(afterZoomInRadius < beforeZoomRadius, `Expected zoom-in to decrease radius (${afterZoomInRadius} < ${beforeZoomRadius})`);
  await shot(page, 'manual');
  await sim.locator('[data-sim-zoom="out"]').click();
  await page.waitForFunction((prev) => document.querySelector('[data-simulator] model-viewer').getCameraOrbit().radius > prev * 1.1, afterZoomInRadius);
  const afterZoomOutRadius = await page.evaluate(() => document.querySelector('[data-simulator] model-viewer').getCameraOrbit().radius);
  assert(afterZoomOutRadius > afterZoomInRadius, `Expected zoom-out to increase radius (${afterZoomOutRadius} > ${afterZoomInRadius})`);
  await sim.locator('[data-sim-camera-reset]').click();
  await sim.locator('[data-sim-camera-mode]').click();
  assert.equal((await inspectDevice(page)).cameraMode, 'guided');
  results.functional.manualExplorationAndReset = true;

  // Step-mode pass for deterministic phase screenshots (baseline, exposure, recovery, processing)
  await sim.locator('[data-sim-reset]').click();
  await simState(page, 'idle');
  for (const [phase, waitMs] of [['baseline', 500], ['exposure', 500], ['recovery', 500], ['processing', 500]]) {
    await sim.locator('[data-sim-next]').click();
    await simState(page, phase);
    await page.waitForTimeout(waitMs);
    if (phase === 'processing') {
      const procInfo = await inspectDevice(page);
      assert.equal(procInfo.elecVisible, true);
      assert(await sim.locator('[data-sim-results]').isVisible());
      results.functional.processingDigitalView = true;
    }
    await shot(page, phase);
  }

  // Replay pass: pause freeze + mode switch while running, then initializing screenshot
  await sim.locator('[data-sim-reset]').click();
  await simState(page, 'idle');
  await sim.locator('[data-sim-viewport]').scrollIntoViewIfNeeded();
  await sim.locator('[data-sim-primary]').click();
  await page.waitForFunction(() => ['baseline', 'exposure', 'recovery'].includes(document.querySelector('[data-simulator]')?.dataset.state));
  await sim.locator('[data-sim-primary]').click();
  await simState(page, 'paused');
  const pausedA = await inspectDevice(page);
  await page.waitForTimeout(300);
  const pausedB = await inspectDevice(page);
  assert.equal(pausedA.sample, pausedB.sample);
  assert.equal(pausedA.currentTime, pausedB.currentTime);
  results.functional.pauseFreeze = true;

  await sim.locator('[data-sim-camera-mode]').click();
  assert.equal((await inspectDevice(page)).cameraMode, 'manual');
  await sim.locator('[data-sim-primary]').click();
  await page.waitForFunction(() => ['baseline', 'exposure', 'recovery', 'processing', 'completed'].includes(document.querySelector('[data-simulator]')?.dataset.state));
  await sim.locator('[data-sim-camera-mode]').click();
  assert.equal((await inspectDevice(page)).cameraMode, 'guided');
  results.edgeCases.modeSwitchWhileRunning = true;

  await sim.locator('[data-sim-reset]').click();
  await simState(page, 'idle');
  await sim.locator('[data-sim-primary]').click();
  await simState(page, 'initializing');
  await shot(page, 'initializing');

  await sim.locator('[data-sim-reset]').click();
  await simState(page, 'idle');

  // Edge: Rapid Start clicks, Reset during Exposure
  const primary = sim.locator('[data-sim-primary]');
  await primary.evaluate((btn) => { for (let i = 0; i < 6; i++) btn.click(); });
  await simState(page, 'paused');
  results.edgeCases.rapidStartClicks = true;

  await primary.click();
  await simState(page, 'exposure');
  await sim.locator('[data-sim-reset]').click();
  await simState(page, 'idle');
  await page.waitForTimeout(200);
  const afterReset = await inspectDevice(page);
  assert.equal(afterReset.currentTime, 0);
  assert.equal(afterReset.frontAlphaMode, 'OPAQUE');
  assert.equal(afterReset.sample, '-1');
  results.edgeCases.resetDuringExposure = true;

  // Edge: Visibility hidden auto-pause
  await primary.click();
  await simState(page, 'baseline');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await simState(page, 'paused');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  });
  results.edgeCases.visibilityHiddenPause = true;

  // Edge: Close panel while running & reopen cleanly
  await primary.click();
  await simState(page, 'baseline');
  await toggle.click();
  await simState(page, 'paused');
  assert.equal((await inspectDevice(page)).mvCount, 0);
  await toggle.click();
  await page.waitForFunction(() => {
    const s = document.querySelector('[data-simulator]');
    return s?.dataset.deviceKind === '3d' && s.querySelector('model-viewer')?.loaded === true;
  });
  assert.equal((await inspectDevice(page)).mvCount, 1);
  results.edgeCases.closeAndReopen = true;
  await page.close();

  // 2. Fallback (No WebGL) multi-stage visual check
  const fbPage = await open({ viewport: { width: 1280, height: 900 } });
  await fbPage.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : orig.call(this, type, ...args);
    };
  });
  await fbPage.goto(new URL('#simulator', origin).href);
  await fbPage.locator('[data-simulator] > summary').click();
  await fbPage.locator('[data-sim-visual-fallback]').waitFor({ state: 'visible' });
  await fbPage.locator('[data-sim-next]').click();
  await simPhase(fbPage, 'baseline');
  await fbPage.locator('[data-sim-next]').click();
  await simPhase(fbPage, 'exposure');
  await fbPage.locator('[data-sim-visual-fallback] img').evaluate((img) => img.decode());
  assert.match(await fbPage.locator('[data-sim-visual-fallback] img').getAttribute('src'), /thermobreath-inside\.webp/);
  assert(await fbPage.locator('[data-sim-fb-gas]').isVisible());
  await shot(fbPage, 'fallback');
  results.functional.noWebglMultiStageFallback = true;
  await fbPage.close();

  // 3. GLB 404 fallback edge case
  const glbErrPage = await open();
  await glbErrPage.route(`**${glbPath}`, (route) => route.fulfill({ status: 404, body: '' }));
  await glbErrPage.goto(new URL('#simulator', origin).href);
  await glbErrPage.locator('[data-simulator] > summary').click();
  await glbErrPage.locator('[data-sim-visual-fallback]').waitFor({ state: 'visible' });
  assert.equal((await inspectDevice(glbErrPage)).deviceKind, 'fallback');
  results.edgeCases.glb404Fallback = true;
  await glbErrPage.close();

  // 4. Mobile & reduced-motion check
  const mobile = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await mobile.goto(new URL('#simulator', origin).href);
  await mobile.locator('[data-simulator] > summary').tap();
  await mobile.waitForFunction(() => {
    const s = document.querySelector('[data-simulator]');
    return s?.dataset.deviceKind === '3d' && s.querySelector('model-viewer')?.loaded === true;
  }, null, { timeout: 20000 });
  await mobile.locator('[data-sim-next]').tap();
  await simPhase(mobile, 'baseline');
  await mobile.locator('[data-sim-next]').tap();
  await simPhase(mobile, 'exposure');
  await mobile.locator('[data-sim-viewport]').scrollIntoViewIfNeeded();
  await mobile.waitForFunction(() => (document.querySelector('[data-simulator] model-viewer')?.currentTime ?? 0) > 0.4);
  await mobile.waitForTimeout(550);
  await shot(mobile, 'mobile');
  results.functional.mobileAndReducedMotion = true;
  await mobile.close();

  // 5. No-JavaScript progressive fallback check
  const noJs = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  await noJs.goto(new URL('#simulator', origin).href);
  await noJs.locator('[data-simulator] > summary').click();
  assert(await noJs.locator('[data-sim-fallback]').isVisible());
  assert(!(await noJs.locator('[data-sim-primary]').isVisible()));
  results.functional.noJavaScriptFallback = true;
  await noJs.close();

  // 6. Responsive layout 360..1920
  for (const [width, height] of [[360, 800], [390, 844], [768, 940], [1024, 900], [1440, 960], [1920, 1080]]) {
    const vp = await open({ viewport: { width, height }, reducedMotion: 'reduce' });
    await vp.goto(new URL('#simulator', origin).href);
    await vp.locator('[data-simulator] > summary').click();
    await vp.locator('[data-sim-primary]').waitFor();
    const geom = await vp.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      cols: getComputedStyle(document.querySelector('.sim-grid')).gridTemplateColumns.split(' ').length,
    }));
    assert.equal(geom.scrollWidth, geom.innerWidth, `Overflow at ${width}px`);
    results.viewports.push({ width, overflow: 0, columns: geom.cols });
    await vp.close();
  }

  // 6. Live demonstration video recording
  const videoTempDir = 'docs/qa/.video-tmp';
  await rm(videoTempDir, { recursive: true, force: true });
  await mkdir(videoTempDir, { recursive: true });
  const recContext = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    recordVideo: { dir: videoTempDir, size: { width: 1280, height: 820 } },
  });
  const recPage = await recContext.newPage();
  await recPage.goto(new URL('#simulator', origin).href, { waitUntil: 'networkidle' });
  await recPage.locator('[data-simulator] > summary').click();
  await recPage.waitForFunction(() => {
    const s = document.querySelector('[data-simulator]');
    return s?.dataset.deviceKind === '3d' && s.querySelector('model-viewer')?.loaded === true;
  }, null, { timeout: 20000 });
  await recPage.locator('#simulator').scrollIntoViewIfNeeded();
  await recPage.waitForTimeout(700);
  await recPage.locator('[data-sim-3d-button]').click();
  await simState(recPage, 'completed');
  await recPage.waitForTimeout(900);
  await recPage.locator('[data-sim-explore-manual]').click();
  await recPage.locator('[data-sim-cutaway]').click();
  await recPage.waitForTimeout(600);
  const box = await recPage.locator('[data-sim-viewport]').boundingBox();
  await recPage.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.5);
  await recPage.mouse.down();
  await recPage.mouse.move(box.x + box.width * 0.72, box.y + box.height * 0.45, { steps: 16 });
  await recPage.mouse.up();
  await recPage.waitForTimeout(700);
  const videoPath = await recPage.video().path();
  await recContext.close();
  await copyFile(videoPath, `${output}-simulator-demo.webm`);
  await rm(videoTempDir, { recursive: true, force: true });
  results.functional.videoRecorded = `${output}-simulator-demo.webm`;

  assert.deepEqual(results.errors, []);
  await writeFile(`${output}-simulator-3d-results.json`, JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(results, null, 2));
} finally {
  await browser.close();
}
