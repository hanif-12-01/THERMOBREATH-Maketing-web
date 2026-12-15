const chapters = [
  ['00:00', 0, 'Konsultasi', 'Seorang pasien mendiskusikan keluhan pernapasan dengan dokter.'],
  ['00:09', 9, 'Mengenal perangkat', 'Dokter memperkenalkan konsep THERMOBREATH kepada pasien.'],
  ['00:18', 18, 'Pengambilan sampel', 'Simulasi mengikuti aliran napas dari mouthpiece menuju perangkat.'],
  ['00:27', 27, 'Inside THERMOBREATH', 'Casing terbuka dan memperlihatkan susunan internal konseptual.'],
  ['00:36', 36, 'Signal &amp; AI', 'Respons sensor menjadi sinyal yang diperiksa dan diolah untuk riset AI.'],
  ['00:45', 45, 'Aethera Vision', 'Perangkat kembali utuh dan memperlihatkan arah riset Aethera.'],
];

export function renderJourney({ hasJourneyVideo = false, hasJourneyPoster = false, journeyRevision = '' } = {}) {
  const version = journeyRevision ? `?v=${journeyRevision}` : '';
  const video = `./journey/animatic.mp4${version}`;
  const captions = `./journey/captions-id.vtt${version}`;
  const poster = hasJourneyPoster ? './journey/poster.webp' : './images/product/thermobreath-poster.webp';
  const posterAlt = hasJourneyPoster
    ? 'THERMOBREATH di atas dudukan biru dengan garis sinyal di belakangnya'
    : 'Model konsep THERMOBREATH dengan casing putih, aksen biru, layar, dan mouthpiece';
  return `
    <section class="section dark journey" id="breath-journey" data-journey aria-labelledby="journey-title">
      <div class="shell">
        <header class="journey-heading">
          <h2 id="journey-title">The Breath Journey</h2>
          <p class="journey-subtitle" lang="en">Explore the Journey from Breath to Digital Intelligence.</p>
          <p class="intro">Ikuti simulasi konsultasi, lihat ke dalam THERMOBREATH, dan telusuri bagaimana respons dari napas menjadi bahan riset AI.</p>
        </header>
        <div class="journey-grid">
          <figure class="journey-film">
            <div class="journey-stage">
              <div class="journey-cover${hasJourneyPoster ? '' : ' journey-cover--product'}" data-journey-cover>
                <img src="${poster}" alt="${posterAlt}" width="${hasJourneyPoster ? 960 : 1000}" height="${hasJourneyPoster ? 540 : 1000}" loading="lazy" decoding="async">
                ${hasJourneyVideo ? `<button class="journey-play" type="button" data-journey-play aria-controls="journey-video" hidden>
                  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="currentColor" d="M8 5v14l11-7z"/></svg>
                  Putar animatic
                </button>` : ''}
              </div>
              ${hasJourneyVideo ? `<video id="journey-video" data-journey-video data-src="${video}" data-captions="${captions}" aria-label="The Breath Journey, animatic" controls playsinline preload="none" tabindex="0" hidden></video>` : ''}
            </div>
            <figcaption class="journey-caption">
              <div class="journey-meta">
                <span>${hasJourneyVideo ? 'Pratinjau storyboard · Animatic tanpa audio' : 'Pratinjau storyboard'}</span>
                <span>${hasJourneyVideo ? '54 detik' : 'Target 54 detik'}</span>
              </div>
              <p class="journey-status" data-journey-status role="status"></p>
              <p class="journey-status" data-journey-error role="status" tabindex="-1" hidden>Video tidak dapat diputar. Keenam adegan tetap tersedia sebagai ringkasan.</p>
              ${hasJourneyVideo ? `<noscript><p class="journey-status">Ringkasan adegan tersedia di bawah. <a href="${video}">Buka video animatic</a>.</p></noscript>` : ''}
              <p class="journey-disclosure">SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.</p>
            </figcaption>
          </figure>
          <div class="journey-guide">
            <h3 data-journey-chapter-heading>Enam adegan</h3>
            <ol class="journey-chapters">
              ${chapters.map(([time, seconds, title, copy]) => `<li class="journey-chapter">
                <span class="journey-time">${time}</span>
                <div><h4>${title}</h4><p>${copy}</p></div>
                ${hasJourneyVideo ? `<button type="button" data-journey-seek="${seconds}" aria-controls="journey-video" aria-label="Putar adegan ${title}, ${time}" hidden></button>` : ''}
              </li>`).join('')}
            </ol>
          </div>
        </div>
        <div class="journey-footer">
          <p>Storyboard menunggu tinjauan tim. Film final masih dalam tahap pengembangan.</p>
          <div class="actions">
            <a class="button journey-cta" href="#thermobreath">Jelajahi Isi THERMOBREATH</a>
            <a class="text-link journey-simulator" href="#simulator">Coba perangkat virtual</a>
          </div>
        </div>
      </div>
    </section>`;
}
