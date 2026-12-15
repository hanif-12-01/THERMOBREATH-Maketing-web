import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const [modulePath, executablePath, origin = 'http://127.0.0.1:4173/', output = 'docs/qa/web-ux-003', scope = 'all'] =
  process.argv.slice(2);
if (!modulePath) throw new Error('Pass the path to an installed playwright/index.mjs');
const { chromium } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({ executablePath, args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
const results = { errors: [] };
const core = '#breath-art .breath-core';

async function open(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 }, ...options });
  page.on('pageerror', (error) => results.errors.push(error.message));
  return page;
}

async function hero() {
  const page = await open();
  await page.goto(origin);
  const figure = page.locator('[data-breath]');
  const art = page.locator('[data-breath-stage]');
  const trigger = figure.getByRole('button', { name: 'Ubah napas jadi sinyal' });
  await trigger.waitFor();
  const box = await art.boundingBox();
  const x = box.x + box.width * .4;
  const y = box.y + box.height * .57;
  const rest = await page.locator(core).getAttribute('d');
  const waitPath = (predicate) => page.waitForFunction(
    ([selector, path, same]) => (document.querySelector(selector).getAttribute('d') === path) === same,
    [core, rest, predicate],
  );
  await page.mouse.move(x, y);
  await waitPath(false);
  await page.mouse.move(4, 100);
  await waitPath(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  assert.equal(await figure.getAttribute('data-holding'), '');
  await page.waitForFunction(() => +document.querySelector('[data-breath-pulse]').getAttribute('opacity') > .1);
  await page.screenshot({ path: `${output}-hero-hold.png` });
  await page.mouse.up();
  assert.equal(await figure.getAttribute('data-holding'), null);
  assert.equal(await trigger.getAttribute('aria-pressed'), 'false');
  await page.mouse.move(4, 100);
  await waitPath(true);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await page.mouse.up();
  assert.equal(await figure.getAttribute('data-holding'), null);
  assert.equal(await trigger.getAttribute('aria-pressed'), 'false');
  await trigger.focus();
  await page.keyboard.press('Space');
  assert.equal(await trigger.getAttribute('aria-pressed'), 'true');
  await page.keyboard.press('Enter');
  assert.equal(await trigger.getAttribute('aria-pressed'), 'false');
  await page.mouse.move(4, 100);
  await waitPath(true);
  await page.screenshot({ path: `${output}-hero-after.png` });
  await page.goto(new URL('#technology', origin).href);
  await page.waitForFunction(() => document.querySelector('#navigation a[href="#technology"]').getAttribute('aria-current') === 'location');
  await page.close();

  const mobile = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await mobile.goto(origin);
  await mobile.locator('[data-breath-stage]').tap();
  assert.equal(await mobile.locator('.breath-trigger').getAttribute('aria-pressed'), 'true');
  await mobile.locator('.breath-trigger').tap();
  assert.equal(await mobile.locator('.breath-trigger').getAttribute('aria-pressed'), 'false');
  const mobileStage = mobile.locator('[data-breath-stage]');
  const cdp = await mobile.context().newCDPSession(mobile);
  const point = await mobileStage.boundingBox();
  const touch = [{ x: point.x + 95, y: point.y + 80 }];
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touch });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: touch[0].x, y: touch[0].y - 110 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await mobile.waitForFunction(() => scrollY > 0 && !document.querySelector('[data-breath]').hasAttribute('data-holding'));
  await mobile.close();
  results.hero = { pointerReturn: true, pressAndHold: true, blur: true, keyboard: true, tap: true, swipeY: true, activeNavigation: true };
}

