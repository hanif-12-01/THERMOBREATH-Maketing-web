import {
  CAMERA_PRESETS,
  CHALLENGE_VARIABLES,
  CHAPTERS,
  DISCLOSURE_TEXT,
  OVERVIEW_CAMERA,
  SUPPORTING_THESIS,
} from './chapter-registry.mjs';
import { HOTSPOTS, getHotspotById } from './hotspots.mjs';
import {
  createScienceWithinController,
  selectChallengeQuality,
} from './camera-controller.mjs';
import { createBiomedicalScene } from './biomedical-scene.mjs';

function renderFallbackSvg() {
  return `<svg class="sw-fallback-art" viewBox="0 0 1100 660" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="sw-aura-l" cx="38%" cy="46%" r="36%">
        <stop offset="0%" stop-color="var(--sw-cyan)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--sw-cyan)" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="sw-aura-r" cx="84%" cy="48%" r="24%">
        <stop offset="0%" stop-color="var(--sw-teal)" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="var(--sw-teal)" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="1100" height="660" fill="url(#sw-aura-l)"/>
    <rect width="1100" height="660" fill="url(#sw-aura-r)"/>
    <!-- Bilateral Lung Silhouettes (Right & Left with cardiac notch) -->
    <g stroke="var(--sw-cyan)" stroke-width="2" fill="var(--sw-cobalt)" fill-opacity="0.10">
      <path d="M402 152 C 330 148, 250 236, 232 356 C 218 456, 254 510, 336 498 C 384 490, 412 456, 418 396 L 420 202 Z"/>
      <path d="M472 152 C 542 148, 622 238, 642 358 C 654 452, 620 508, 542 500 C 504 494, 488 458, 492 424 C 508 398, 498 354, 456 322 L 456 202 Z"/>
    </g>
    <!-- Trachea & Bilateral Bronchial Tree -->
    <g stroke="var(--sw-teal)" stroke-linecap="round" opacity="0.82">
      <path d="M437 64 L 437 192" stroke-width="14" stroke-opacity="0.24"/>
      <path d="M437 64 L 437 192" stroke-width="2.5"/>
      <path d="M437 192 C 392 222, 344 268, 296 370" stroke-width="2.4"/>
      <path d="M356 266 C 322 246, 290 240, 266 244" stroke-width="1.8"/>
      <path d="M437 192 C 482 222, 534 274, 578 378" stroke-width="2.4"/>
      <path d="M518 262 C 554 242, 588 238, 608 242" stroke-width="1.8"/>
    </g>
    <!-- Alveolar Microscopic Clusters (Zone C) -->
    <g stroke="var(--sw-cyan)" stroke-width="1.6" fill="var(--sw-teal)" fill-opacity="0.16">
      <circle cx="556" cy="368" r="24"/>
      <circle cx="586" cy="396" r="19"/>
      <circle cx="536" cy="408" r="17"/>
      <circle cx="294" cy="378" r="22"/>
    </g>
    <!-- Molecular Field & Ex-Vivo Directed Particles -->
    <g fill="var(--sw-cyan)">
      <circle cx="152" cy="176" r="4.5" opacity="0.8"/>
      <circle cx="196" cy="240" r="3.5" opacity="0.7"/>
      <circle cx="678" cy="322" r="4" fill="var(--sw-teal)" opacity="0.72"/>
      <circle cx="742" cy="316" r="4.5" fill="var(--sw-teal)" opacity="0.82"/>
      <circle cx="808" cy="310" r="5" fill="var(--sw-cyan)" opacity="0.86"/>
    </g>
    <path d="M645 314 C 718 308, 780 306, 858 308" stroke="var(--sw-teal)" stroke-width="2" stroke-dasharray="6 8" opacity="0.65"/>
    <!-- Zone E: External Conceptual Sensor Plate + Digital Signal Waveforms -->
    <g>
      <rect x="862" y="218" width="110" height="176" rx="16" fill="var(--sw-cobalt)" fill-opacity="0.14" stroke="var(--sw-teal)" stroke-width="2"/>
      <path d="M884 260h66M884 306h66M884 352h66M906 236v140M938 236v140" stroke="var(--sw-cyan)" stroke-width="1" opacity="0.45"/>
      <path d="M978 286 Q 1006 244, 1034 286 T 1086 286" stroke="var(--sw-teal)" stroke-width="2.4" fill="none" opacity="0.88"/>
      <path d="M978 326 Q 1008 302, 1038 326 T 1086 326" stroke="var(--sw-cyan)" stroke-width="2" fill="none" opacity="0.74"/>
    </g>
  </svg>`;
}

