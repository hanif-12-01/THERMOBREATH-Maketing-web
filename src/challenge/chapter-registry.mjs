/**
 * Five-chapter scientific storytelling registry, camera presets, and Chapter-04
 * environmental variable points for AETHERA — THE SCIENCE WITHIN.
 */

export const DISCLOSURE_TEXT =
  'Visualisasi konseptual anatomi pernapasan, dunia molekuler, dan penelitian respons sensor.';

export const SUPPORTING_THESIS = 'Sinyal napas layak diteliti.';

export const OVERVIEW_CAMERA = Object.freeze({
  yaw: 0.16,
  pitch: -0.04,
  dist: 5.05,
  target: Object.freeze([0.12, 0.04, 0.0]),
});

export const CAMERA_LIMITS = Object.freeze({
  minYaw: -1.35,
  maxYaw: 1.35,
  minPitch: -0.58,
  maxPitch: 0.58,
  minDist: 2.05,
  maxDist: 7.2,
});

export const CAMERA_PRESETS = Object.freeze({
  overview: OVERVIEW_CAMERA,
  anatomy: Object.freeze({
    yaw: 0.24,
    pitch: -0.02,
    dist: 4.45,
    target: Object.freeze([-0.04, 0.05, 0.0]),
  }),
  microscopic: Object.freeze({
    yaw: -0.34,
    pitch: 0.08,
    dist: 2.55,
    target: Object.freeze([0.36, -0.18, 0.1]),
  }),
  sensor: Object.freeze({
    yaw: 0.52,
    pitch: 0.02,
    dist: 3.75,
    target: Object.freeze([1.42, 0.04, 0.12]),
  }),
});

export const CHALLENGE_VARIABLES = Object.freeze([
  Object.freeze({
    id: 'suhu',
    label: 'Suhu',
    summary:
      'Variasi suhu aliran sampel dan lingkungan dapat menggeser garis dasar serta dinamika reaksi permukaan oksida logam.',
    visualKey: 'temp',
  }),
  Object.freeze({
    id: 'kelembapan',
    label: 'Kelembapan',
    summary:
      'Uap air dalam hembusan napas berinteraksi langsung dengan sensor gas sehingga pengondisian kelembapan dan pemantauan RH sangat penting.',
    visualKey: 'humidity',
  }),
  Object.freeze({
    id: 'lingkungan',
    label: 'Lingkungan',
    summary:
      'Paparan debu, polutan kerja, dan udara latar mengubah komposisi sampel. Pemantauan paparan kerja tetap memiliki tujuan evaluasi berbeda dari skrining pneumonia.',
    visualKey: 'environment',
  }),
  Object.freeze({
    id: 'variasi',
    label: 'Variasi respons sensor',
    summary:
      'Perbedaan antar-kanal dan pergeseran sensor menuntut konsistensi sampling, kondisi referensi, kalibrasi, kontrol kualitas, serta label klinis tervalidasi.',
    visualKey: 'drift',
  }),
]);

