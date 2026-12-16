# Blender ke web · THERMOBREATH

Sejak 2026-12-16 model web adalah turunan dari master `Asset Blender/THERMOBREATH_Handheld_Dashboard/Source/THERMOBREATH_Handheld_Dashboard.blend`: casing putih, tutup atas dan tombol biru, pegangan biru di sisi kanan, logo di depan dan belakang, serta corong masker bening di sisi belakang (sisi pasien). Master tidak pernah disimpan ulang. `scripts/export_handheld.py` membuat salinan web `docs/3d/THERMOBREATH_Handheld_Web.blend`. Layar memakai artwork nonklinis dari `scripts/make_lcd.py`, bukan layar status diagnosis milik master. Rakitan konseptual (ruang sensor, MOS, suhu/RH, aliran, jalur gas, ESP32/ADC, LCD, daya) tetap ilustratif dan menunggu penetapan tim Biomed dan hardware.

`THERMOBREATH_Konsep_Infografis.blend`, `THERMOBREATH_Conceptual_Exploded.blend`, `scripts/export_concept.py` dan `scripts/export_exploded.py` adalah sumber desain lama (corong samping, panel belakang biru) dan disimpan sebagai riwayat.

## Kontrak aset

| Aspek | Kontrak |
|---|---|
| Sumber yang bisa diedit | Master `THERMOBREATH_Handheld_Dashboard.blend` dan salinan web `docs/3d/THERMOBREATH_Handheld_Web.blend` |
| Aset tayang | `public/models/thermobreath-exploded.glb`. `thermobreath-concept.glb` tersedia untuk penayangan utuh saja. |
| Format pengganti | GLB glTF 2.0 dengan buffer dan tekstur terkandung. Setel URL pada `model.path` di `src/product.mjs`. |
| Poster | Depan, samping, dan belakang memakai WebP persegi. `public/images/product/thermobreath-inside.webp` merender pose terurai 900 × 650 dari rakitan yang sama. |
| Material | PBR Principled. Putih satin, panel/kerah/tombol biru, bezel gelap, layar navy dan corong bening. Panggang material prosedural jika dipakai. |
| Axis & origin | Meter, Blender +Z ke atas dan depan menghadap −Y. Ekspor glTF Y-up, depan +Z. Origin di sekitar pusat casing. Arah sumbu hotspot mengikuti glTF. |
| Kamera | Front `-28deg 79deg auto`; side `68deg 80deg auto`; rear `137deg 79deg auto`. Poster dirender Blender dari orbit yang sama dengan target pusat bounds rakitan. |
| Grup dan picking | `THERMOBREATH_ROOT` memiliki grup bernama. Sembilan ID pada `parts` di `src/product.mjs` harus cocok dengan nama grup dan awalan material `<id>__`. |
| Klip dan anchor | Satu klip `Assembly`, pose 0 utuh hingga 1 detik terurai. Viewer memakai `anchor + offset` dengan interpolasi linear pada `window` setiap grup. Akurasi anchor bergantung pada gerak translasi grup. |
| Metadata kamera | `src/assembly.json` memuat bounds pose, anchor 3D, normal, offset, window, dan koordinat proyeksi pada poster. `parts[].callout` menetapkan posisi tombol di atas poster. |
| Anggaran | Target GLB final ≤2 MB dan poster ≤180 KB. Ukur dekode dan waktu tampil pada laptop dan ponsel. |

## Pipeline

1. **Blender** · Kerjakan salinan. Pertahankan komponen bernama dan buang objek studio, alternatif tersembunyi, geometri bertumpuk, serta material tak terpakai dari seleksi ekspor.
2. **GLB Export** · Pertahankan ID grup dan klip seekable. Pilih objek produk, terapkan modifier yang dibutuhkan, aktifkan +Y Up, dan ekspor GLB dengan material serta tekstur terkandung. Uji material transparan, terutama corong dan penutup ruang sensor.
3. **Optimization** · Batasi tekstur, hilangkan material duplikat, dan sederhanakan mesh yang tak terlihat. Mulai tanpa Draco atau KTX2 agar viewer tidak perlu decoder tambahan. Gunakan kompresi hanya bila penghematan dan dukungan browser terukur, dengan decoder lokal jika diperlukan.
4. **Website Integration** · Ekspor ulang `assembly.json` bersama model. Perbarui poster luar jika siluet berubah dan periksa posisi penanda pada pose terurai di desktop dan ponsel. Jika aset final memakai rotasi pada klip, sesuaikan perhitungan anchor dan normal dengan transform grup penuh.
5. **Browser Testing** · Jalankan lint, build, dan `node --test scripts/explosion.test.mjs`. Uji orbit, preset, slider, pemilihan mesh dan hotspot, serta sinkronisasi foto → 3D → foto. Uji kembali tanpa WebGL, tanpa JavaScript, dan saat GLB gagal. Ukur transfer dan kualitas material pada ponsel fisik sebelum rilis.

## Regenerasi aset draf ini

Jalankan dari root repo dengan Python/Pillow dan Blender 5.3:

```powershell
python scripts/make_lcd.py
& "C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" --background --factory-startup --disable-autoexec "..\Asset Blender\THERMOBREATH_Handheld_Dashboard\Source\THERMOBREATH_Handheld_Dashboard.blend" --python-exit-code 1 --python scripts/export_handheld.py -- (Get-Location).Path
python scripts/prepare_images.py
```

Exporter menulis salinan web, `thermobreath-concept.glb` (utuh), `thermobreath-exploded.glb` (klip `Assembly`), render depan/samping/belakang di `docs/qa/render-*.png`, poster terurai dan `src/assembly.json`, lalu mencetak posisi penanda poster depan (`MARKERS`) untuk `parts[].marker` di `src/product.mjs`. `prepare_images.py` mengompres poster dan kartu sosial.

## Hook animasi penggunaan

Tautan `Lihat simulasi penggunaan` menuju `#breath-journey`. Section itu sudah menyediakan poster dan enam bab, dari konsultasi dan persiapan hingga penggunaan, inspeksi bagian dalam, serta riset sinyal. `src/journey-section.mjs` menyimpan judul, ringkasan dan waktu potong. `src/journey-player.mjs` memuat MP4 dan WebVTT setelah pengunjung memilih pemutaran. Section tetap terbaca sebagai storyboard ketika media belum tersedia.

Setelah urutan penggunaan dan close-up internal disetujui, ganti `public/journey/animatic.mp4`, `poster.webp` dan `captions-id.vtt`, lalu cocokkan durasi dan timestamp bab di template dengan film baru. Saat merender ulang, gunakan salinan rakitan yang sama agar tampilan perangkat konsisten antaradegan. Uji seek, caption, poster fallback, dan tautan kembali ke penjelajah perangkat.

Animatic v01 memakai rakitan sebelumnya (corong samping) dan belum dirender ulang dengan desain handheld. Saat mengerjakan versi berikutnya, sesuaikan framing dan daftar `internal_labels()` pada adegan bagian dalam di `scripts/build_journey_animatic.py` dengan model yang disetujui.
