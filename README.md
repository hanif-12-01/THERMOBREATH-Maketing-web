<p align="center">
  <img src="public/favicon.svg" width="64" height="64" alt="Ikon Aethera">
</p>

<h1 align="center">Aethera × THERMOBREATH</h1>

<p align="center"><strong>Membaca napas. Membuka kemungkinan.</strong></p>

<p align="center">
  <a href="#mulai-cepat">Mulai cepat</a> ·
  <a href="#jelajahi-situs">Jelajahi situs</a> ·
  <a href="#struktur-proyek">Struktur proyek</a> ·
  <a href="#pengujian">Pengujian</a> ·
  <a href="docs/qa/bio001/unseen-within.webm">Rekaman demo</a>
</p>

**The Unseen Within** mengajak pengunjung mengikuti perjalanan udara di dalam tubuh, memahami mengapa tuberkulosis (TBC) bisa luput dari perhatian, lalu mengenal riset analisis napas Aethera.

![Beranda Aethera dalam tema terang dengan model sistem pernapasan manusia](docs/qa/bio001/hero-light.png)

> [!IMPORTANT]
> THERMOBREATH adalah konsep perangkat *electronic nose* yang sedang dikembangkan untuk meneliti potensi analisis napas sebagai pendukung skrining awal TBC. Perangkat belum tervalidasi secara klinis. Visual anatomi bersifat ilustratif dan simulator menggunakan data sintetis. Diagnosis memerlukan pemeriksaan lanjutan oleh tenaga kesehatan.

## Mulai cepat

Siapkan Git, Node.js 22 atau lebih baru, dan Python 3. Build memakai modul bawaan Node.js dan aset lokal sehingga Anda bisa langsung menjalankan perintah berikut tanpa `npm install`.

```bash
git clone https://github.com/hanif-12-01/THERMOBREATH-Maketing-web.git
cd THERMOBREATH-Maketing-web
npm run build
npm run preview
```