export const CHAPTERS = Object.freeze([
  Object.freeze({
    id: 'ch-01-invisible-world',
    num: '01',
    shortLabel: 'Dunia Molekuler',
    kicker: 'CHAPTER 01 — THE INVISIBLE WORLD',
    title: 'Setiap napas menyimpan informasi.',
    description:
      'Udara yang diembuskan mengandung campuran berbagai komponen, termasuk senyawa volatil yang dapat menjadi objek penelitian. Partikel dalam visualisasi ini bersifat konseptual—bukan klaim bahwa seluruh partikel merupakan biomarker penyakit.',
    note: 'Fokus visual: Medan molekuler dan dinamika aliran udara abstrak.',
    camera: Object.freeze({
      yaw: -0.18,
      pitch: 0.06,
      dist: 5.75,
      target: Object.freeze([-0.15, 0.08, 0.0]),
    }),
    sceneWeights: Object.freeze({
      lungReveal: 0.18,
      micro: 0.1,
      variables: 0.0,
      sensor: 0.08,
      molecularSpread: 1.0,
    }),
  }),
  Object.freeze({
    id: 'ch-02-living-anatomy',
    num: '02',
    shortLabel: 'Anatomi',
    kicker: 'CHAPTER 02 — THE LIVING ANATOMY',
    title: 'Di balik setiap hembusan.',
    description:
      'Sistem pernapasan menjadi konteks biologis bagi penelitian mengenai karakteristik udara yang diembuskan. Bentuk paru-paru dan percabangan bronkus ini disusun sebagai interpretasi visual konseptual, bukan simulasi fisiologi terukur.',
    note: 'Fokus visual: Paru-paru kanan dan kiri transparan beserta percabangan bronkus.',
    camera: Object.freeze({
      yaw: 0.24,
      pitch: -0.02,
      dist: 4.45,
      target: Object.freeze([-0.04, 0.05, 0.0]),
    }),
    sceneWeights: Object.freeze({
      lungReveal: 1.0,
      micro: 0.24,
      variables: 0.0,
      sensor: 0.14,
      molecularSpread: 0.45,
    }),
  }),
  Object.freeze({
    id: 'ch-03-beyond-what-we-see',
    num: '03',
    shortLabel: 'Mikroskopis',
    kicker: 'CHAPTER 03 — BEYOND WHAT WE SEE',
    title: 'Dunia yang tidak dapat kita lihat.',
    description:
      'Analisis napas meneliti campuran senyawa dan pola respons yang tidak dapat dikenali hanya melalui pengamatan visual. Perpindahan sudut pandang ini merupakan penceritaan artistik, bukan pembesaran skala biologis yang tervalidasi.',
    note: 'Fokus visual: Gugus alveolar konseptual dan partikel mikroskopis berlapis.',
    camera: Object.freeze({
      yaw: -0.34,
      pitch: 0.08,
      dist: 2.55,
      target: Object.freeze([0.36, -0.18, 0.1]),
    }),
    sceneWeights: Object.freeze({
      lungReveal: 0.56,
      micro: 1.0,
      variables: 0.14,
      sensor: 0.12,
      molecularSpread: 0.3,
    }),
  }),
  Object.freeze({
    id: 'ch-04-scientific-challenge',
    num: '04',
    shortLabel: 'Tantangan',
    kicker: 'CHAPTER 04 — THE SCIENTIFIC CHALLENGE',
    title: 'Sinyal yang tidak sederhana.',
    description:
      'Respons sensor terhadap sampel gas dapat dipengaruhi oleh jenis senyawa, konsentrasi, suhu, kelembapan, kondisi lingkungan, dan karakteristik sensor. Penelitian yang andal membutuhkan konsistensi sampling, kondisi referensi, kalibrasi sensor, kontrol kualitas, serta label klinis tervalidasi.',
    note: 'Pilih faktor suhu, kelembapan, lingkungan, atau variasi respons di bawah.',
    hasVariables: true,
    hasWhoLink: true,
    camera: Object.freeze({
      yaw: 0.4,
      pitch: -0.1,
      dist: 3.7,
      target: Object.freeze([0.32, -0.22, 0.14]),
    }),
    sceneWeights: Object.freeze({
      lungReveal: 0.65,
      micro: 0.55,
      variables: 1.0,
      sensor: 0.28,
      molecularSpread: 0.55,
    }),
  }),
  Object.freeze({
    id: 'ch-05-breath-to-intelligence',
    num: '05',
    shortLabel: 'Peluang Riset',
    kicker: 'CHAPTER 05 — FROM BREATH TO INTELLIGENCE',
    title: 'Dari respons menuju pola.',
    description:
      'Electronic Nose menggunakan susunan sensor di luar tubuh untuk merekam respons terhadap campuran gas, lalu dianalisis menggunakan Machine Learning. Aethera mengembangkan THERMOBREATH untuk meneliti apakah pola respons sensor terhadap senyawa dalam napas dapat mendukung pendekatan skrining awal pneumonia.',
    note: 'Fokus visual: Aliran sampel menuju permukaan sensor eksternal dan pola sinyal.',
    hasCta: true,
    ctaHref: '#thermobreath',
    ctaLabel: 'Jelajahi THERMOBREATH',
    camera: Object.freeze({
      yaw: 0.52,
      pitch: 0.02,
      dist: 3.75,
      target: Object.freeze([1.42, 0.04, 0.12]),
    }),
    sceneWeights: Object.freeze({
      lungReveal: 0.46,
      micro: 0.24,
      variables: 0.15,
      sensor: 1.0,
      molecularSpread: 0.36,
    }),
  }),
]);