async function tour() {
  const page = await open();
  await page.goto(new URL('#thermobreath', origin).href);
  const explorer = page.locator('[data-explorer]');
  const model = page.locator('model-viewer');
  const load = page.locator('[data-tour-3d]');
  await load.waitFor();
  const scrollChapter = (index, part = .4) => page.locator(`[data-tour-chapter="${index}"]`).evaluate((step, part) => {
    const box = step.getBoundingClientRect();
    scrollTo({ top: scrollY + box.top + box.height * part - innerHeight * .51, behavior: 'instant' });
  }, part);
  const chapterIs = (index) => page.waitForFunction((index) =>
    document.querySelector('[data-explorer]').dataset.tourActiveChapter === String(index), index);
  await scrollChapter(0);
  await chapterIs(0);
  assert.equal(await model.count(), 0);
  await page.locator('[data-poster]').evaluate((node) => node.decode());
  await page.screenshot({ path: `${output}-product-reveal.png` });
  await scrollChapter(1);
  await chapterIs(1);
  assert(await page.locator('[data-inside-visual]').isVisible());
  await page.locator('[data-inside-visual] img').evaluate((node) => node.decode());
  await page.screenshot({ path: `${output}-product-poster.png` });

  await load.click();
  await page.waitForFunction(() => document.querySelector('model-viewer')?.loaded, null, { timeout: 18000 });
  await scrollChapter(0);
  await chapterIs(0);
  const exterior = await model.getAttribute('camera-orbit');
  await scrollChapter(1, .58);
  await chapterIs(1);
  await page.waitForFunction(() => +document.getElementById('explosion-progress').value > 40);
  assert.notEqual(await model.getAttribute('camera-orbit'), exterior);
  await scrollChapter(2);
  await chapterIs(2);
  await page.waitForFunction(() => document.querySelector('[data-explorer]').dataset.selectedComponent === 'sensor_chamber');
  assert.equal(await page.locator('#explosion-progress').inputValue(), '100');
  await page.screenshot({ path: `${output}-product-internal.png` });
  await scrollChapter(3);
  await chapterIs(3);
  assert.equal(await explorer.getAttribute('data-selected-component'), 'microcontroller');
  await scrollChapter(0);
  await chapterIs(0);
  assert.equal(await page.locator('#explosion-progress').inputValue(), '0');

  await page.getByRole('button', { name: 'Perbesar model', exact: true }).click();
  assert.equal(await explorer.getAttribute('data-tour-mode'), 'manual');
  const manualOrbit = await model.getAttribute('camera-orbit');
  await scrollChapter(2);
  await page.waitForFunction(() => Math.abs(document.querySelector('[data-tour-chapter="2"]').getBoundingClientRect().top - innerHeight * .51) < 140);
  assert.equal(await model.getAttribute('camera-orbit'), manualOrbit);
  await page.getByRole('button', { name: 'Reset Kamera', exact: true }).click();
  await page.locator('#component-sensor_chamber summary').click();
  await page.waitForFunction(() => +document.getElementById('explosion-progress').value === 100);
  assert.equal(await explorer.getAttribute('data-selected-component'), 'sensor_chamber');
  await page.getByRole('button', { name: 'Kembali ke tur', exact: true }).click();
  assert.equal(await explorer.getAttribute('data-tour-mode'), 'guided');
  await page.close();

  const mobile = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await mobile.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type.startsWith('webgl') ? null : getContext.call(this, type, ...args);
    };
  });
  await mobile.goto(new URL('#thermobreath', origin).href);
  await mobile.locator('[data-tour-select="2"]').tap();
  await mobile.locator('[data-inside-visual]').waitFor();
  assert.equal(await mobile.locator('[data-explorer]').getAttribute('data-selected-component'), 'sensor_chamber');
  assert.equal(await mobile.locator('.explorer .stage').evaluate((stage) => getComputedStyle(stage).position), 'static');
  await mobile.locator('[data-tour-3d]').tap();
  await mobile.getByText(/Model 3D tidak tersedia di sesi ini/).waitFor();
  assert(await mobile.locator('[data-inside-visual]').isVisible());
  await mobile.locator('.explorer .stage').screenshot({ path: `${output}-product-fallback.png` });
  await mobile.close();
  results.tour = { scrollForward: true, scrollReverse: true, animatedAssembly: true, singleViewer: true,
    manualTakeover: true, manualResetAndSelection: true, rejoin: true, mobileAndReducedMotion: true, noWebGL: true };
}

