export const annotations = {
  Trachea: [
    'Trakea',
    'Udara melewati trakea dalam perjalanan dari tenggorokan menuju bronkus dan kembali saat kita mengembuskan napas.',
  ],
  Bronchi: [
    'Bronkus',
    'Dua bronkus utama bercabang ke paru kanan dan kiri. Cabang yang semakin kecil menyalurkan udara lebih jauh ke dalam paru.',
  ],
  Lung_Right: [
    'Paru-paru',
    'Paru kanan memiliki tiga lobus dan paru kiri dua. Di ujung saluran kecil, oksigen dan karbon dioksida berpindah antara alveoli dan darah.',
  ],
  Tissue: [
    'Jaringan paru',
    'Di sekitar kantong udara kecil atau alveoli terdapat pembuluh darah halus. Perubahan jaringan dapat mengganggu pertukaran gas.',
  ],
  Pathology: [
    'Granuloma',
    'Sel imun dapat berkumpul membentuk granuloma sebagai respons terhadap infeksi. Letak dan bentuknya bervariasi. Titik ini hanya contoh.',
  ],
  Breath: [
    'Embusan napas',
    'Udara yang diembuskan membawa campuran senyawa yang dapat dipelajari dalam penelitian kesehatan. Jejak biru menggambarkan arah udara.',
  ],
};
const controls = {
  reset: ['Atur ulang tampilan', 'M4 4v6h6M4 10a8 8 0 1 1 1 7'],
  pause: ['Jeda animasi', 'M9 5v14m6-14v14'],
  play: ['Lanjutkan animasi', 'M7 4v16l12-8z'],
};
export function tool(name) {
  const [label, path] = controls[name];
  return `<button type="button" class="bio-tool" data-do="${name}" title="${label}" aria-label="${label}"><svg width="19" height="19" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
}
export function model(id, icon) {
  const story = id === 'story';
  return `<figure class="bio-figure" data-anatomy="${id}">
    <div class="bio-field">
      <div class="bio-orbit" aria-hidden="true"></div>
      <img class="bio-poster" src="./biomedical/${story ? 'outer' : 'human'}.webp" alt="Ilustrasi tubuh bagian atas dengan paru kanan, paru kiri dan percabangan saluran napas." width="960" height="1060" ${story ? 'loading="lazy"' : 'fetchpriority="high"'}>
      <canvas class="bio-canvas" aria-label="Model pernapasan 3D. Seret atau gunakan tombol panah untuk memutar, tombol tambah dan kurang untuk memperbesar atau memperkecil."></canvas>
      <svg class="bio-stream" aria-hidden="true" hidden viewBox="0 0 100 100" preserveAspectRatio="none">${[0, 1].map(() => '<path class="air-base"/><path class="air-dot" pathLength="100"/>').join('')}</svg>
      <div class="bio-pins">${Object.entries(annotations)
        .map(
          ([key, [name]]) =>
            `<button hidden type="button" data-pin="${key}" aria-label="${name}" aria-pressed="false"><i></i><span>${name}</span></button>`,
        )
        .join('')}</div>
      <span class="bio-direction" hidden></span>
    </div>
    <div class="bio-ui" hidden>
      <div class="bio-bar">
        <div class="bio-modes" aria-label="Tampilan model" role="group">
          <button type="button" data-mode="anatomy">${icon('lungs')}Anatomi</button>
          ${story ? '<button type="button" data-mode="tb">Konteks TBC</button>' : ''}
          <button type="button" data-mode="flow">${icon('wind')}Aliran napas</button>
        </div>
        ${tool('pause')}${tool('play')}${tool('reset')}
      </div>
      <label class="bio-range">Transparansi tubuh<input type="range" min="0" max="100" value="60" aria-label="Transparansi tubuh"><output>60%</output></label>
      <div class="bio-detail" hidden><button type="button" data-do="back">← Kembali ke paru</button><button type="button" data-do="bacillus">Lihat bakteri</button></div>
    </div>
    <figcaption class="bio-note" aria-live="polite"></figcaption>
  </figure>`;
}

export function renderLiving(icon) {
  return `<section id="home" class="living" aria-labelledby="hero-title">
    <div class="shell living-layout">
      <div class="living-copy">
        <p class="eyebrow">Riset kesehatan pernapasan</p>
        <h1 id="hero-title">Membaca napas.<br><em>Membuka <br>kemungkinan.</em></h1>
        <p class="living-lead">Gejala tuberkulosis tak selalu mudah dikenali. Di Aethera, kami meneliti apakah senyawa dalam embusan napas dapat membantu skrining awal TBC.</p>
        <div class="living-actions">
          <a href="#the-science-within" class="button" data-explore>Jelajahi sistem pernapasan ${icon('arrow')}</a>
          <a href="#thermobreath" class="text-link">Kenali THERMOBREATH ${icon('diagonal')}</a>
        </div>
      </div>
      ${model('hero', icon)}
      <a class="bio-next" href="#the-science-within">${icon('arrow')} Tantangan tuberkulosis</a>
    </div>
  </section>`;
}