export function renderScienceWithin(icon) {
  return `<section class="section science-within" id="the-science-within" data-science-within aria-labelledby="problem-title">
    <div class="shell sw-header">
      <div class="sw-head-left">
        <p class="eyebrow">02 / THE SCIENCE WITHIN</p>
        <p class="sw-tagline">Exploring the Invisible World of Breath</p>
        <h2 id="problem-title">Yang tak terlihat, layak dipahami.</h2>
        <p class="sw-supporting-thesis">${SUPPORTING_THESIS}</p>
      </div>
      <div class="sw-head-right">
        <p class="intro">Setiap hembusan napas membawa campuran senyawa yang dapat menjadi objek penelitian. Namun, memahami informasi tersebut membutuhkan metode pengambilan sampel, sensor, dan pengolahan data yang tepat.</p>
        <p class="sw-context-note">Evaluasi pneumonia memerlukan penilaian klinis dan, bila diperlukan, pemeriksaan lanjutan. Pemantauan paparan debu dan polutan kerja serta penelitian skrining pneumonia memiliki tujuan evaluasi yang berbeda.</p>
        <a class="text-link" href="https://www.who.int/news-room/fact-sheets/detail/pneumonia">Latar belakang pneumonia dari WHO ${icon('diagonal')}</a>
      </div>
    </div>

    <div class="shell sw-hybrid-shell">
      <div class="sw-layout">
        <div class="sw-story" data-sw-story>
          ${CHAPTERS.map((ch, idx) => `
            <article class="sw-chapter" data-sw-chapter="${idx}" id="${ch.id}" tabindex="-1">
              <div class="sw-ch-head">
                <span class="sw-ch-kicker">${ch.kicker}</span>
                <button type="button" class="sw-ch-focus-btn" data-sw-focus-chapter="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}">Fokuskan bab</button>
              </div>
              <h3>${ch.title}</h3>
              <p>${ch.description}</p>
              <p class="sw-ch-note">${ch.note}</p>
              ${ch.hasVariables ? `
                <div class="sw-variables" role="group" aria-label="Variabel tantangan pengukuran napas">
                  ${CHALLENGE_VARIABLES.map((v, vi) => `
                    <button type="button" class="sw-var-chip" data-sw-var="${v.id}" aria-pressed="${vi === 0 ? 'true' : 'false'}">${v.label}</button>
                  `).join('')}
                </div>
                <p class="sw-var-detail" data-sw-var-detail>${CHALLENGE_VARIABLES[0].summary}</p>
              ` : ''}
              ${ch.hasWhoLink ? `
                <p class="sw-ch-link"><a class="text-link" href="https://www.who.int/news-room/fact-sheets/detail/pneumonia">Referensi WHO tentang pneumonia ${icon('diagonal')}</a></p>
              ` : ''}
              ${ch.hasCta ? `
                <div class="sw-ch-cta">
                  <a class="button" href="${ch.ctaHref}">${ch.ctaLabel} ${icon('arrow')}</a>
                </div>
              ` : ''}
            </article>
          `).join('')}
        </div>

        <div class="sw-sticky-col">
          <div class="sw-stage" data-sw-stage>
            <canvas class="sw-canvas" data-sw-canvas aria-hidden="true"></canvas>
            ${renderFallbackSvg()}

            <div class="sw-drag-surface" data-sw-drag aria-label="Area anatomi 3D interaktif, geser untuk eksplorasi manual"></div>

            <div class="sw-topbar">
              <div class="sw-status-group">
                <span class="sw-mode-badge" data-sw-mode-badge>Alur Terpandu · Bab 01 / 05</span>
                <button type="button" class="sw-mode-toggle" data-sw-mode-toggle>Jelajahi secara manual</button>
              </div>
              <div class="sw-toolbar" role="group" aria-label="Kontrol kamera eksplorasi ilmiah">
                <button type="button" class="sw-ctrl" data-sw-zoom-out aria-label="Perkecil tampilan">−</button>
                <button type="button" class="sw-ctrl" data-sw-zoom-in aria-label="Perbesar tampilan">+</button>
                <button type="button" class="sw-ctrl sw-ctrl--text" data-sw-reset>Reset tampilan</button>
                <button type="button" class="sw-ctrl sw-ctrl--text" data-sw-pause aria-pressed="false">Jeda gerak</button>
              </div>
            </div>

            <div class="sw-pins" data-sw-pins>
              ${HOTSPOTS.map((spot) => `
                <button
                  type="button"
                  class="sw-pin"
                  style="--px:${spot.svgAnchor[0]}%;--py:${spot.svgAnchor[1]}%"
                  data-sw-pin="${spot.id}"
                  aria-pressed="false"
                  aria-controls="sw-observatory-card"
                >
                  <span class="sw-pin-code">${spot.code}</span>
                  <span class="sw-pin-label">${spot.shortLabel}</span>
                </button>
              `).join('')}
            </div>

            <div class="sw-observatory-tray" id="sw-observatory-card" data-sw-tray aria-live="polite">
              <div class="sw-tray-main">
                <div class="sw-tray-meta">
                  <span class="sw-tray-kicker" data-sw-tray-kicker>CHAPTER 01 — THE INVISIBLE WORLD</span>
                  <div class="sw-presets" data-sw-presets role="group" aria-label="Preset kamera cepat">
                    <button type="button" class="sw-preset" data-sw-preset="overview">Overview</button>
                    <button type="button" class="sw-preset" data-sw-preset="anatomy">Anatomi</button>
                    <button type="button" class="sw-preset" data-sw-preset="microscopic">Mikroskopis</button>
                    <button type="button" class="sw-preset" data-sw-preset="sensor">Sensor</button>
                  </div>
                </div>
                <h3 data-sw-tray-title>Setiap napas menyimpan informasi.</h3>
                <p data-sw-tray-desc>Gulir untuk mengikuti 5 bab cerita ilmiah atau klik "Jelajahi secara manual" dan pilih titik A–G.</p>
                <div class="sw-tray-links">
                  <a class="text-link" data-sw-tray-who href="https://www.who.int/news-room/fact-sheets/detail/pneumonia" hidden>Latar belakang pneumonia dari WHO ${icon('diagonal')}</a>
                  <a class="button secondary sw-tray-cta" data-sw-tray-cta href="#thermobreath" hidden>Jelajahi THERMOBREATH ${icon('arrow')}</a>
                </div>
              </div>
              <div class="sw-scroll-meter" aria-hidden="true"><span data-sw-meter></span></div>
            </div>
          </div>

          <nav class="sw-chapter-strip" aria-label="Navigasi lima bab ilmiah">
            ${CHAPTERS.map((ch, idx) => `
              <button type="button" class="sw-strip-btn" data-sw-nav-chapter="${idx}" aria-pressed="${idx === 0 ? 'true' : 'false'}">
                <span class="sw-strip-num">${ch.num}</span>
                <span class="sw-strip-text">${ch.shortLabel}</span>
              </button>
            `).join('')}
          </nav>

          <nav class="sw-hotspot-strip" aria-label="Navigasi titik ilmiah A sampai G">
            ${HOTSPOTS.map((spot) => `
              <button type="button" class="sw-hs-btn" data-sw-nav-hotspot="${spot.id}" aria-pressed="false">
                <span class="sw-hs-code">${spot.code}</span>
                <span>${spot.shortLabel}</span>
              </button>
            `).join('')}
          </nav>

          <div class="sw-meta-row">
            <p class="sw-disclosure">${DISCLOSURE_TEXT}</p>
            <p class="sw-progress-text" data-sw-explored>0 dari ${HOTSPOTS.length} titik ilmiah dijelajahi</p>
          </div>
        </div>
      </div>

      <ol class="sw-noscript-hotspots">
        ${HOTSPOTS.map((spot) => `
          <li>
            <strong>Titik ${spot.code} — ${spot.title}:</strong> ${spot.description}
            ${spot.sourceUrl ? `<a href="${spot.sourceUrl}">${spot.sourceLabel}</a>` : ''}
            ${spot.ctaHref ? `<a href="${spot.ctaHref}">${spot.ctaLabel}</a>` : ''}
          </li>
        `).join('')}
      </ol>
    </div>
  </section>`;
}