async function simulate() {
  const page = await open();
  const signalPath = '/demo/thermobreath-simulated-signals.json';
  const requested = [];
  page.on('request', (request) => requested.push(new URL(request.url()).pathname));
  await page.goto(new URL('#simulator', origin).href);
  const simulator = page.locator('[data-simulator]');
  const toggle = simulator.locator(':scope > summary');
  const primary = simulator.locator('[data-sim-primary]');
  const next = simulator.locator('[data-sim-next]');
  const lcd = simulator.locator('[data-sim-lcd]');
  const readings = simulator.locator('[data-sim-readings]');
  const state = (name, p = page) => p.waitForFunction((expected) => document.querySelector('[data-simulator]').dataset.state === expected, name);
  await toggle.waitFor();
  assert(!requested.some((path) => path.endsWith(signalPath) || path.endsWith('/simulator.mjs') || path.endsWith('.glb')));
  await toggle.focus();
  await page.keyboard.press('Enter');
  await primary.waitFor();
  assert(requested.some((path) => path.endsWith(signalPath)));
  const shot = (name, target = page) => target.locator('#simulator').screenshot({
    path: `${output}-sim-${name}.png`,
    style: '.topbar { position: static !important; } .skip { visibility: hidden !important; }',
  });
  await shot('ready');
  const firstTrace = simulator.locator('[data-sim-trace="0"]');
  assert.equal(await firstTrace.getAttribute('d'), '');
  for (const [phase, label, index] of [['baseline', 'Baseline', '9'], ['exposure', 'Exposure', '30'], ['recovery', 'Recovery', '50']]) {
    await next.click();
    await state(phase);
    assert.equal(await lcd.textContent(), label);
    assert.equal(await readings.getAttribute('data-sample'), index);
    const trace = await firstTrace.getAttribute('d');
    assert.equal(trace.match(/[ML]/g).length, Number(index) + 1);
    assert.equal(await simulator.locator('.sim-airflow').evaluate((path) => getComputedStyle(path).visibility),
      phase === 'exposure' ? 'visible' : 'hidden');
    await shot(phase);
  }
  await next.click();
  await state('processing');
  await next.click();
  await state('completed');
  assert.equal(await lcd.textContent(), 'Simulasi selesai');
  assert.equal(await simulator.locator('[data-sim-percent]').textContent(), '100%');
  const table = simulator.locator('.sim-features');
  await table.locator('summary').click();
  assert.deepEqual(await table.getByRole('row', { name: /Waktu pemulihan t90/ }).locator('td').allTextContents(), ['18', 'Tidak tersedia']);
  await simulator.getByRole('button', { name: 'Respons relatif', exact: true }).click();
  assert.match(await simulator.locator('[data-sim-chart-title]').textContent(), /ΔR\/R₀/);
  await shot('completed');
  await primary.click();
  await state('initializing');
  assert.equal(await firstTrace.getAttribute('d'), '');
  await state('baseline');
  await primary.click();
  await state('paused');
  const paused = await readings.getAttribute('data-sample');
  await page.waitForTimeout(250);
  assert.equal(await readings.getAttribute('data-sample'), paused);
  await primary.click();
  await state('baseline');
  await state('exposure');
  await page.evaluate(() => document.getElementById('team').scrollIntoView({ behavior: 'instant' }));
  await state('paused');
  assert.match(await lcd.textContent(), /Dijeda · Exposure/);
  await primary.click();
  await state('exposure');
  await state('recovery');
  await state('completed');
  assert.equal(await readings.getAttribute('data-sample'), '50');
  const reset = simulator.getByRole('button', { name: 'Reset', exact: true });
  await reset.click();
  await state('idle');
  assert.equal(await firstTrace.getAttribute('d'), '');
  assert.equal(await simulator.locator('[data-sim-percent]').textContent(), '0%');
  await primary.evaluate((button) => { for (let i = 0; i < 8; i++) button.click(); });
  await state('paused');
  await primary.click();
  await state('initializing');
  await toggle.click();
  await state('paused');
  await page.close();

  const mobile = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
  await mobile.goto(new URL('#simulator', origin).href);
  await mobile.locator('[data-simulator] > summary').tap();
  const mobilePrimary = mobile.locator('[data-sim-primary]');
  await mobilePrimary.tap();
  await state('exposure', mobile);
  assert.equal(await mobile.locator('.sim-airflow').evaluate((path) => getComputedStyle(path).animationName), 'none');
  await mobilePrimary.tap();
  await state('paused', mobile);
  await shot('mobile', mobile);
  await mobile.close();

  const unavailable = await open({ reducedMotion: 'reduce' });
  let attempts = 0;
  await unavailable.route((url) => url.pathname.endsWith(signalPath), async (route) => {
    attempts++;
    if (attempts === 1) await route.fulfill({ status: 404 });
    else if (attempts === 2) await route.fulfill({ json: { samples: [] } });
    else await route.continue();
  });
  await unavailable.goto(new URL('#simulator', origin).href);
  await unavailable.locator('[data-simulator] > summary').click();
  await state('error', unavailable);
  assert(await unavailable.locator('[data-sim-fallback]').isVisible());
  await unavailable.getByRole('button', { name: 'Coba muat ulang', exact: true }).click();
  await state('error', unavailable);
  assert(await unavailable.locator('[data-sim-fallback]').isVisible());
  await unavailable.getByRole('button', { name: 'Coba muat ulang', exact: true }).click();
  await state('idle', unavailable);
  assert(await unavailable.locator('[data-sim-primary]').isVisible());
  await unavailable.close();

  const noScript = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await noScript.goto(new URL('#simulator', origin).href);
  await noScript.locator('[data-simulator] > summary').click();
  assert(await noScript.locator('[data-sim-fallback]').isVisible());
  assert(!(await noScript.locator('[data-sim-primary]').isVisible()));
  await noScript.close();
  results.simulator = { lazy: true, phaseStepsAndChart: true, playbackAndState: true, pauseResume: true, replayReset: true,
    rapidClicks: true, offscreenPause: true, closePause: true, sourceFeatures: true, mobileReducedMotion: true,
    missingAndInvalidData: true, retry: true, noScript: true };
}

