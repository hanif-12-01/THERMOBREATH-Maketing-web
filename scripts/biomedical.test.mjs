import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { decode, projection, detailFile } from '../src/biomedical/anatomy.mjs';
import { chapters, indicators } from '../src/biomedical/threat.mjs';
import { annotations } from '../src/biomedical/markup.mjs';
import { renderPage } from '../src/page.mjs';
const data = async (path) => readFile(new URL('../public/biomedical/' + path, import.meta.url));
const manifest = JSON.parse(await data('manifest.json'));
const models = {};
for (const name of ['respiratory.glb', 'alveoli.glb', 'granuloma.glb', 'mycobacterium.glb']) {
  const buf = await data(name);
  models[name] = decode(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length));
  test('Blender GLB integrity, meshes and clips ' + name, () => {
    const entry = manifest.assets[name];
    assert.equal(createHash('sha256').update(buf).digest('hex'), entry.sha256);
    const { meshes, animations, json } = models[name];
    assert.deepEqual([...meshes].sort(), Object.keys(entry.meshes).sort());
    assert.deepEqual([...animations].sort(), [...entry.clips].sort());
    assert(animations.length >= 1, 'Every asset carries at least one Blender animation clip');
    assert(json.asset.generator.includes('Blender'), 'Exported from Blender');
  });
}
test('Respiratory model: real lobes, airway, cutaway and one anchor per annotation', () => {
  const { meshes, anchors, animations } = models['respiratory.glb'];
  for (const [side, lobes] of [
    ['Right', ['Upper', 'Middle', 'Lower']],
    ['Left', ['Upper', 'Lower']],
  ]) {
    for (const lobe of lobes) assert(meshes.includes(`Lung_${side}_${lobe}`));
    assert(meshes.includes('Bronchus_' + side) && meshes.includes('Bronchial_Tree_' + side));
  }
  for (const part of ['Outer_Body', 'Trachea', 'Larynx', 'Upper_Airway', 'Diaphragm', 'Lung_Right_Cutaway', 'TB_Cavity'])
    assert(meshes.includes(part), part);
  for (const clip of ['Breathing_Cycle', 'TB_Progression', 'Lobes_Separate']) assert(animations.includes(clip), clip);
  for (const key of Object.keys(annotations)) assert.equal(anchors[key]?.length, 3, key);
  assert(manifest.review_status.startsWith('PENDING_BIOMEDICAL_REVIEW'));
  assert.throws(() => decode(new ArrayBuffer(28)));
});
test('Detail pins open the matching Blender micro asset', () => {
  assert.equal(detailFile('Tissue'), 'alveoli.glb');
  assert.equal(detailFile('Pathology'), 'granuloma.glb');
  assert.equal(detailFile('bacillus'), 'mycobacterium.glb');
});
test('Airflow paths start at the face and end in both lungs', async () => {
  const { paths } = JSON.parse(await data('airflow.json'));
  assert(paths.length >= 2);
  const starts = paths.map((p) => p.points[0]);
  for (const s of starts) assert(Math.hypot(s[0] - starts[0][0], s[1] - starts[0][1], s[2] - starts[0][2]) < 0.6);
  assert(paths.some((p) => p.points.at(-1)[0] < 0) && paths.some((p) => p.points.at(-1)[0] > 0));
  for (const p of paths) assert(p.points.at(-1)[1] < p.points[0][1], 'Air travels downwards into the chest');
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
