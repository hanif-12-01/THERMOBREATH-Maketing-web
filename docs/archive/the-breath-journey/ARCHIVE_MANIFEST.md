# ARCHIVE MANIFEST — *The Breath Journey*

**Task**: `TASK-WEB-UX-005` (AETHERA 2.0 — Beyond the Breath)  
**Tanggal Pengarsipan**: `2026-11-25`  
**Keputusan Desain**: Keputusan #5 & #6 (`TASK-WEB-UX-005`) — Menghapus section `#breath-journey` dan tautan `Film` dari halaman publik serta mengarsipkan seluruh aset *The Breath Journey* secara non-destruktif.

## Daftar Aset Terarsip (SHA-256 Diverifikasi)

| Asal | Lokasi Arsip | Ukuran (B) | SHA-256 |
|---|---|---:|---|
| `public/journey/animatic.mp4` | `docs/archive/the-breath-journey/media/animatic.mp4` | `2172467` | `c57dbb8f8256011e0141f99b75e5d6709bbdf5e4d747e176409cd64a6182ff9d` |
| `public/journey/captions-id.vtt` | `docs/archive/the-breath-journey/media/captions-id.vtt` | `896` | `67169982ab7dd8a12b2cf1fc415fd8e7ab0a5fc0989af955f24f24d263c4394d` |
| `public/journey/poster.webp` | `docs/archive/the-breath-journey/media/poster.webp` | `21402` | `0993f80c535755556f2b6bd8de3c84d95cc8f3d5a409ee810eba3c8f86dc036c` |
| `src/journey-section.mjs` | `docs/archive/the-breath-journey/src/journey-section.mjs` | `4700` | `b79ac55ae53e6139c4033bafc1239d9079283911a087b40ff74285dc0c4be074` |
| `src/journey-player.mjs` | `docs/archive/the-breath-journey/src/journey-player.mjs` | `3472` | `ea0c7ee26887f718f9999e5ec4b8255b608a00de111284575cc4f02d45d29607` |

## Perilaku Halaman Publik Setelah Pengarsipan

- Navigasi header, drawer seluler, dan footer tidak lagi menampilkan tautan `Film`.
- `dist/` tidak lagi memuat folder `journey/`, `animatic.mp4`, `poster.webp`, `captions-id.vtt`, maupun `journey-player.mjs`.
- URL lama `#breath-journey` ditangani secara aman pada sisi klien oleh `src/site.mjs` dan dialihkan mulus ke `#thermobreath`.
- Riwayat riset & laporan storyboard sebelumnya (`TASK-WEB-CINEMATIC-002`) di Project Brain Obsidian tetap dipertahankan apa adanya.
