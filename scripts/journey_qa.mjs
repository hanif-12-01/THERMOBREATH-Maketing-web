import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const [modulePath, executablePath, origin = 'http://127.0.0.1:4173/', output = 'docs/qa/journey', build = 'video'] = process.argv.slice(2);
if (!modulePath) throw new Error('Pass the path to an installed playwright/index.mjs');
assert(['video', 'poster'].includes(build), 'Build variant must be video or poster');
const { chromium } = await import(pathToFileURL(modulePath).href);
const browser = await chromium.launch({ executablePath });
const mediaPath = '/journey/animatic.mp4';
const captionPath = '/journey/captions-id.vtt';
const chapterNames = [
  'Konsultasi', 'Mengenal perangkat', 'Pengambilan sampel',
  'Inside THERMOBREATH', 'Signal & AI', 'Aethera Vision',
];
const chapterTimes = [0, 9, 18, 27, 36, 45];
const results = { build, viewports: [], consoleErrors: [] };

async function open(options = {}, missingMediaGate) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(10000);
  const requests = [];
  page.on('request', (request) => requests.push(new URL(request.url()).pathname));
  page.on('pageerror', (error) => results.consoleErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (missingMediaGate && new URL(message.location().url, origin).pathname.endsWith(mediaPath)) return;
    results.consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    const path = new URL(response.url()).pathname;
    if (response.status() >= 400 && response.url().startsWith(origin)
        && !(missingMediaGate && path.endsWith(mediaPath))) {
      results.consoleErrors.push(`${response.status()} ${path}`);
    }
  });
  if (missingMediaGate) {
    await page.route((url) => url.pathname.endsWith(mediaPath), async (route) => {
      await missingMediaGate;
      await route.fulfill({ status: 404, body: '' });
    });
  }
  await page.goto(origin);
  const section = page.locator('#breath-journey');
  await section.waitFor();
  return {
    page, section, requests,
    video: section.locator('[data-journey-video]'),
    play: section.locator('[data-journey-play]'),
    chapters: section.locator('[data-journey-seek]'),
  };
}

async function checkChapterText(section) {
  const text = await section.innerText();
  for (const name of chapterNames) assert(text.toLowerCase().includes(name.toLowerCase()), name);
}

function waitForVideo(page, state) {
  return page.waitForFunction(({ min = 0, max = Infinity, paused }) => {
    const element = document.querySelector('[data-journey-video]');
    return element?.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA && !element.seeking
      && element.currentTime >= min && element.currentTime < max
      && (paused === undefined || element.paused === paused);
  }, state);
}

