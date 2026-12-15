import assert from 'node:assert/strict';
import { writeFile, mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const [modulePath, executablePath, origin = 'http://127.0.0.1:4173/'] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(modulePath).href);
const out = process.env.BIO_QA_OUT || 'docs/qa/bio002';
const browser = await chromium.launch({
  executablePath,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
  ],
});
const errors = [],
  passed = [];
const check = (value, message) => {
  assert.ok(value, message);
  passed.push(message);
  console.log('OK', message);
};
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const snap = async (page, name) => {
  await sleep(350);
  await page.screenshot({ path: out + '/' + name + '.png', timeout: 25000 });
};
const scroll = async (page, selector) =>
  page.locator(selector).evaluate((e) => e.scrollIntoView({ behavior: 'instant', block: 'center' }));
const make = async (options = {}) => {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce',
    ...options,
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(16000);
  return page;
};
const hero = '#home [data-anatomy]',
  story = '.bio-stage [data-anatomy]';
async function ready(page, selector = hero) {
  await page.locator(selector + '[data-status=ready]').waitFor();
}
async function fallback() {
  const alternative = await make();
  await alternative.route('**/granuloma.glb', (r) => r.abort());
  await alternative.goto(origin + '#tb-2');
  await ready(alternative, story);
  await alternative.locator(story + ' [data-pin=Pathology]').click();
  await alternative.locator(story + '[data-static-detail] img').waitFor();
  check(
    await alternative.locator(story + ' [data-do=back]').isVisible(),
    'Missing granuloma GLB uses a static cutaway and retains back control',
  );
  await alternative.locator(story + ' [data-do=back]').click();
  await alternative.close();
  for (const scenario of ['offline-glb', 'no-webgl', 'no-js', 'slow', 'context-loss']) {
    const page = await make({ javaScriptEnabled: scenario !== 'no-js' });
    if (scenario === 'no-webgl')
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (type, ...opts) {
          return type.startsWith('webgl') ? null : original.call(this, type, ...opts);
        };
      });
    if (scenario === 'offline-glb') await page.route('**/respiratory.glb', (r) => r.abort());
    if (scenario === 'slow')
      await page.route('**/respiratory.glb', async (r) => {
        await sleep(3600);
        await r.continue();
      });
    await page.goto(origin, { waitUntil: 'domcontentloaded' });
    if (scenario === 'context-loss') {
      await ready(page);
      await page
        .locator(hero + ' canvas')
        .evaluate((c) => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    }
    if (!['no-js', 'slow'].includes(scenario)) await page.locator(hero + '[data-status=fallback]').waitFor();
    await page.locator(hero + ' img').waitFor();
    await page.waitForFunction(() => document.querySelector('#home img').naturalWidth > 0);
    check(
      (await page.locator('#home h1').isVisible()) && (await page.locator('.bio-bridge a').isVisible()),
      scenario + ' poster + CTA',
    );
    if (scenario === 'slow') await ready(page);
    else await snap(page, scenario);
    if (scenario === 'no-js')
      check(
        (await page.locator('[data-chapter]:visible').count()) === 3 &&
          (await page.locator('.bio-stats').isVisible()),
        'Three chapters + statistics without JS',
      );
    await page.close();
  }
}
async function responsive() {
  const page = await make({ hasTouch: true, viewport: { width: 390, height: 844 }, isMobile: true });
  await page.goto(origin);
  await ready(page);
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1024, 768],
    [1366, 768],
    [1440, 900],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await sleep(320);
    if (width <= 1024) await snap(page, 'hero-' + width);
    await scroll(page, '#the-science-within .bio-stage');
    await ready(page, story);
    await page.locator('[data-tab="1"]').tap();
    await sleep(350);
    if (width < 900) await scroll(page, '.bio-stage');
    await snap(page, 'challenge-' + width);
    const delta = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    check(delta === 0, 'Overflow ' + width + 'px = ' + delta);
    if (width === 390) {
      await page.locator('.bio-stage [data-pin=Pathology]').tap();
      await page.locator('.bio-stage [data-do=back]').waitFor();
      await snap(page, 'mobile-detail');
      await page.locator('.bio-stage [data-do=back]').tap();
      const c = await page.locator('.bio-stage canvas').boundingBox();
      const x = c.x + c.width * 0.55,
        y = c.y + c.height * 0.3; // clear of the Tissue hotspot near the lung base
      const session = await page.context().newCDPSession(page);
      const left = () => page.locator('.bio-stage [data-pin=Tissue]').evaluate((e) => e.style.left);
      const prev = await left();
      for (const [type, dx] of [
        ['touchStart', 0],
        ['touchMove', -18],
        ['touchMove', -88],
        ['touchEnd', 0],
      ]) {
        await session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x: x + dx, y }],
        });
      }
      await sleep(250);
      check(prev !== (await left()), 'Touch drag updates 3D anchor');
      await page.locator('[data-tab="0"]').tap();
    }
  }
  await page.close();
}
async function integration() {
  const page = await make({ viewport: { width: 1920, height: 1080 } });
  const click = (s) => page.locator(s).click();
  const heroQ = (s) => page.locator(hero + ' ' + s),
    storyQ = (s) => page.locator(story + ' ' + s);
  const requests = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(origin);
  await ready(page);
  check(await heroQ('[data-do=play]').isVisible(), 'Reduced motion starts paused');
  check(
    !requests.some((s) => /(alveoli|granuloma|mycobacterium|exploded)\.glb/.test(s)),
    'No detail or device on entry',
  );
  await snap(page, 'hero-light');
  await click('[data-theme-toggle]');
  await snap(page, 'hero-dark');
  await page.reload();
  await ready(page);
  check((await page.locator('html').getAttribute('data-theme')) === 'dark', 'Theme persists on reload');
  await click('[data-theme-toggle]');
  await click('[data-explore]');
  await snap(page, 'lung-exploration');
  const x = () => heroQ('[data-pin=Trachea]').evaluate((b) => b.style.left);
  const before = await x();
  await heroQ('canvas').press('ArrowRight');
  await sleep(330);
  check((await x()) !== before, 'Keyboard orbit updates annotation');
  await heroQ('[data-pin=Trachea]').press('Enter');
  await sleep(320);
  check((await heroQ('figcaption').innerText()).includes('tenggorokan'), 'Trachea annotated');
  await heroQ('[data-pin=Bronchi]').click();
  check((await heroQ('figcaption').innerText()).includes('Dua bronkus'), 'Bronchus focus');
  await heroQ('[data-mode=flow]').click();
  await snap(page, 'airflow');
  check(await heroQ('.bio-direction').isVisible(), 'Flow mode shows airflow direction');
  await heroQ('[data-do=reset]').click();
  check((await page.locator(hero).getAttribute('data-mode')) === 'human', 'Camera reset');
  for (const i of [1, 2, 3, 2, 1]) {
    await scroll(page, '#tb-' + i);
    await page.locator('[data-tab="' + (i - 1) + '"][aria-current=step]').waitFor();
    await ready(page, story);
    const mode = await page.locator(story).getAttribute('data-mode');
    check(mode === ['human', 'tb', 'flow'][i - 1], 'Scroll ' + i + ' ' + mode);
    await snap(page, 'chapter-' + i);
  }
  const input = storyQ('input');
  await input.press('Home');
  const image = () => storyQ('canvas').screenshot();
  const outer = await image();
  await input.press('End');
  await sleep(340);
  check(
    (await input.inputValue()) === '100' && !outer.equals(await image()),
    'Transparency changes rendered pixels',
  );
  await snap(page, 'reveal');
  await input.evaluate((el) => {
    el.value = '50';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await click('[data-theme-toggle]');
  await scroll(page, '#tb-1');
  await snap(page, 'transparency');
  check((await input.inputValue()) === '50', 'Theme retains reveal');
  await click('[data-theme-toggle]');
  await click('[data-tab="1"]');
  await storyQ('[data-mode=anatomy]').click();
  await page.mouse.wheel(0, 48);
  await sleep(430);
  check(
    (await page.locator(story).getAttribute('data-mode')) === 'anatomy',
    'Scroll within chapter preserves manual mode',
  );
  await storyQ('[data-do=reset]').click();
  await storyQ('[data-pin=Pathology]').click();
  await storyQ('[data-do=back]').waitFor();
  await snap(page, 'granuloma');
  await storyQ('[data-do=bacillus]').click();
  await page.locator(story + '[data-detail=bacillus]').waitFor();
  await sleep(600);
  await snap(page, 'bacillus');
  await storyQ('[data-do=back]').click();
  await storyQ('[data-pin=Tissue]').click();
  await storyQ('[data-do=back]').waitFor();
  await snap(page, 'tissue');
  check(requests.filter((s) => s.endsWith('alveoli.glb')).length === 1, 'Alveolar asset fetched once');
  check(
    ['granuloma.glb', 'mycobacterium.glb'].every((n) => requests.filter((s) => s.endsWith(n)).length === 1),
    'Granuloma and bacillus assets fetched once each',
  );
  await storyQ('[data-do=back]').click();
  await click('[data-tab="2"]');
  await scroll(page, '.bio-bridge');
  await snap(page, 'transition');
  await click('.bio-bridge a');
  check(page.url().endsWith('#thermobreath'), 'Product CTA');
  await click('[data-explorer] [data-load]');
  await page.waitForFunction(() => document.querySelector('[data-explorer] model-viewer')?.loaded);
  await snap(page, 'product');
  await click('[data-explorer] [data-explode]');
  await page.waitForFunction(() => document.querySelector('[data-explorer] model-viewer').currentTime > 0.85);
  check(true, 'GLB and exploded view');
  await snap(page, 'exploded');
  await page.locator('details[data-component="mos_sensor"] summary').press('Enter');
  await page.waitForFunction(
    () => document.querySelector('[data-explorer]').dataset.selectedComponent === 'mos_sensor',
  );
  check(true, 'MOS component accessible via keyboard list');
  await scroll(page, '#simulator');
  await page.waitForFunction(() => document.querySelector('[data-simulator] model-viewer')?.loaded);
  await scroll(page, '[data-sim-viewport]');
  await click('[data-sim-next]');
  await page.waitForFunction(() => document.querySelector('[data-simulator]').dataset.phase !== 'idle');
  await snap(page, 'simulator');
  await click('[data-sim-reset]');
  check(
    (await page.locator('[data-simulator]').getAttribute('data-phase')) === 'idle',
    '3D simulator step and reset',
  );
  await page.locator('[data-flow-controls] button').last().click();
  check(
    (await page.locator('[data-flow-controls] button').last().getAttribute('aria-pressed')) === 'true',
    'Technology flow',
  );
  await click('.benchmark summary');
  check(await page.locator('.benchmark-chart').isVisible(), 'Research chart');
  for (const id of ['applications', 'progress', 'team', 'faq', 'contact']) {
    await scroll(page, '#' + id);
    check(await page.locator('#' + id).isVisible(), id);
  }
  await click('#navigation a[href="#home"]');
  await ready(page);
  check((await page.locator(hero).getAttribute('data-mode')) === 'human', 'Navigation back to hero');
  await page.close();
}

async function demo() {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 850 },
    recordVideo: { dir: '.internal-review/bio001/video', size: { width: 1280, height: 850 } },
  });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(25000);
  const click = async (s) => {
    await page.locator(s).click();
    await sleep(1300);
  };
  await page.goto(origin);
  await ready(page);
  const marker = () => page.locator(hero + ' [data-pin=Lung_Right]').evaluate((b) => b.style.top);
  const p1 = await marker();
  await sleep(1200);
  check((await marker()) !== p1, 'Breathing moves lung anchor');
  await click('[data-explore]');
  await click(hero + ' [data-mode=flow]');
  const offset = () => page.locator(hero + ' canvas').screenshot();
  const a = await offset();
  await sleep(1250);
  check(!(await offset()).equals(a), 'Airflow particles and breathing animate');
  await click(hero + ' [data-do=pause]');
  const b = await offset();
  await sleep(470);
  check((await offset()).equals(b), 'Pause freezes airflow');
  await click(hero + ' [data-do=play]');
  await scroll(page, '#tb-1');
  await ready(page, story);
  await sleep(700);
  await page.locator(story + ' input').press('End');
  await sleep(1100);
  await click('[data-tab="1"]');
  await click(story + ' [data-pin=Pathology]');
  await sleep(900);
  await click(story + ' [data-do=back]');
  await click('[data-tab="2"]');
  await sleep(1600);
  await scroll(page, '.bio-bridge');
  await sleep(1200);
  const video = page.video();
  await ctx.close();
  await video.saveAs(out + '/unseen-within.webm');
}

