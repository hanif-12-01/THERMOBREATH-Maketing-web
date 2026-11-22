import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { site } from '../src/content.mjs';
import { renderPage } from '../src/page.mjs';

const root = new URL('../', import.meta.url);
const target = new URL('dist/', root);
await mkdir(new URL('assets/', target), { recursive: true });
await cp(new URL('public/', root), target, { recursive: true });

const hash = createHash('sha256');
for (const file of ['site.css', 'site.mjs', 'breath.mjs', 'explorer.mjs', 'explosion.mjs', 'journey-player.mjs']) {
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
async function hasMedia(file) {
  try {
    const asset = await stat(new URL(`public/journey/${file}`, root));
    return asset.isFile() && asset.size > 0;
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}
const [hasJourneyVideo, hasJourneyPoster] = await Promise.all([hasMedia('animatic.mp4'), hasMedia('poster.webp')]);
const assetRevision = hash.digest('hex').slice(0, 12);
let journeyRevision = '';
if (hasJourneyVideo) {
  const [video, captions] = await Promise.all([
    readFile(new URL('public/journey/animatic.mp4', root)),
    readFile(new URL('public/journey/captions-id.vtt', root)),
  ]);
  journeyRevision = createHash('sha256').update(video).update(captions).digest('hex').slice(0, 12);
}
await Promise.all([
  writeFile(new URL('index.html', target), renderPage({ hasJourneyVideo, hasJourneyPoster, assetRevision, journeyRevision })),
  writeFile(new URL('sitemap.xml', target), sitemap),
  writeFile(new URL('robots.txt', target), robots),
]);
console.log('Build statis selesai di dist/.');
