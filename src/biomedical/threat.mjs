import { model, annotations } from './markup.mjs';

export const indicators = [
  {
    id: 'id-estimated-incidence',
    value: 1060000,
    display: '1,06 juta',
    year: 2025,
    label: 'orang diperkirakan jatuh sakit TBC di Indonesia pada 2025.',
    source: 'WHO · Global tuberculosis report',
    publication: 2026,
    verified: '2026-12-15',
    url: 'https://www.who.int/teams/global-tuberculosis-programme/data',
    table: 'https://github.com/GTB-TME/gtbreport2026/blob/main/gtb_database/estimates/TB_burden_estimates_countries_2026-08-25.csv',
  },
  {
    id: 'id-notifications',
    value: 860814,
    display: '860.814',
    year: 2025,
    label: 'kasus TBC dilaporkan ke sistem pencatatan nasional Indonesia.',
    source: 'Kemenkes RI · Laporan Ditjen P2',
    publication: 2026,
    verified: '2026-12-15',
    url: 'https://p2.kemkes.go.id/wp-content/uploads/2026/09/Final-Laporan-Kinerja-Ditjen-P2-Semester-I-Tahun-2026.pdf#page=14',
  },
];
export const chapters = [
  {
    label: 'Dari luar',
    heading: 'Tidak semua penyakit terlihat dari luar.',
    text: 'Seseorang bisa menjalani aktivitas sehari-hari tanpa menyadari bahwa ia sakit TBC. Gejalanya bisa ringan, bahkan tidak terasa sama sekali.',
    more: 'Penampilan seseorang tidak menentukan status TBC. Pada model interaktif, geser transparansi untuk melihat letak paru-paru di dalam dada.',
    source: 'WHO · Gejala tuberkulosis',
    url: 'https://www.who.int/news-room/questions-and-answers/item/tuberculosis/',
  },
  {
    label: 'TBC paru',
    heading: 'Memahami ancaman tuberkulosis.',
    text: 'TBC adalah penyakit infeksi akibat bakteri <i>Mycobacterium tuberculosis</i> yang paling sering menyerang paru-paru. TBC paru dapat menular melalui udara.',
    more: 'Ketika kasus terlambat ditemukan, pemeriksaan dan pengobatan bisa tertunda. Penularan pun dapat terus terjadi.',
    source: 'WHO · Kesenjangan penemuan kasus',
    url: 'https://www.who.int/teams/global-programme-on-tuberculosis-and-lung-health/tb-reports/global-tuberculosis-report-2026/tb-diagnosis-and-treatment/2-3-tb-treatment-coverage-outcomes',
  },
  {
    label: 'Napas',
    heading: 'Bagaimana jika napas dapat memberikan informasi tambahan?',
    text: 'Akses skrining perlu diperluas agar lebih banyak orang yang memerlukan pemeriksaan lanjutan bisa ditemukan lebih awal. Skrining tidak menetapkan diagnosis.',
    more: 'Setiap embusan napas membawa campuran senyawa volatil. Para peneliti mempelajari apakah pola senyawa ini bisa memberi petunjuk tambahan untuk skrining.',
    source: 'WHO · Tujuan skrining TBC',
    url: 'https://www.who.int/news-room/questions-and-answers/item/systematic-screening-for-tb',
  },
];
function statistics(icon) {
  return `<aside class="bio-stats" aria-labelledby="tb-stats">
    <h4 id="tb-stats">Tuberkulosis di Indonesia <span>· ${indicators[0].year}</span></h4>
    <div>${indicators
      .map(
        (i) => `<div><strong>${i.display}</strong><p>${i.label}</p>
      <a href="${i.url}">${i.source} ${i.publication} ${icon('diagonal')}</a></div>`,
      )
      .join('')}</div>
    <p class="bio-gap">Selisih antara estimasi dan laporan bisa mencakup kasus yang belum ditemukan maupun yang belum dilaporkan.</p>
    </aside>`;
}
export function renderThreat(icon) {
  const posters = ['outer', 'lungs', 'breath'];
  return `<section id="the-science-within" class="threat" aria-labelledby="threat-title">
    <div class="shell">
      <header><p class="eyebrow">Tantangan tuberkulosis</p>
      <h2 id="threat-title">Yang tak terlihat, layak dipahami.</h2></header>
      <noscript><p>Ilustrasi anatomi dan konteks penyakit.</p></noscript>
      <div class="bio-story">
        <div class="bio-track">
          ${chapters
            .map(
              (
                { label, heading, text, more, url, source },
                i,
              ) => `<article id="tb-${i + 1}" data-chapter="${i}">
            <div class="bio-count">0${i + 1} <span>/ 03</span> &nbsp; ${label}</div>
            <h3>${heading}</h3>
            <noscript><img width="960" height="1060" src="./biomedical/${posters[i]}.webp" alt="Ilustrasi untuk bab ${label}"></noscript>
            <p>${text}</p><p>${more}</p>
            <a href="${url}">${source} ${icon('diagonal')}</a>
            ${i === 1 ? statistics(icon) : ''}
          </article>`,
            )
            .join('')}
        </div>
        <div class="bio-stage">
          <nav class="bio-tabs" aria-label="Bab tantangan tuberkulosis">
            ${chapters.map(({ label }, i) => `<a href="#tb-${i + 1}" data-tab="${i}"><b>0${i + 1}</b> ${label}</a>`).join('')}
          </nav>
          ${model('story', icon)}
          <p class="bio-caption">Ilustrasi anatomi dan konteks penyakit.</p>
        </div>
      </div>
      <details class="bio-key"><summary>Panduan anatomi dan sumber visual</summary>
        <p><a href="${indicators[0].table}">Tabel estimasi WHO</a> · Indonesia (IDN), 2025. Rentang estimasi insidensi 895.000–1.210.000 kasus.</p>
        <dl>${Object.values(annotations)
          .map(([name, text]) => `<dt>${name}</dt><dd>${text}</dd>`)
          .join('')}</dl>
        <img loading="lazy" width="960" height="1060" src="./biomedical/tissue.webp" alt="Potongan ilustratif jaringan paru dengan contoh kumpulan sel imun.">
        <p>Ilustrasi jaringan dan bakteri menggunakan skala yang berbeda. Gambaran setiap orang dapat berbeda.</p>
        <p>Adaptasi BodyParts3D, © Database Center for Life Science · <a href="https://creativecommons.org/licenses/by-sa/2.1/jp/">CC BY-SA 2.1 Japan</a> · <a href="./biomedical/credits.txt">Rincian perubahan</a></p>
        <p><a href="https://www.nhlbi.nih.gov/health/lungs/respiratory-system">NHLBI · Sistem pernapasan</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC10035589/">Variasi granuloma</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC13050613/">Tinjauan penelitian napas</a></p>
      </details>
      <div class="bio-bridge">
        <h3>Berangkat dari sebuah tantangan.</h3>
        <p>Itulah alasan Aethera mengembangkan THERMOBREATH. Kami meneliti potensi analisis napas untuk mendukung skrining awal tuberkulosis. Pendekatan ini masih memerlukan validasi klinis.</p>
        <a class="button" href="#thermobreath">Kenali THERMOBREATH ${icon('arrow')}</a>
      </div>
    </div>
  </section>`;
}
