import assert from 'node:assert/strict';
import { access, readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { renderPage } from '../src/page.mjs';
import { assemblyPoster, model, parts, views } from '../src/product.mjs';
import { site } from '../src/content.mjs';
import { signalFile } from '../src/simulator-section.mjs';

for (const dir of ['src', 'src/hero', 'src/challenge', 'scripts']) {
  const location = new URL(`../${dir}/`, import.meta.url);
  for (const file of (await readdir(location)).filter((name) => name.endsWith('.mjs'))) {
    const path = fileURLToPath(new URL(file, location));
    const check = spawnSync(process.execPath, ['--check', path], { stdio: 'inherit' });
    assert.equal(check.status, 0, `${file} failed syntax validation`);
  }
}

const page = renderPage({ assetRevision: 'check' });
assert(page.includes('data-molecular-hero'), 'Missing Molecular Universe hero');
assert(page.includes('data-science-within'), 'Missing The Science Within Challenge section');
assert(page.includes('Yang tak terlihat, layak dipahami.'), 'Missing headline');
assert(page.includes('Sinyal napas layak diteliti.'), 'Supporting thesis must be preserved');
assert(!page.includes('class="lung-figure"'), 'Old lung-figure illustration card must be removed');
assert(page.includes('https://www.who.int/news-room/fact-sheets/detail/pneumonia'), 'WHO pneumonia reference must be preserved');
assert(page.includes('Visualisasi konseptual anatomi pernapasan, dunia molekuler, dan penelitian respons sensor.'), 'Conceptual disclosure must be present');
assert(!page.includes('class="breath-figure"'), 'Old boxed breath-figure panel must be removed');
assert(!page.includes('id="breath-journey"'), 'Archived #breath-journey must not appear in public HTML');
assert(!page.includes('data-journey-play'), 'Archived journey player controls must not appear in public HTML');
assert(page.includes('id="thermobreath"'), 'Missing #thermobreath explorer section');
assert(page.includes('id="simulator"'), 'Missing #simulator section');
assert(page.includes('Interactive Concept Demonstration — Simulated Data.'));
assert(page.includes('SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.'));
const ids = [...page.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id);
assert.equal(ids.length, new Set(ids).size, 'Duplicate HTML IDs');
for (const [, ref] of page.matchAll(/(?:href="#|aria-controls=")([^"]+)"/g)) {
  assert(ids.includes(ref), `Unresolved internal link or control: ${ref}`);
}
assert.equal((page.match(/<h1\b/g) || []).length, 1);
assert(page.includes('SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.'));
assert(!/akurasi deteksi|terbukti mendeteksi|Pneumonia \d+%/i.test(page));
assert(!site.email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(site.email));
assert.equal(parts.length, 9);
for (const { id, anchor, callout } of parts) {
  assert.equal(anchor?.length, 3, `Missing 3D anchor for ${id}`);
  assert.equal(assemblyPoster.anchors[id]?.length, 2, `Missing poster anchor for ${id}`);
  assert(callout.every((point) => point > 0 && point < 100), `Callout outside poster for ${id}`);
}
for (const { image } of views) await access(new URL(image, new URL('../public/', import.meta.url)));
for (const file of [model.path, model.runtime, assemblyPoster.path, signalFile, 'fonts/manrope.woff2',
  'favicon.svg', 'images/social.webp', '../docs/archive/the-breath-journey/ARCHIVE_MANIFEST.md']) {
  if (file) await access(new URL(file, new URL('../public/', import.meta.url)));
}
console.log('Lint, sintaks modul, dan pemeriksaan konten/aset lulus.');
