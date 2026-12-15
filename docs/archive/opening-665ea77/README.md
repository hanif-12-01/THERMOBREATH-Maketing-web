# Riwayat dua pembuka Aethera

TASK-WEB-BIO-001 menggantikan Molecular Universe dan The Science Within pada situs yang dibangun. Sumber historis keduanya tetap ada di src/hero dan src/challenge untuk tes lama. Kontrak integrasi, CSS, build, dan naskah lengkap ada di commit 665ea77d5ca3f646fc1eac15c0fe3e60336826e4. Gunakan `git show 665ea77:src/page.mjs` untuk membacanya tanpa mengubah checkout.

- Hero lama memakai molecular-hero, molecular-fallback, molecular-state dan molecular-scene.
- Tantangan lama memakai science-within, biomedical-scene, camera-controller, chapter-registry dan hotspots.
- Lihat [Hero sebelum perubahan](../../qa/bio001/before-hero.png) dan [Tantangan sebelum perubahan](../../qa/bio001/before-challenge.png).
- Skrip QA khusus visual lama merujuk DOM di commit tersebut. QA pembuka aktif menggunakan biomedical_qa.mjs. Arsip The Breath Journey terpisah dan tetap di luar build.

ADR-022 di Project Brain mencatat perubahan arah. Riset pneumonia dan benchmark historis di bagian lanjutan tetap memerlukan konteks aslinya.
