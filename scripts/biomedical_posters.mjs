import { writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
const [modulePath, executablePath, origin = 'http://127.0.0.1:4173/'] = process.argv.slice(2);
const { chromium } = await import(pathToFileURL(modulePath).href);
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

// Render the website material and camera profile, independent of the Cycles review renders.
try {
  const page = await browser.newPage();
  await page.goto(origin + 'robots.txt');
  const posters = await page.evaluate(async () => {
    const { load, createRenderer, projection } = await import('/assets/biomedical/anatomy.mjs');
    const canvas = document.createElement('canvas');
    canvas.width = 1920;
    canvas.height = 2120;
    const preview = document.createElement('canvas');
    preview.width = 960;
    preview.height = 1060;
    const ctx = preview.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    const renderer = createRenderer(canvas);
    renderer.upload(await load('respiratory.glb'));
    renderer.upload(await load('tissue.glb'));
    const output = {};
    for (const [name, mode, yaw, height, center, reveal] of [
      ['human', 'human', -0.55, 6.57, 0.86, 68],
      ['outer', 'human', -0.55, 6.57, 0.86, 0],
      ['lungs', 'tb', 0.12, 3.55, 0.08, 100],
      ['breath', 'flow', -0.96, 6.52, 0.86, 79],
      ['tissue', 'tb', -0.14, 3.34, 0, 100],
    ]) {
      const camera = projection({ yaw, pitch: 0.035, height, center, aspect: 960 / 1060 });
      renderer.draw(camera, { mode, reveal, dark: false, detail: name === 'tissue' }, 0.3);
      ctx.clearRect(0, 0, 960, 1060);
      ctx.drawImage(canvas, 0, 0, 960, 1060);
      if (name === 'breath') {
        const paths = await load('airflow.json');
        for (const path of paths) {
          ctx.beginPath();
          path.map((p) => camera.project(p)).forEach(([x, y]) => ctx.lineTo(x * 9.6, y * 10.6));
          ctx.setLineDash([]);
          ctx.strokeStyle = '#158eb9';
          ctx.lineWidth = 8;
          ctx.stroke();
          ctx.setLineDash([9, 25]);
          ctx.strokeStyle = '#dfffff';
          ctx.lineWidth = 5;
          ctx.stroke();
        }
      }
      output[name] = preview.toDataURL('image/webp', 0.93).split(',')[1];
    }
    renderer.dispose();
    return output;
  });
  for (const [name, encoded] of Object.entries(posters)) {
    const bytes = Buffer.from(encoded, 'base64');
    console.log(name, bytes.length);
    await writeFile('public/biomedical/' + name + '.webp', bytes);
  }
} finally {
  await browser.close();
}
