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
  { id: 'front', label: 'Depan', orbit: '-28deg 79deg auto', image: './images/product/thermobreath-poster.webp', alt: 'Konsep THERMOBREATH dari depan dengan casing putih, layar data contoh nonklinis, tombol daya biru, dan corong bening di sisi belakang' },
  { id: 'side', label: 'Samping', orbit: '68deg 80deg auto', image: './images/product/thermobreath-side.webp', alt: 'Sisi kanan konsep THERMOBREATH dengan pegangan biru dan corong pasien di belakang' },
  { id: 'rear', label: 'Belakang', orbit: '137deg 79deg auto', image: './images/product/thermobreath-rear.webp', alt: 'Sisi belakang konsep THERMOBREATH dengan corong masker bening, kerah biru, pegangan, dan logo' },
];

export const parts = [
  {
    id: 'mouthpiece', name: 'Mouthpiece', label: 'Pengambilan sampel', marker: [24, 33], callout: [83, 12], orbit: [140, 78],
    text: 'Corong masker di sisi belakang (sisi pasien) mengarahkan hembusan napas ke jalur sampel.',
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
    id: 'lcd_assembly', name: 'LCD & tombol operasi', label: 'Antarmuka perangkat', marker: [61, 41], callout: [12, 25], orbit: [18, 82],
    text: 'Layar menunjukkan contoh sinyal dan status perangkat. Tombol merupakan konsep kontrol pengambilan sampel.',
    role: 'SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.',
  },
  {
    id: 'power_assembly', name: 'Daya & regulator', label: 'Rancangan internal', callout: [67, 92], orbit: [167, 85],
    text: 'Modul daya portabel memasok energi. Regulator direncanakan untuk menstabilkan tegangan ke sensor dan elektronik.',
    role: 'Kapasitas dan pengisian akan dikaji setelah kebutuhan prototipe ditetapkan.',
  },
].map((part) => ({ ...part, ...assembly.groups[part.id], internal: !part.marker }));