export function activateScienceWithin(sectionRoot, reducedMotionMedia) {
  if (!sectionRoot) return () => {};
  sectionRoot.dataset.swReady = 'true';

  const storyEl = sectionRoot.querySelector('[data-sw-story]');
  const chapterCards = [...sectionRoot.querySelectorAll('[data-sw-chapter]')];
  const chapterFocusBtns = [...sectionRoot.querySelectorAll('[data-sw-focus-chapter]')];
  const chapterNavBtns = [...sectionRoot.querySelectorAll('[data-sw-nav-chapter]')];
  const stageEl = sectionRoot.querySelector('[data-sw-stage]');
  const canvasEl = sectionRoot.querySelector('[data-sw-canvas]');
  const pinsLayer = sectionRoot.querySelector('[data-sw-pins]');
  const dragSurface = sectionRoot.querySelector('[data-sw-drag]');

  const modeBadgeEl = sectionRoot.querySelector('[data-sw-mode-badge]');
  const modeToggleBtn = sectionRoot.querySelector('[data-sw-mode-toggle]');
  const zoomOutBtn = sectionRoot.querySelector('[data-sw-zoom-out]');
  const zoomInBtn = sectionRoot.querySelector('[data-sw-zoom-in]');
  const resetBtn = sectionRoot.querySelector('[data-sw-reset]');
  const pauseBtn = sectionRoot.querySelector('[data-sw-pause]');

  const pinButtons = [...sectionRoot.querySelectorAll('[data-sw-pin]')];
  const hotspotNavBtns = [...sectionRoot.querySelectorAll('[data-sw-nav-hotspot]')];
  const presetBtns = [...sectionRoot.querySelectorAll('[data-sw-preset]')];
  const varBtns = [...sectionRoot.querySelectorAll('[data-sw-var]')];
  const varDetailEl = sectionRoot.querySelector('[data-sw-var-detail]');

  const trayKickerEl = sectionRoot.querySelector('[data-sw-tray-kicker]');
  const trayTitleEl = sectionRoot.querySelector('[data-sw-tray-title]');
  const trayDescEl = sectionRoot.querySelector('[data-sw-tray-desc]');
  const trayWhoEl = sectionRoot.querySelector('[data-sw-tray-who]');
  const trayCtaEl = sectionRoot.querySelector('[data-sw-tray-cta]');
  const meterEl = sectionRoot.querySelector('[data-sw-meter]');
  const exploredEl = sectionRoot.querySelector('[data-sw-explored]');

  let scene = null;
  let webglInitialized = false;
  let webglFailed = false;
  let inViewport = false;
  let rafId = 0;
  let lastTs = 0;

  const quality = selectChallengeQuality({
    reducedMotion: Boolean(reducedMotionMedia?.matches),
    viewportWidth: window.innerWidth,
    deviceMemory: navigator.deviceMemory ?? 8,
    hardwareConcurrency: navigator.hardwareConcurrency ?? 8,
    saveData: Boolean(navigator.connection?.saveData),
  });

  const controller = createScienceWithinController({
    reducedMotion: Boolean(reducedMotionMedia?.matches),
    webglAvailable: true,
    theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
    qualityLevel: quality.tier,
  });

  function applyFallbackMode() {
    webglFailed = true;
    controller.setWebglAvailable(false);
    sectionRoot.classList.remove('is-webgl');
    sectionRoot.classList.add('is-fallback');
  }

  function updatePinPositions() {
    if (!scene || !stageEl || webglFailed) {
      for (const btn of pinButtons) {
        const spot = getHotspotById(btn.dataset.swPin);
        if (!spot) continue;
        btn.style.left = `${spot.svgAnchor[0]}%`;
        btn.style.top = `${spot.svgAnchor[1]}%`;
        btn.style.opacity = '1';
      }
      return;
    }

    const w = pinsLayer?.clientWidth || canvasEl?.clientWidth || stageEl.clientWidth || 1;
    const h = pinsLayer?.clientHeight || canvasEl?.clientHeight || stageEl.clientHeight || 1;
    const topSafe = 66;
    const bottomSafe = w >= 768 ? 172 : 34;

    for (const btn of pinButtons) {
      const spot = getHotspotById(btn.dataset.swPin);
      if (!spot) continue;
      const proj = scene.projectPoint(spot.anchor3d);
      btn.style.opacity = proj.visible ? '1' : '0.24';
      const clampedX = Math.min(w - 54, Math.max(44, proj.xPx));
      const clampedY = Math.min(h - bottomSafe, Math.max(topSafe, proj.yPx));
      btn.style.left = `${clampedX.toFixed(1)}px`;
      btn.style.top = `${clampedY.toFixed(1)}px`;
    }
  }

  function syncUi(snap) {
    sectionRoot.dataset.swMode = snap.interactionMode;
    sectionRoot.dataset.swOwner = snap.cameraOwner;
    sectionRoot.dataset.swActiveChapter = String(snap.activeChapter);
    sectionRoot.classList.toggle('is-manual', snap.interactionMode === 'manual');
    sectionRoot.classList.toggle('is-paused', snap.paused);

    if (modeBadgeEl) {
      modeBadgeEl.textContent =
        snap.interactionMode === 'manual'
          ? `Eksplorasi Manual · ${snap.chapter.num} / 0${CHAPTERS.length}`
          : `Alur Terpandu · ${snap.chapter.num} / 0${CHAPTERS.length}`;
    }
    if (modeToggleBtn) {
      modeToggleBtn.textContent =
        snap.interactionMode === 'manual'
          ? 'Kembali ke alur cerita'
          : 'Jelajahi secara manual';
      modeToggleBtn.setAttribute('aria-pressed', String(snap.interactionMode === 'manual'));
    }
    if (pauseBtn) {
      pauseBtn.hidden = snap.reducedMotion || webglFailed;
      pauseBtn.setAttribute('aria-pressed', String(snap.paused));
      pauseBtn.textContent = snap.paused ? 'Lanjutkan gerak' : 'Jeda gerak';
    }
    if (resetBtn) {
      const moved =
        snap.interactionMode === 'manual' &&
        (Math.abs(snap.camera.yaw - OVERVIEW_CAMERA.yaw) > 0.02 ||
          Math.abs(snap.camera.pitch - OVERVIEW_CAMERA.pitch) > 0.02 ||
          Math.abs(snap.camera.dist - OVERVIEW_CAMERA.dist) > 0.08 ||
          Boolean(snap.activeHotspotId));
      resetBtn.disabled = !moved && snap.interactionMode === 'guided';
    }

    chapterCards.forEach((card, i) => {
      card.classList.toggle('is-active', i === snap.activeChapter);
    });
    chapterFocusBtns.forEach((btn, i) => {
      btn.setAttribute('aria-pressed', String(i === snap.activeChapter));
    });
    chapterNavBtns.forEach((btn, i) => {
      btn.classList.toggle('is-active', i === snap.activeChapter);
      btn.setAttribute('aria-pressed', String(i === snap.activeChapter));
    });

    const activeSpot = snap.activeHotspot;
    if (activeSpot) {
      if (trayKickerEl) trayKickerEl.textContent = `HOTSPOT ${activeSpot.code} · ${snap.chapter.num} / 0${CHAPTERS.length}`;
      if (trayTitleEl) trayTitleEl.textContent = activeSpot.title;
      if (trayDescEl) trayDescEl.textContent = activeSpot.description;
      if (trayWhoEl) {
        trayWhoEl.hidden = !activeSpot.sourceUrl;
        if (activeSpot.sourceUrl) trayWhoEl.href = activeSpot.sourceUrl;
      }
      if (trayCtaEl) {
        trayCtaEl.hidden = !activeSpot.ctaHref;
        if (activeSpot.ctaHref) trayCtaEl.href = activeSpot.ctaHref;
      }
    } else {
      if (trayKickerEl) trayKickerEl.textContent = snap.chapter.kicker;
      if (trayTitleEl) trayTitleEl.textContent = snap.chapter.title;
      if (trayDescEl) {
        trayDescEl.textContent =
          snap.interactionMode === 'manual'
            ? 'Mode manual aktif: geser untuk memutar anatomi paru-paru 3D, perbesar detail, atau pilih titik ilmiah A–G.'
            : snap.chapter.note;
      }
      if (trayWhoEl) trayWhoEl.hidden = true;
      if (trayCtaEl) {
        trayCtaEl.hidden = !snap.chapter.hasCta;
        if (snap.chapter.ctaHref) trayCtaEl.href = snap.chapter.ctaHref;
      }
    }

    if (meterEl) {
      meterEl.style.transform = `scaleX(${Math.max(0.06, snap.scrollProgress).toFixed(3)})`;
    }
    if (exploredEl) {
      exploredEl.textContent = `${snap.exploredCount} dari ${snap.totalHotspots} titik ilmiah dijelajahi`;
    }

    const activeVar = CHALLENGE_VARIABLES.find((v) => v.id === snap.activeVariable);
    if (activeVar && varDetailEl) varDetailEl.textContent = activeVar.summary;
    for (const btn of varBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.swVar === snap.activeVariable));
    }

    for (const btn of pinButtons) {
      const id = btn.dataset.swPin;
      const isAct = snap.activeHotspotId === id;
      btn.classList.toggle('is-active', isAct);
      btn.classList.toggle('is-explored', snap.exploredHotspots.includes(id));
      btn.setAttribute('aria-pressed', String(isAct));
    }
    for (const btn of hotspotNavBtns) {
      const id = btn.dataset.swNavHotspot;
      const isAct = snap.activeHotspotId === id;
      btn.classList.toggle('is-active', isAct);
      btn.classList.toggle('is-explored', snap.exploredHotspots.includes(id));
      btn.setAttribute('aria-pressed', String(isAct));
    }
  }

  function renderFrame(dt = 0.016) {
    const snap = controller.step(dt);
    syncUi(snap);
    if (scene && !webglFailed) {
      scene.render(snap, dt);
      updatePinPositions();
    }
    return snap;
  }

  function scheduleLoop() {
    if (rafId || !inViewport || document.hidden || !webglInitialized || webglFailed) return;
    const snap = controller.getSnapshot();
    const needsTween = snap.transitionStatus === 'active' || snap.cameraOwner === 'manual';
    if (snap.reducedMotion && !needsTween) return;
    if (snap.paused && !needsTween) return;
    rafId = requestAnimationFrame(tick);
  }

  function tick(ts) {
    rafId = 0;
    const dt = lastTs ? Math.min(0.2, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    const snap = renderFrame(dt);
    const keep =
      inViewport &&
      !document.hidden &&
      ((snap.motionEnabled && !snap.paused) || snap.transitionStatus === 'active' || snap.cameraOwner === 'manual');
    if (keep) rafId = requestAnimationFrame(tick);
  }

  function initWebglIfNeeded() {
    if (webglInitialized || webglFailed || !(canvasEl instanceof HTMLCanvasElement)) return;
    webglInitialized = true;
    try {
      scene = createBiomedicalScene(canvasEl, {
        quality,
        theme: document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
        onContextLost: applyFallbackMode,
      });
      if (canvasEl && stageEl) {
        scene.resize(
          canvasEl.clientWidth || stageEl.clientWidth,
          canvasEl.clientHeight || stageEl.clientHeight,
          window.devicePixelRatio || 1,
        );
      }
      sectionRoot.classList.add('is-webgl');
      sectionRoot.classList.remove('is-fallback');
      renderFrame(0.016);
      scheduleLoop();
    } catch {
      applyFallbackMode();
      renderFrame(0.016);
    }
  }

  // Reversible scroll progress anchored directly to sticky observatory travel (zero scroll-hijacking)
  function computeScrollProgress() {
    if (!storyEl) return 0;
    const rect = storyEl.getBoundingClientRect();
    const stickyTop = 86;
    const stageH = stageEl ? stageEl.getBoundingClientRect().height : 580;
    const travel = Math.max(240, rect.height - stageH * 0.9);
    return Math.min(1, Math.max(0, (stickyTop - rect.top) / travel));
  }

  const onScroll = () => {
    const nextProgress = computeScrollProgress();
    const prevSnap = controller.getSnapshot();
    controller.setScrollProgress(nextProgress);
    const curSnap = controller.getSnapshot();
    if (prevSnap.scrollProgress !== curSnap.scrollProgress) {
      renderFrame(0);
    }
  };
  window.addEventListener('scroll', onScroll, { passive: true });

  let lazyObserver = null;
  let activeObserver = null;
  if ('IntersectionObserver' in window) {
    lazyObserver = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        lazyObserver.disconnect();
        initWebglIfNeeded();
      }
    }, { rootMargin: '280px 0px' });
    lazyObserver.observe(sectionRoot);

    activeObserver = new IntersectionObserver((entries) => {
      inViewport = entries.some((e) => e.isIntersecting);
      controller.setVisible(inViewport);
      if (inViewport) {
        lastTs = 0;
        initWebglIfNeeded();
        onScroll();
        renderFrame(0);
        scheduleLoop();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }, { threshold: 0.02 });
    activeObserver.observe(sectionRoot);
  } else {
    inViewport = true;
    controller.setVisible(true);
    initWebglIfNeeded();
  }

  // Manual Drag & Touch Orbit (preserves vertical page scroll via touch-action: pan-y)
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  const onPointerDown = (event) => {
    if (event.button && event.button !== 0) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    dragSurface?.classList.add('is-dragging');
    dragSurface?.setPointerCapture?.(event.pointerId);
    controller.startDrag();
    renderFrame(0);
    scheduleLoop();
  };
  const onPointerMove = (event) => {
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      const nx = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      controller.setPointer(nx, ny);
    }
    if (dragging) {
      const dx = event.clientX - lastX;
      const dy = event.clientY - lastY;
      lastX = event.clientX;
      lastY = event.clientY;
      controller.dragBy(dx, dy);
      renderFrame(0);
    }
  };
  const onPointerUp = (event) => {
    if (!dragging) return;
    dragging = false;
    dragSurface?.classList.remove('is-dragging');
    dragSurface?.releasePointerCapture?.(event.pointerId);
    controller.endDrag();
    renderFrame(0);
    scheduleLoop();
  };
  const onPointerLeave = () => controller.clearPointer();

  dragSurface?.addEventListener('pointerdown', onPointerDown);
  dragSurface?.addEventListener('pointermove', onPointerMove);
  dragSurface?.addEventListener('pointerup', onPointerUp);
  dragSurface?.addEventListener('pointercancel', onPointerUp);
  dragSurface?.addEventListener('pointerleave', onPointerLeave);
  dragSurface?.addEventListener('dblclick', () => {
    controller.resetCamera();
    renderFrame(0);
    scheduleLoop();
  });

  // Ctrl/Meta+Wheel zoom only — never traps normal page scroll
  const onWheel = (event) => {
    if (!event.ctrlKey && !event.metaKey) return;
    event.preventDefault();
    controller.zoomBy(event.deltaY * 0.004);
    renderFrame(0);
  };
  stageEl?.addEventListener('wheel', onWheel, { passive: false });

  // Button bindings
  modeToggleBtn?.addEventListener('click', () => {
    const snap = controller.getSnapshot();
    if (snap.interactionMode === 'manual') {
      controller.returnToGuided();
    } else {
      controller.enterManualMode();
    }
    renderFrame(0.016);
    scheduleLoop();
  });

  zoomInBtn?.addEventListener('click', () => {
    controller.stepZoom(1);
    renderFrame(0);
  });
  zoomOutBtn?.addEventListener('click', () => {
    controller.stepZoom(-1);
    renderFrame(0);
  });
  resetBtn?.addEventListener('click', () => {
    controller.resetCamera();
    renderFrame(0.016);
    scheduleLoop();
  });
  pauseBtn?.addEventListener('click', () => {
    controller.togglePause();
    lastTs = 0;
    renderFrame(0);
    scheduleLoop();
  });

  const handleSelectChapter = (idx) => {
    controller.selectChapter(idx, { manual: true });
    renderFrame(0.016);
    scheduleLoop();
  };
  for (const btn of chapterFocusBtns) {
    btn.addEventListener('click', () => handleSelectChapter(Number(btn.dataset.swFocusChapter)));
  }
  for (const btn of chapterNavBtns) {
    btn.addEventListener('click', () => handleSelectChapter(Number(btn.dataset.swNavChapter)));
  }

  const handleSelectHotspot = (id) => {
    controller.selectHotspot(id);
    renderFrame(0.016);
    scheduleLoop();
  };
  for (const btn of pinButtons) {
    btn.addEventListener('click', () => handleSelectHotspot(btn.dataset.swPin));
  }
  for (const btn of hotspotNavBtns) {
    btn.addEventListener('click', () => handleSelectHotspot(btn.dataset.swNavHotspot));
  }

  for (const btn of presetBtns) {
    btn.addEventListener('click', () => {
      controller.applyPreset(btn.dataset.swPreset || CAMERA_PRESETS.overview);
      renderFrame(0.016);
      scheduleLoop();
    });
  }
  for (const btn of varBtns) {
    btn.addEventListener('click', () => {
      controller.setVariable(btn.dataset.swVar);
      renderFrame(0);
    });
  }

  // Dual Theme Continuity
  const onThemeChange = (event) => {
    const nextTheme = event.detail?.theme || document.documentElement.dataset.theme || 'light';
    controller.setTheme(nextTheme);
    if (scene) {
      scene.setTheme(nextTheme);
    }
    renderFrame(0);
  };
  window.addEventListener('aethera-theme-change', onThemeChange);

  // Keyboard navigation
  const onKeyDown = (event) => {
    if (!document.activeElement?.closest('[data-science-within]')) return;
    if (event.key === 'Escape') {
      controller.returnToGuided();
      renderFrame(0.016);
      scheduleLoop();
    } else if (event.key === 'ArrowRight') {
      const idx = (controller.getSnapshot().activeChapter + 1) % CHAPTERS.length;
      handleSelectChapter(idx);
    } else if (event.key === 'ArrowLeft') {
      const idx = (controller.getSnapshot().activeChapter - 1 + CHAPTERS.length) % CHAPTERS.length;
      handleSelectChapter(idx);
    }
  };
  sectionRoot.addEventListener('keydown', onKeyDown);

  let resizeObserver = null;
  const onResize = () => {
    if (scene && canvasEl && stageEl) {
      scene.resize(
        canvasEl.clientWidth || stageEl.clientWidth,
        canvasEl.clientHeight || stageEl.clientHeight,
        window.devicePixelRatio || 1,
      );
      renderFrame(0);
    }
  };
  if ('ResizeObserver' in window && stageEl) {
    resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(stageEl);
  }
  window.addEventListener('resize', onResize);

  const onVisibility = () => {
    if (document.hidden && rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (!document.hidden && inViewport) {
      lastTs = 0;
      scheduleLoop();
    }
  };
  document.addEventListener('visibilitychange', onVisibility);

  const onReducedMotionChange = () => {
    controller.setReducedMotion(Boolean(reducedMotionMedia?.matches));
    renderFrame(0);
  };
  reducedMotionMedia?.addEventListener?.('change', onReducedMotionChange);

  // Initial sync
  syncUi(controller.getSnapshot());
  updatePinPositions();

  // Clean read-only QA & automation API
  window.__aetheraScienceWithin = {
    getState: () => ({
      ...controller.getSnapshot(),
      mode: webglFailed ? 'fallback' : webglInitialized ? 'webgl2' : 'pending',
    }),
    enterManualMode: () => { controller.enterManualMode(); renderFrame(0); },
    returnToGuided: () => { controller.returnToGuided(); renderFrame(0.016); scheduleLoop(); },
    selectChapter: (i) => handleSelectChapter(i),
    selectHotspot: (id) => handleSelectHotspot(id),
    resetCamera: () => { controller.resetCamera(); renderFrame(0.016); scheduleLoop(); },
    togglePause: () => { controller.togglePause(); renderFrame(0); scheduleLoop(); },
    forceInit: () => initWebglIfNeeded(),
  };

  return () => {
    if (rafId) cancelAnimationFrame(rafId);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('aethera-theme-change', onThemeChange);
    document.removeEventListener('visibilitychange', onVisibility);
    sectionRoot.removeEventListener('keydown', onKeyDown);
    lazyObserver?.disconnect();
    activeObserver?.disconnect();
    resizeObserver?.disconnect();
    scene?.dispose();
  };
}
