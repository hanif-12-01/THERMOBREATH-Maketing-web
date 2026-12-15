# Bukti TASK-WEB-BIO-002 · aset Blender v2

Tangkapan Chromium (Playwright, SwiftShader) setelah renderer biomedis diganti Three.js dan model diganti GLB hasil Blender: [hero terang](hero-light.png), [hero gelap](hero-dark.png), [eksplorasi paru](lung-exploration.png), [aliran napas](airflow.png), [bab 1](chapter-1.png), [bab 2](chapter-2.png), [bab 3](chapter-3.png), [granuloma](granuloma.png), [bakteri](bacillus.png), [alveoli](tissue.png), [ponsel 390](hero-390.png), [detail ponsel](mobile-detail.png).

Hasil suite: [integration.json](integration.json) dan [resilience.json](resilience.json). Cara menjalankan ulang sama dengan [bio001](../bio001/README.md); keluaran default kini `docs/qa/bio002` (ubah dengan variabel `BIO_QA_OUT`).

Sumber aset, render Cycles, tangkapan viewport Blender dan verifikasi impor ulang ada di `Asset Blender/Biomedical Experience` (`renders/v2`, `documentation/v2`). Materi medis berstatus PENDING_BIOMEDICAL_REVIEW.