Buka [http://127.0.0.1:4173/](http://127.0.0.1:4173/). Setelah mengubah file di `src/` atau `public/`, jalankan kembali `npm run build` di terminal kedua lalu muat ulang halaman. Server lokal menyajikan hasil build dari `dist/`.

## Jelajahi situs

| Bagian | Yang bisa dicoba |
| --- | --- |
| [The Living Breath](http://127.0.0.1:4173/#home) | Pilih **Jelajahi sistem pernapasan**, putar tubuh, lalu pilih penanda trakea, bronkus, atau paru-paru. Aktifkan **Aliran napas** untuk mengikuti inspirasi dan ekspirasi. |
| [The Invisible Threat](http://127.0.0.1:4173/#the-science-within) | Geser transparansi tubuh dari 0–100%. Buka bab **TBC paru**, pilih **Granuloma** atau **Jaringan paru**, lalu lanjutkan ke bab **Napas**. |
| [Penjelajah THERMOBREATH](http://127.0.0.1:4173/#thermobreath) | Ikuti tur perangkat, pilih **Buka model 3D**, lalu gunakan **Bongkar Perangkat** untuk melihat susunan dan memeriksa sembilan komponen. |
| [Live Device Experience](http://127.0.0.1:4173/#simulator) | Jalankan simulasi otomatis atau per fase. Amati LCD virtual dan perubahan dua kanal sensor selama baseline, paparan, dan pemulihan. |
| [Teknologi dan sains](http://127.0.0.1:4173/#technology) | Ikuti lima tahap pengolahan sampel dan lihat perbandingan tiga metode klasifikasi pada sembilan kategori data S-OH. |

**Kontrol anatomi.** Seret model dengan mouse atau sentuhan. Dengan keyboard, gunakan Tab untuk memilih kanvas, tombol panah untuk memutar, `+` dan `-` untuk mengubah perbesaran, serta Home untuk mengatur ulang tampilan. Saat pengurangan gerak aktif, animasi dimulai dalam keadaan dijeda. Poster dan teks tetap tersedia jika WebGL atau model 3D gagal dimuat.

| Tantangan TBC | Penjelajah perangkat |
| --- | --- |
| ![Bab TBC paru dengan penanda granuloma dan jaringan paru](docs/qa/bio001/chapter-2.png) | ![Komponen THERMOBREATH dalam tampilan terurai](docs/qa/bio001/exploded.png) |

[Lihat tema gelap](docs/qa/bio001/hero-dark.png) · [Tampilan ponsel](docs/qa/bio001/hero-390.png) · [Detail jaringan](docs/qa/bio001/tissue.png) · [Simulator](docs/qa/bio001/simulator.png)

### Data dan batas interpretasi

Bab TBC paru menyandingkan **estimasi insidensi** Indonesia tahun 2025 dari [Global Tuberculosis Report 2026 WHO](https://github.com/GTB-TME/gtbreport2026/blob/main/gtb_database/estimates/TB_burden_estimates_countries_2026-08-25.csv) dengan **notifikasi kasus** dari [laporan Kementerian Kesehatan RI](https://p2.kemkes.go.id/wp-content/uploads/2026/09/Final-Laporan-Kinerja-Ditjen-P2-Semester-I-Tahun-2026.pdf#page=14). Selisih keduanya bisa mencakup kasus yang belum ditemukan maupun yang belum dilaporkan. Definisi, tahun, dan tautan sumber ada di [registri indikator](src/biomedical/threat.mjs).

Fokus riset saat ini adalah TBC paru. Beberapa bagian situs masih membahas pneumonia dari arah riset sebelumnya. [Benchmark S-OH](public/research/soh-baseline.json) mengukur klasifikasi kategori sinyal dan tidak menunjukkan kemampuan klinis untuk mendeteksi TBC atau pneumonia.

## Struktur proyek

| Lokasi | Isi |
| --- | --- |
| [`src/page.mjs`](src/page.mjs) dan [`src/site.mjs`](src/site.mjs) | Susunan halaman, navigasi dan inisialisasi interaksi. |
| [`src/biomedical/`](src/biomedical/) | Renderer WebGL2, kamera, penanda anatomi, aliran udara, tiga bab dan indikator TBC. |
| [`public/biomedical/`](public/biomedical/) | Model tubuh dan paru (2,17 MB), model jaringan (863 KB), jalur udara, poster WebP dan [manifest aset](public/biomedical/manifest.json). |
| [`public/models/`](public/models/) dan [`docs/3d/`](docs/3d/) | Model GLB perangkat, sumber Blender produk dan [panduan ekspor](docs/3d/BLENDER_TO_WEB_ASSET_GUIDE.md). |
| [`public/demo/`](public/demo/) dan [`public/research/`](public/research/) | Data sintetis simulator dan hasil agregat eksperimen. |
| [`scripts/`](scripts/) dan [`docs/qa/bio001/`](docs/qa/bio001/) | Build, pembuatan poster, pengujian, tangkapan layar dan rekaman. |

Kedua pembuka memakai model pernapasan yang sama. Model jaringan dimuat saat pengunjung memilih detail. Penjelajah perangkat memakai `<model-viewer>` dan model produknya sendiri. [Riwayat pembuka versi sebelumnya](docs/archive/opening-665ea77/) tersedia untuk perbandingan.

## Pengujian

```bash
npm run lint
node --test scripts/*.test.mjs
npm run build
```

Pada pengujian 15 Desember 2026, [23 tes Node](docs/qa/bio001/final-tests.txt), [30 pemeriksaan integrasi](docs/qa/bio001/integration.json), dan [15 pemeriksaan responsif dan ketahanan](docs/qa/bio001/resilience.json) lulus. [Panduan pengujian browser](docs/qa/bio001/README.md) menjelaskan cara menjalankan ulang pengujian dengan Playwright dan Chromium.

- Lebar layar yang diuji meliputi 390, 768, 1024, 1366, 1440, dan 1920 piksel.
- [Pengukuran performa lokal](docs/qa/bio001/after.json) menggunakan Chromium dengan SwiftShader. Pengujian perangkat fisik dan tinjauan tenaga kesehatan masih diperlukan.
- Skrip lama `explorer_qa.mjs` mengalami [timeout pada penanda MOS](docs/qa/bio001/explorer-before.log) di versi awal dan versi ini. Komponen MOS tetap dapat dipilih melalui daftar dengan keyboard.

## Kredit aset

Model anatomi diadaptasi dari **BodyParts3D, © Database Center for Life Science (DBCLS)**. Model turunan dan ilustrasi terkait dibagikan dengan [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Lihat [sumber, atribusi dan riwayat perubahan](public/biomedical/credits.txt).

Lisensi lain yang disertakan mencakup [model-viewer](public/vendor/model-viewer.LICENSE) dan [font Manrope](public/fonts/manrope.OFL.txt).