try {
  for (const width of [360, 390, 768, 895, 896, 1024, 1440]) {
    const mobile = width < 600;
    const height = mobile ? 844 : 960;
    const { page, section, requests, play, chapters, video } = await open({
      viewport: { width, height }, hasTouch: mobile, isMobile: mobile, reducedMotion: 'reduce',
    });
    await section.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await section.getByRole('heading', { level: 2 }).count(), 1);
    assert.equal(await play.isVisible(), build === 'video');
    assert.equal(await chapters.count(), build === 'video' ? 6 : 0);
    assert.equal(await video.count(), build === 'video' ? 1 : 0);
    await checkChapterText(section);
    if (build === 'video') {
      assert.deepEqual(await chapters.evaluateAll((buttons) => buttons.map((button) => Number(button.dataset.journeySeek))), chapterTimes);
    }
    assert(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches));
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    assert(overflow <= 0, `${width}px viewport overflows by ${overflow}px`);
    const mediaBeforeIntent = requests.filter((path) => /\.(mp4|webm|glb|gltf|vtt)$/i.test(path));
    assert.deepEqual(mediaBeforeIntent, []);
    const posterReady = await section.evaluate(async (element) => {
      await Promise.all([...element.querySelectorAll('img')].map((image) => image.decode().catch(() => {})));
      return [...element.querySelectorAll('img')].some((image) => image.naturalWidth > 0);
    });
    assert(posterReady, 'Storyboard imagery must load in the idle preview');
    if (width === 1440 || width === 390) {
      await section.screenshot({
        path: `${output}-${mobile ? 'mobile' : 'desktop'}.png`,
        animations: 'disabled',
        style: '.topbar, .skip { visibility: hidden; }',
      });
    }
    if (width === 895 || width === 896) {
      const nav = page.getByRole('navigation', { name: 'Navigasi utama' });
      const menu = page.locator('[data-menu]');
      assert.equal(await menu.isVisible(), width === 895);
      if (width === 895) {
        assert(!await nav.isVisible());
        await menu.click();
        assert(await nav.isVisible());
      }
      const film = nav.locator('a[href="#breath-journey"]');
      const box = await film.boundingBox();
      assert(box && box.x >= 0 && box.x + box.width <= width, 'Film link must fit in the navigation');
      await film.click();
      await page.waitForURL('**/#breath-journey');
      if (width === 895) assert(!await nav.isVisible());
    }
    if (width === 390 && build === 'video') {
      await chapters.nth(3).tap();
      await waitForVideo(page, { min: 26.5, max: 30 });
      results.mobileChapterTap = 'PASS';
    }
    results.viewports.push({ width, height, overflow, mediaBeforeIntent, posterReady });
    await page.close();
  }

  if (build === 'video') await checkVideo();

  const staticPreview = await open({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await checkChapterText(staticPreview.section);
  assert(await staticPreview.section.getByRole('link', { name: /Jelajahi Isi THERMOBREATH/i }).isVisible());
  assert(!await staticPreview.play.isVisible());
  assert.equal(await staticPreview.chapters.filter({ visible: true }).count(), 0);
  assert(!staticPreview.requests.some((path) => path.endsWith(mediaPath)));
  results.noJavaScript = 'PASS';
  await staticPreview.page.close();

  assert.deepEqual(results.consoleErrors, []);
  const json = JSON.stringify(results, null, 2) + '\n';
  await writeFile(`${output}-results.json`, json);
  console.log(json);
} finally {
  await browser.close();
}

async function checkVideo() {
  const { page, section, requests, video, play, chapters } = await open();
  await play.focus();
  const startedAt = performance.now();
  await page.keyboard.press('Enter');
  await waitForVideo(page, { min: .2, paused: false });
  const firstPlayMs = Math.round(performance.now() - startedAt);
  assert(await video.evaluate((element) => element === document.activeElement));
  assert(requests.some((path) => path.endsWith(mediaPath)));
  assert(!requests.some((path) => path.endsWith('.glb')), 'Playing the video must not load the 3D model');
  const capabilities = await video.evaluate((element) => ({
    controls: element.controls, autoplay: element.autoplay, duration: element.duration,
    inline: element.playsInline, fullscreen: document.fullscreenEnabled && typeof element.requestFullscreen === 'function',
  }));
  assert(capabilities.controls && capabilities.inline && capabilities.fullscreen && !capabilities.autoplay);
  assert(Math.abs(capabilities.duration - 54) < 1, `Unexpected duration ${capabilities.duration}`);

  await video.focus();
  await page.keyboard.press('Space');
  await waitForVideo(page, { paused: true });
  await page.keyboard.press('Space');
  await waitForVideo(page, { paused: false });
  const chapterChecks = [];
  for (const [index, time] of chapterTimes.entries()) {
    const chapter = chapters.nth(index);
    if (index === 3) await chapter.press('Enter');
    else await chapter.click();
    await waitForVideo(page, { min: time - .4, max: time + 2 });
    assert.equal(await chapter.getAttribute('aria-current'), 'step');
    chapterChecks.push(await video.evaluate((element) => Number(element.currentTime.toFixed(3))));
  }
  const track = video.locator('track[srclang="id"]');
  assert(new URL(await track.getAttribute('src'), origin).pathname.endsWith(captionPath));
  await video.evaluate((element) => { element.textTracks[0].mode = 'showing'; });
  await page.waitForFunction(() => document.querySelector('[data-journey-video]')?.textTracks[0]?.cues?.length >= 6);
  const cues = await video.evaluate((element) => [...element.textTracks[0].cues].map((cue) => [cue.startTime, cue.endTime]));
  assert(requests.some((path) => path.endsWith(captionPath)));
  assert(cues.every(([start, end], index) => start >= 0 && end > start && end <= 54 && (!index || start >= cues[index - 1][1])));
  assert(cues.every(([start, end]) => Math.floor(start / 9) === Math.floor((end - .001) / 9)));
  await video.dblclick();
  await page.waitForFunction(() => document.fullscreenElement?.matches('[data-journey-video]'));
  await page.evaluate(() => document.exitFullscreen());
  await video.evaluate(async (element) => {
    element.currentTime = element.duration - .3;
    await element.play();
  });
  await page.waitForFunction(() => document.querySelector('[data-journey-video]')?.ended);
  await video.focus();
  await page.keyboard.press('Space');
  await waitForVideo(page, { max: 2, paused: false });
  const explorer = section.getByRole('link', { name: /Jelajahi Isi THERMOBREATH/i });
  assert.equal(await explorer.getAttribute('href'), '#thermobreath');
  await explorer.click();
  await page.waitForURL('**/#thermobreath');
  assert.equal(await page.locator('#thermobreath').count(), 1);
  assert.equal(await page.locator('#technology').count(), 1);
  results.player = {
    ...capabilities, firstPlayMs, keyboardPlayPauseResume: 'PASS', keyboardChapterSeek: 'PASS', chapterChecks,
    captionCueCount: cues.length, fullscreenPlayback: 'PASS', keyboardReplay: 'PASS', explorerAnchor: 'PASS',
  };
  await page.close();

  const missingResponse = Promise.withResolvers();
  const missing = await open({}, missingResponse.promise);
  await missing.play.click();
  try {
    await missing.section.getByRole('status').filter({ hasText: /Memuat animatic/i }).waitFor();
    results.loadingStatus = 'PASS';
  } finally {
    missingResponse.resolve();
  }
  const error = missing.section.locator('[data-journey-error]');
  await error.waitFor();
  assert(await error.evaluate((element) => element === document.activeElement));
  await checkChapterText(missing.section);
  assert(await missing.section.getByRole('link', { name: /Jelajahi Isi THERMOBREATH/i }).isVisible());
  assert.equal(await missing.chapters.filter({ visible: true }).count(), 0);
  results.missingMedia = 'PASS';
  await missing.page.close();
}
