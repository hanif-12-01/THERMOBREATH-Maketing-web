# Bukti TASK-WEB-BIO-001

Berkas PNG di sini adalah tangkapan browser. Gunakan [sebelum](before-hero.png), [sesudah terang](hero-light.png), [sesudah gelap](hero-dark.png), [tampilan ponsel](hero-390.png), [bab 1](chapter-1.png), [bab 2 dan sumber TBC](chapter-2.png), [bab 3](chapter-3.png), [granuloma](granuloma.png), [produk terurai](exploded.png), [simulator](simulator.png) dan [rekaman interaksi](unseen-within.webm).

## Menjalankan ulang

Gunakan Node yang mendukung impor JSON dengan atribut. Skrip browser menerima path modul Playwright yang sudah terpasang dan executable Chromium. Mulai dari direktori Web pemasaran dengan server lokal berjalan pada port 4173.

```powershell
npm run lint
npm run build
node --test scripts/*.test.mjs
npm run preview
```

Jalankan dari terminal kedua dengan path lokal pada `$playwright` dan `$chrome`.

```powershell
node scripts/biomedical_qa.mjs $playwright $chrome http://127.0.0.1:4173/ integration
node scripts/biomedical_qa.mjs $playwright $chrome http://127.0.0.1:4173/ resilience
node scripts/biomedical_qa.mjs $playwright $chrome http://127.0.0.1:4173/ performance
node scripts/biomedical_qa.mjs $playwright $chrome http://127.0.0.1:4173/ demo
```

Hasil setiap suite di JSON dengan nama sama. before.json dan after.json merekam pengukuran rAF sintetis Chromium SwiftShader lokal. explorer-before.log merekam timeout skrip regresi lama pada commit awal. Pengukuran memakai perender perangkat lunak dan tidak mewakili GPU perangkat fisik. Tidak ada hasil benchmark klinis dalam folder ini.