async function responsive() {
  results.viewports = [];
  for (const [width, height] of [[360, 800], [390, 844], [768, 940], [1024, 900], [1440, 960], [1920, 1080]]) {
    const page = await open({ viewport: { width, height }, reducedMotion: 'reduce' });
    await page.goto(new URL('#simulator', origin).href);
    await page.locator('[data-simulator] > summary').click();
    const next = page.locator('[data-sim-next]');
    await next.waitFor();
    for (let count = 0; count < 5; count++) await next.click();
    await page.locator('.sim-features summary').click();
    const geometry = await page.evaluate(() => ({
      width: innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      controls: [...document.querySelectorAll('.sim-controls button')].map((button) => button.getBoundingClientRect().height),
      columns: getComputedStyle(document.querySelector('.sim-grid')).gridTemplateColumns.split(' ').length,
    }));
    assert.equal(geometry.scrollWidth, width);
    assert(geometry.controls.every((height) => height >= 44));
    assert.equal(geometry.columns, width <= 760 ? 1 : 2);
    results.viewports.push({ width, overflow: geometry.scrollWidth - width, touchTargets: 'PASS', columns: geometry.columns });
    await page.close();
  }
}

try {
  if (scope === 'hero' || scope === 'all') await hero();
  if (scope === 'tour' || scope === 'all') await tour();
  if (scope === 'simulator' || scope === 'all') await simulate();
  if (scope === 'responsive' || scope === 'all') await responsive();
  assert.deepEqual(results.errors, []);
  await writeFile(`${output}-living-results.json`, JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(results));
} finally {
  await browser.close();
}
