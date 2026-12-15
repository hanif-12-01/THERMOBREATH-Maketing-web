/**
 * Canonical 7 Interactive Scientific Hotspots (A-G) for AETHERA — THE SCIENCE WITHIN.
 */

export const HOTSPOTS = Object.freeze([
  Object.freeze({
    id: 'compound-mixture',
    code: 'A',
    chapterIndex: 0,
    shortLabel: 'Campuran Senyawa',
    title: 'Campuran Senyawa',
    description:
      'Udara yang diembuskan membawa beragam komponen gas, uap air, dan senyawa volatil yang dapat diteliti. Tidak setiap partikel merupakan biomarker penyakit tunggal.',
    anchor3d: Object.freeze([-1.36, 0.62, 0.26]),
    svgAnchor: Object.freeze([16, 26]),
    cameraPreset: Object.freeze({
      yaw: -0.26,
      pitch: 0.08,
      dist: 4.5,
      target: Object.freeze([-0.55, 0.28, 0.12]),
    }),
    highlight: 'molecular',
  }),
  Object.freeze({
    id: 'respiratory-system',
    code: 'B',
    chapterIndex: 1,
    shortLabel: 'Sistem Pernapasan',
    title: 'Sistem Pernapasan',
    description:
      'Struktur trakea serta paru-paru kanan dan kiri menjadi konteks biologis pengambilan sampel napas. Senyawa dalam napas berasal dari berbagai proses tubuh dan lingkungan—tidak hanya satu bagian paru-paru.',
    anchor3d: Object.freeze([-0.6, 0.28, 0.36]),
    svgAnchor: Object.freeze([33, 40]),
    cameraPreset: Object.freeze({
      yaw: 0.18,
      pitch: 0.0,
      dist: 4.0,
      target: Object.freeze([-0.24, 0.14, 0.12]),
    }),
    highlight: 'anatomy',
  }),
  Object.freeze({
    id: 'microscopic-world',
    code: 'C',
    chapterIndex: 2,
    shortLabel: 'Dunia Mikroskopis',
    title: 'Dunia Mikroskopis',
    description:
      'Gugus mikroskopis konseptual ini membantu memvisualisasikan interaksi skala halus yang tak terlihat mata—tempat campuran komponen berinteraksi dengan aliran udara sebelum sampel diukur di luar tubuh.',
    anchor3d: Object.freeze([0.46, -0.14, 0.28]),
    svgAnchor: Object.freeze([53, 55]),
    cameraPreset: Object.freeze({
      yaw: -0.34,
      pitch: 0.08,
      dist: 2.5,
      target: Object.freeze([0.36, -0.16, 0.12]),
    }),
    highlight: 'microscopic',
  }),
  Object.freeze({
    id: 'temp-humidity',
    code: 'D',
    chapterIndex: 3,
    shortLabel: 'Suhu & Kelembapan',
    title: 'Suhu dan Kelembapan',
    description:
      'Suhu sampel dan kelembapan relatif ikut memengaruhi respons sensor MOS. Karena itu pengukuran T/RH dan pengondisian aliran dibutuhkan agar sinyal dapat ditafsirkan lebih konsisten.',
    anchor3d: Object.freeze([0.78, -0.52, 0.42]),
    svgAnchor: Object.freeze([61, 74]),
    cameraPreset: Object.freeze({
      yaw: 0.42,
      pitch: -0.14,
      dist: 3.3,
      target: Object.freeze([0.48, -0.34, 0.18]),
    }),
    highlight: 'variables',
  }),
  Object.freeze({
    id: 'environment-variability',
    code: 'E',
    chapterIndex: 3,
    shortLabel: 'Lingkungan & Variabilitas',
    title: 'Lingkungan dan Variabilitas',
    description:
      'Kondisi individu, metode sampling, serta paparan debu dan polutan kerja memengaruhi karakteristik sampel. Pemantauan paparan kerja dan penelitian skrining pneumonia memiliki tujuan evaluasi yang berbeda.',
    anchor3d: Object.freeze([-0.82, -0.48, 0.26]),
    svgAnchor: Object.freeze([24, 72]),
    cameraPreset: Object.freeze({
      yaw: -0.42,
      pitch: -0.12,
      dist: 3.65,
      target: Object.freeze([-0.48, -0.3, 0.12]),
    }),
    highlight: 'variables',
  }),
  Object.freeze({
    id: 'pneumonia-challenge',
    code: 'F',
    chapterIndex: 3,
    shortLabel: 'Tantangan Pneumonia',
    title: 'Tantangan Pneumonia',
    description:
      'Evaluasi pneumonia memerlukan penilaian klinis dan pemeriksaan lanjutan bila dibutuhkan. THERMOBREATH berada pada tahap penelitian untuk mendukung pendekatan skrining awal berbasis pola respons sensor.',
    sourceUrl: 'https://www.who.int/news-room/fact-sheets/detail/pneumonia',
    sourceLabel: 'Latar belakang pneumonia dari WHO',
    anchor3d: Object.freeze([0.14, 0.56, 0.34]),
    svgAnchor: Object.freeze([46, 28]),
    cameraPreset: Object.freeze({
      yaw: 0.22,
      pitch: 0.08,
      dist: 3.85,
      target: Object.freeze([0.08, 0.24, 0.12]),
    }),
    highlight: 'anatomy',
  }),
  Object.freeze({
    id: 'sensor-and-ai',
    code: 'G',
    chapterIndex: 4,
    shortLabel: 'Sensor dan AI',
    title: 'Sensor dan AI',
    description:
      'Campuran gas (di luar tubuh) → Respons sensor → Data → Feature extraction → Riset Machine Learning. Seluruh pemodelan tetap bersifat pendukung riset dan bukan diagnosis klinis.',
    ctaHref: '#thermobreath',
    ctaLabel: 'Jelajahi THERMOBREATH',
    anchor3d: Object.freeze([2.24, 0.14, 0.22]),
    svgAnchor: Object.freeze([84, 46]),
    cameraPreset: Object.freeze({
      yaw: 0.54,
      pitch: 0.02,
      dist: 3.65,
      target: Object.freeze([1.56, 0.06, 0.12]),
    }),
    highlight: 'sensor',
  }),
]);

export function getHotspotById(id) {
  return HOTSPOTS.find((item) => item.id === id) || null;
}

export function getHotspotByCode(code) {
  return HOTSPOTS.find((item) => item.code === code) || null;
}
