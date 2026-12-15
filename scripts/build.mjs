import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { site } from '../src/content.mjs';
import { renderPage } from '../src/page.mjs';

const root = new URL('../', import.meta.url);
const target = new URL('dist/', root);
await mkdir(new URL('assets/hero/', target), { recursive: true });
await rm(new URL('assets/challenge/', target), { recursive: true, force: true });
await mkdir(new URL('assets/challenge/', target), { recursive: true });
await cp(new URL('public/', root), target, { recursive: true });
await rm(new URL('journey', target), { recursive: true, force: true });

const hash = createHash('sha256');
for (const file of [
  'site.css',
  'site.mjs',
  'theme.mjs',
  'hero/molecular-hero.css',
  'hero/molecular-state.mjs',
  'hero/molecular-scene.mjs',
  'hero/molecular-fallback.mjs',
  'hero/molecular-hero.mjs',
  'challenge/science-within.css',
  'challenge/chapter-registry.mjs',
  'challenge/hotspots.mjs',
  'challenge/camera-controller.mjs',
  'challenge/biomedical-scene.mjs',
  'challenge/science-within.mjs',
  'explorer.mjs',
  'explosion.mjs',
  'product-tour.mjs',
  'product.mjs',
  'assembly.json',
  'simulator.mjs',
  'simulator-device.mjs',
  'simulation.mjs',
  'viewer-shared.mjs',
]) {
  const content = await readFile(new URL(`src/${file}`, root));
  hash.update(content);
  await writeFile(new URL(`assets/${file}`, target), content);
}

if (!site.draft && !site.origin) throw new Error('Set an approved canonical origin before enabling indexing.');
const sitemap = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
  (site.origin && !site.draft ? `<url><loc>${new URL('/', site.origin).href.replaceAll('&', '&amp;')}</loc></url>` : '') +
  '</urlset>\n';
const robots = `User-agent: *\nDisallow:${site.draft ? ' /' : ''}\n` +
  (site.origin && !site.draft ? `Sitemap: ${new URL('/sitemap.xml', site.origin).href}\n` : '');
const assetRevision = hash.digest('hex').slice(0, 12);
await Promise.all([
  writeFile(new URL('index.html', target), renderPage({ assetRevision })),
  writeFile(new URL('sitemap.xml', target), sitemap),
  writeFile(new URL('robots.txt', target), robots),
]);
console.log('Build statis selesai di dist/.');
