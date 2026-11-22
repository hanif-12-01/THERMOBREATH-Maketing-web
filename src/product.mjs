import assembly from './assembly.json' with { type: 'json' };

export const model = {
  path: './models/thermobreath-exploded.glb',
  label: 'Model desain konseptual THERMOBREATH',
  runtime: './vendor/model-viewer.min.js',
  animation: assembly.animation,
  bounds: assembly.bounds,
};

export const assemblyPoster = {
  path: './images/product/thermobreath-inside.webp',
  alt: 'Susunan terurai konseptual THERMOBREATH, dengan casing terbuka dan modul sensor, jalur gas, elektronik, serta daya terlihat.',
  ...assembly.poster,
};

export const views = [
  { id: 'front', label: 'Depan', orbit: '-22deg 76deg auto', image: './images/product/thermobreath-poster.webp', alt: 'Konsep THERMOBREATH dengan casing putih, LCD gelap, tombol biru, dan mouthpiece tembus cahaya' },
  { id: 'side', label: 'Samping', orbit: '-75deg 82deg auto', image: './images/product/thermobreath-side.webp', alt: 'Konsep sisi THERMOBREATH dengan ventilasi di bawah mouthpiece' },
  { id: 'rear', label: 'Belakang', orbit: '160deg 78deg auto', image: './images/product/thermobreath-rear.webp', alt: 'Konsep belakang THERMOBREATH dengan grip biru dan garis panel' },
];

export const parts = [
  {
    id: 'mouthpiece', name: 'Mouthpiece', label: 'Pengambilan sampel', marker: [24, 39], callout: [83, 12], orbit: [-40, 77],
    text: 'Corong ini mengarahkan hembusan napas ke jalur sampel.',
    role: 'Bentuk corong dan prosedur pengambilan sampel akan dievaluasi pada prototipe.',
  },
  {
    id: 'sample_path', name: 'Jalur gas masuk & keluar', label: 'Rancangan internal', callout: [56, 58], orbit: [181, 78],
    text: 'Jalur masuk membawa sampel dari mouthpiece menuju ruang sensor. Jalur keluar menggambarkan aliran setelah ruang sensor.',
    role: 'Biru menandai jalur masuk dan toska menandai jalur keluar. Posisi port pada perangkat masih dikaji.',
  },
  {
    id: 'flow_sensor', name: 'Sensor aliran', label: 'Rancangan internal', callout: [76, 70], orbit: [172, 78],
    text: 'Sensor aliran direncanakan untuk membaca laju alir di jalur sampel.',
    role: 'Pembacaan ini memberi konteks untuk menilai konsistensi hembusan.',
  },
  {
    id: 'sensor_chamber', name: 'Ruang sensor', label: 'Rancangan internal', callout: [52, 25], orbit: [171, 66],
    text: 'Ruang ini mempertemukan sampel gas dengan sensor.',
    role: 'Penutup tembus cahaya memperlihatkan ruang pengukuran pada model konsep.',
  },
  {
    id: 'mos_sensor', name: 'Susunan sensor MOS', label: 'Ilustrasi komponen', callout: [72, 37], orbit: [177, 76],
    text: 'Sensor MOS menghasilkan respons listrik terhadap campuran gas, termasuk senyawa organik volatil (VOC).',
    role: 'Susunan ini memperlihatkan konsep pembacaan beberapa kanal. Jumlah dan jenis sensor akan dikonfirmasi.',
  },
  {
    id: 'temperature_humidity', name: 'Sensor suhu & kelembapan', label: 'Rancangan internal', callout: [32, 12], orbit: [171, 73],
    text: 'Sensor ini direncanakan untuk mencatat suhu dan kelembapan relatif (RH) sampel.',
    role: 'Keduanya membantu menafsirkan variasi respons sensor gas dalam riset.',
  },
  {
    id: 'microcontroller', name: 'Elektronik ESP32 & ADC', label: 'Rancangan internal', callout: [34, 84], orbit: [187, 77],
    text: 'Rangkaian ADC mengubah sinyal analog menjadi data digital. ESP32 direncanakan untuk mengumpulkan dan mengolah pembacaan.',
    role: 'Varian papan dan rangkaian pembacaan sensor masih dikaji.',
  },
  {
    id: 'lcd_assembly', name: 'LCD & tombol operasi', label: 'Antarmuka perangkat', marker: [63, 41], callout: [12, 25], orbit: [18, 82],
    text: 'Layar menunjukkan contoh sinyal dan status perangkat. Tombol merupakan konsep kontrol pengambilan sampel.',
    role: 'SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.',
  },
  {
    id: 'power_assembly', name: 'Daya & regulator', label: 'Rancangan internal', callout: [67, 92], orbit: [167, 85],
    text: 'Modul daya portabel memasok energi. Regulator direncanakan untuk menstabilkan tegangan ke sensor dan elektronik.',
    role: 'Kapasitas dan pengisian akan dikaji setelah kebutuhan prototipe ditetapkan.',
  },
].map((part) => ({ ...part, ...assembly.groups[part.id], internal: !part.marker }));