async function performanceRun() {
  const samples = [];
  for (const viewport of [
    { width: 1920, height: 1080 },
    { width: 390, height: 844 },
  ]) {
    const page = await make({ viewport, reducedMotion: 'no-preference', hasTouch: viewport.width === 390 });
    await page.addInitScript(() => {
      window.shifts = 0;
      new PerformanceObserver((records) => {
        for (const entry of records.getEntries()) if (!entry.hadRecentInput) window.shifts += entry.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(origin);
    await sleep(2600);
    const sample = await page.evaluate(async () => {
      const start = performance.now();
      let n = 0;
      await new Promise((done) =>
        requestAnimationFrame(function tick(t) {
          n++;
          if (t - start < 2500) requestAnimationFrame(tick);
          else done();
        }),
      );
      const resources = performance.getEntriesByType('resource');
      const gl = document.querySelector('#home canvas');
      return {
        width: innerWidth,
        buffer: [gl.width, gl.height],
        status: gl.closest('figure').dataset.status,
        fpsRAF: (n * 1000) / (performance.now() - start),
        paint: performance.getEntriesByType('paint').map((x) => [x.name, x.startTime]),
        transfer: resources.reduce(
          (s, x) => s + x.transferSize,
          performance.getEntriesByType('navigation')[0].transferSize,
        ),
        glb: resources.filter((x) => x.name.includes('.glb')).map((x) => x.name),
        layoutShiftSum: window.shifts,
      };
    });
    samples.push(sample);
    console.log(JSON.stringify(sample));
    await page.close();
  }
  await writeFile(out + '/after.json', JSON.stringify(samples, null, 2));
}

const suite = process.argv[5] || 'resilience';
await mkdir(out, { recursive: true });
try {
  if (suite === 'integration') await integration();
  else if (suite === 'performance') await performanceRun();
  else if (suite === 'demo') await demo();
  else {
    await responsive();
    await fallback();
  }
  check(!errors.length, 'No page exceptions');
} finally {
  await writeFile(out + '/' + suite + '.json', JSON.stringify({ passed, errors }, null, 2));
  await browser.close();
}
