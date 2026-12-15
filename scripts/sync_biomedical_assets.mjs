// Copy the Blender-produced Biomedical Experience v2 deliverables into public/biomedical.
// Blender is the source of truth (Asset Blender/Biomedical Experience): GLBs and airflow
// come from working/v2/finalize.py, posters from working/v2/render.py (out dir "posters").
// Usage: node scripts/sync_biomedical_assets.mjs ["<Asset Blender/Biomedical Experience>"]
import { copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const source = process.argv[2] || fileURLToPath(new URL('../../Asset Blender/Biomedical Experience/', import.meta.url));
const target = fileURLToPath(new URL('../public/biomedical/', import.meta.url));
const manifest = JSON.parse(await readFile(join(source, 'exports/v2/manifest.json'), 'utf8'));
for (const [name, entry] of Object.entries(manifest.assets)) {
  const bytes = await readFile(join(source, 'exports/v2', name));
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (sha !== entry.sha256) throw Error(`${name}: checksum differs from the Blender manifest`);
  await writeFile(join(target, name), bytes);
  console.log(name, bytes.length);
}
await copyFile(join(source, 'exports/v2/manifest.json'), join(target, 'manifest.json'));
await copyFile(join(source, 'exports/v2/airflow.json'), join(target, 'airflow.json'));
await copyFile(join(source, 'documentation/v2/credits.txt'), join(target, 'credits.txt'));
for (const poster of ['human', 'outer', 'lungs', 'breath', 'tissue'])
  await copyFile(join(source, 'renders/v2/posters', poster + '.webp'), join(target, poster + '.webp'));
console.log('Biomedical v2 assets synced from Blender exports.');
