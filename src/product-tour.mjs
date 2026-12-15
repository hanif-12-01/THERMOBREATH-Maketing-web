const chapters = [
  {
    heading: 'Kenali perangkat',
    description: 'Dari mouthpiece, sampel masuk ke perangkat. Layar menampilkan contoh status pengambilan sinyal.',
  },
  {
    heading: 'Di dalam perangkat',
    description: 'Ikuti jalur masuk, sensor aliran, ruang sensor, dan jalur keluar pada rakitan konseptual.',
  },
  {
    heading: 'Amati ruang sensor',
    description: 'Sensor MOS merespons campuran gas. Suhu, kelembapan, dan aliran memberi konteks pada pembacaan.',
    component: 'sensor_chamber',
  },
  {
    heading: 'Dari napas ke data',
    description: 'Elektronik mengubah respons sensor menjadi data. Pemeriksaan mutu dan ekstraksi fitur menyiapkannya untuk riset AI.',
    component: 'microcontroller',
  },
];

export function renderProductTour() {
  return `<section class="product-tour" data-product-tour aria-labelledby="tour-title">
    <header class="tour-heading">
      <div><h3 id="tour-title">Tur THERMOBREATH</h3><p data-tour-instruction hidden></p></div>
      <div class="tour-actions" data-tour-actions hidden>
        <button class="small-control" type="button" data-tour-toggle aria-controls="product-viewport">Jelajahi manual</button>
        <button class="small-control" type="button" data-tour-3d aria-controls="product-viewport">Aktifkan 3D untuk tur</button>
        <a class="text-link" href="#simulator" data-tour-skip>Lewati animasi</a>
      </div>
      <progress class="tour-progress" data-tour-progress max="${chapters.length}" value="0" aria-label="Kemajuan tur produk" hidden></progress>
    </header>
    <ol class="tour-chapters">
      ${chapters.map(({ heading, description }, index) => `<li data-tour-chapter="${index}">
        <h4><span data-tour-chapter-title>${heading}</span><button type="button" data-tour-select="${index}" aria-controls="product-viewport" hidden>${heading}</button></h4>
        <p>${description}</p>
        ${index === chapters.length - 1 ? `<div class="tour-links">
          <a class="text-link" href="#simulator">Lihat kurva simulasi</a>
          <a class="text-link" href="#technology">Pelajari pengolahan sinyal</a>
        </div>` : ''}
      </li>`).join('')}
    </ol>
  </section>`;
}

const clamp = (value) => Math.max(0, Math.min(1, value));

export function activateProductTour(tour, explorer, reducedMotion) {
  const root = tour.closest('[data-explorer]');
  const steps = [...tour.querySelectorAll('[data-tour-chapter]')];
  const buttons = steps.map((step) => step.querySelector('[data-tour-select]'));
  const progress = tour.querySelector('[data-tour-progress]');
  const instruction = tour.querySelector('[data-tour-instruction]');
  const toggle = tour.querySelector('[data-tour-toggle]');
  const load3d = tour.querySelector('[data-tour-3d]');
  const viewportTitle = root.querySelector('[data-tour-viewport-title]');
  const wide = matchMedia('(min-width: 1024px) and (min-height: 780px)');
  let guided = true;
  let chapter = -1;
  let frame = 0;
  let visible = !('IntersectionObserver' in window);
  const scrollEnabled = () => wide.matches && !reducedMotion.matches;

  function showChapter(index, fraction = 1) {
    if (!guided) return;
    const opening = index === 1 ? Math.round(fraction * 100) / 100 : Number(index > 1);
    if (index !== chapter) {
      if (chapter >= 0) {
        steps[chapter].removeAttribute('data-active');
        buttons[chapter].removeAttribute('aria-current');
      }
      steps[index].setAttribute('data-active', '');
      buttons[index].setAttribute('aria-current', 'step');
      chapter = index;
      root.dataset.tourActiveChapter = String(index);
    }
    progress.value = index + fraction;
    explorer.presentTour({ index, opening, component: chapters[index].component ?? null });
  }

  function followScroll() {
    frame = 0;
    const line = window.innerHeight * .51;
    const rectangles = steps.map((step) => step.getBoundingClientRect());
    const index = Math.max(0, rectangles.findLastIndex(({ top }) => top <= line));
    const { top, height } = rectangles[index];
    showChapter(index, clamp((line - top) / Math.max(1, height)));
  }

  function schedule() {
    if (!frame && guided && visible && scrollEnabled() && !document.hidden) {
      frame = requestAnimationFrame(followScroll);
    }
  }

  function describeMode() {
    root.dataset.tourMode = guided ? 'guided' : 'manual';
    toggle.textContent = guided ? 'Jelajahi manual' : 'Kembali ke tur';
    instruction.textContent = !guided ? 'Kontrol perangkat ada di tangan Anda.' :
      scrollEnabled() ? 'Gulir untuk mengikuti tur, atau pilih bab.' : 'Pilih bab untuk mengganti tampilan.';
  }

  function setGuided(value) {
    if (guided === value) return;
    guided = value;
    describeMode();
    if (guided) {
      showChapter(Math.max(chapter, 0));
      schedule();
    } else {
      cancelAnimationFrame(frame);
      frame = 0;
      explorer.releaseTour();
    }
  }

  root.addEventListener('explorer-manual', () => setGuided(false));
  toggle.addEventListener('click', () => setGuided(!guided));
  load3d.addEventListener('click', async () => {
    setGuided(true);
    load3d.disabled = true;
    load3d.textContent = 'Menyiapkan 3D…';
    const loaded = await explorer.openForTour();
    load3d.textContent = loaded ? 'Model 3D aktif' : 'Coba buka 3D lagi';
    load3d.disabled = loaded;
  });
  root.addEventListener('explorer-poster', () => {
    if (!load3d.disabled || load3d.textContent !== 'Model 3D aktif') return;
    load3d.textContent = 'Aktifkan 3D untuk tur';
    load3d.disabled = false;
  });
  tour.querySelector('[data-tour-skip]').addEventListener('click', () => setGuided(false));
  buttons.forEach((button, index) => {
    button.hidden = false;
    steps[index].querySelector('[data-tour-chapter-title]').hidden = true;
    button.addEventListener('click', () => {
      setGuided(true);
      if (scrollEnabled()) {
        steps[index].scrollIntoView({ block: 'center', behavior: 'instant' });
        followScroll();
      } else {
        showChapter(index);
        viewportTitle.focus({ preventScroll: true });
        viewportTitle.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      root.toggleAttribute('data-tour-visible', visible);
      if (visible) schedule();
    }, { rootMargin: '120px' }).observe(tour);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  document.addEventListener('visibilitychange', schedule);
  for (const query of [wide, reducedMotion]) query.addEventListener('change', () => {
    describeMode();
    if (guided && !scrollEnabled()) showChapter(Math.max(0, chapter));
    schedule();
  });
  tour.querySelector('[data-tour-actions]').hidden = false;
  instruction.hidden = false;
  progress.hidden = false;
  describeMode();
  showChapter(0, 0);
  schedule();
}
