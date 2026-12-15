import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { decode, projection } from '../src/biomedical/anatomy.mjs';
import { chapters, indicators } from '../src/biomedical/threat.mjs';
import { annotations } from '../src/biomedical/markup.mjs';
import { renderPage } from '../src/page.mjs';
const data = async (path) => readFile(new URL('../public/biomedical/' + path, import.meta.url));
const manifest = JSON.parse(await data('manifest.json'));
const models = {};
for (const name of ['respiratory.glb', 'tissue.glb']) {
  const buf = await data(name);
  models[name] = decode(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  test('GLB integrity, indices and mesh counts ' + name, () => {
    assert.equal(createHash('sha256').update(buf).digest('hex'), manifest[name].sha256);
    const { meshes } = models[name];
    for (const { name: key, position, normal, index } of meshes) {
      assert(position.every(Number.isFinite) && normal.every(Number.isFinite));
      assert(index.every((i) => i < position.length / 3));
      assert.equal(index.length / 3, manifest[name].meshes[key]);
    }
    assert.equal(meshes.length, Object.keys(manifest[name].meshes).length);
  });
}
test('Five independent lobes, distinct roots, one anchor per annotation', () => {
  const { meshes, anchors } = models['respiratory.glb'];
  for (const [side, count] of [
    ['Right', 3],
    ['Left', 2],
  ]) {
    assert.equal(meshes.filter((m) => m.name.startsWith('Lung_' + side)).length, count);
    assert(meshes.some((m) => m.name === 'Bronchus_' + side));
  }
  for (const key of Object.keys(annotations)) assert.equal(anchors[key].length, 3);
  assert.throws(() => decode(new ArrayBuffer(28)));
});
test('Both continuous routes share the mouth, trachea and carina then diverge', async () => {
  const [right, left] = JSON.parse(await data('airflow.json'));
  assert.deepEqual(right.slice(0, 13), left.slice(0, 13));
  assert(right.at(-1)[0] < 0 && left.at(-1)[0] > 0);
  assert(right[0][2] > right[2][2] && right[2][1] > right.at(-1)[1]);
});
test('DOM anchors track orthographic camera when yaw changes', () => {
  const args = { pitch: 0, height: 4, center: 0, aspect: 1 };
  assert.deepEqual(projection({ ...args, yaw: 0 }).project([1, 1, 0]), [75, 25]);
  assert.deepEqual(projection({ ...args, yaw: -Math.PI / 2 }).project([0, 0, 1]), [25, 50]);
});
test('Static claims, sources and navigation are preserved', () => {
  const page = renderPage();
  assert.equal(chapters.length, 3);
  assert.equal(indicators.length, 2);
  assert.equal(indicators[0].value, 1060000);
  assert.equal(indicators[1].value, 860814);
  assert(page.includes(indicators[0].table));
  for (const i of indicators) {
    assert(page.includes(i.display) && page.includes(i.url));
    assert.equal(i.year, 2025);
    assert.equal(i.publication, 2026);
    assert.match(i.url, /^https:\/\/(www\.who\.int|p2\.kemkes\.go\.id)\//);
  }
  assert(!/pneumonia|XGBoost|sensor MOS/i.test(page.split('id="thermobreath"')[0]));
  assert(page.includes('Benchmark S-OH') && page.includes('Bukan Evaluasi Pneumonia'));
  assert(page.includes('Skrining tidak menetapkan diagnosis.'));
  assert(!page.includes('id="breath-journey"'));
});
