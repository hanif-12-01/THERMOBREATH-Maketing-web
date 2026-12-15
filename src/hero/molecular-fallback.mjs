function renderMolecularArtwork() {
  return `
    <svg class="mol-fallback-art" viewBox="0 0 1200 720" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="molGlowCore" cx="68%" cy="48%" r="42%">
          <stop offset="0%" stop-color="var(--mol-cyan)" stop-opacity="0.34" />
          <stop offset="55%" stop-color="var(--mol-teal)" stop-opacity="0.14" />
          <stop offset="100%" stop-color="var(--mol-cyan)" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="molGlassBead" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stop-color="#ffffff" stop-opacity="0.95" />
          <stop offset="55%" stop-color="var(--mol-cyan)" stop-opacity="0.52" />
          <stop offset="100%" stop-color="var(--mol-cobalt)" stop-opacity="0.82" />
        </radialGradient>
      </defs>

      <rect width="1200" height="720" fill="url(#molGlowCore)" />

      <!-- Orbital trajectories & selective molecular bonds -->
      <g class="mol-svg-orbits" fill="none" stroke="var(--mol-cyan)" stroke-opacity="0.24" stroke-width="1.4">
        <ellipse cx="835" cy="340" rx="285" ry="155" transform="rotate(-18 835 340)" />
        <ellipse cx="835" cy="340" rx="220" ry="200" transform="rotate(24 835 340)" stroke-dasharray="5 9" />
      </g>

      <g class="mol-svg-bonds" stroke="var(--mol-cobalt)" stroke-opacity="0.35" stroke-width="1.5">
        <line x1="760" y1="260" x2="860" y2="215" />
        <line x1="860" y1="215" x2="965" y2="285" />
        <line x1="760" y1="260" x2="820" y2="370" />
        <line x1="820" y1="370" x2="965" y2="285" />
        <line x1="820" y1="370" x2="735" y2="445" />
        <line x1="820" y1="370" x2="925" y2="440" />
        <line x1="690" y1="330" x2="760" y2="260" />
        <line x1="925" y1="440" x2="1015" y2="375" />
      </g>

      <!-- Signal wave ribbon revealed during fallback / signal state -->
      <g class="mol-svg-signal" fill="none" stroke="var(--mol-teal)" stroke-width="2.2">
        <path d="M 520 360 C 640 240, 740 460, 860 320 S 1020 270, 1170 350" />
        <path d="M 540 385 C 655 290, 765 445, 880 355 S 1030 300, 1170 370" stroke="var(--mol-cyan)" stroke-opacity="0.65" />
      </g>

      <!-- Asymmetric Glass Spheres -->
      <g class="mol-svg-nodes">
        <circle cx="820" cy="370" r="24" fill="url(#molGlassBead)" />
        <circle cx="760" cy="260" r="18" fill="url(#molGlassBead)" />
        <circle cx="860" cy="215" r="14" fill="url(#molGlassBead)" />
        <circle cx="965" cy="285" r="21" fill="url(#molGlassBead)" />
        <circle cx="925" cy="440" r="16" fill="url(#molGlassBead)" />
        <circle cx="735" cy="445" r="13" fill="url(#molGlassBead)" />
        <circle cx="690" cy="330" r="11" fill="url(#molGlassBead)" />
        <circle cx="1015" cy="375" r="15" fill="url(#molGlassBead)" />
      </g>

      <!-- Layered depth motes -->
      <g class="mol-svg-motes" fill="var(--mol-cyan)" fill-opacity="0.5">
        <circle cx="630" cy="210" r="3" />
        <circle cx="910" cy="170" r="2.5" />
        <circle cx="1050" cy="240" r="4" />
        <circle cx="660" cy="470" r="3.5" />
        <circle cx="1040" cy="490" r="3" />
        <circle cx="790" cy="520" r="2.5" />
      </g>
    </svg>`;
}

export function renderMolecularHero(icon) {
  return `
    <section class="hero hero--molecular" id="home" data-molecular-hero aria-labelledby="hero-title">
      <div class="mol-stage" data-mol-stage>
        <canvas class="mol-canvas" data-mol-canvas aria-hidden="true"></canvas>
        ${renderMolecularArtwork()}
        <div class="mol-drag-zone" data-mol-drag aria-label="Area eksplorasi 3D Molecular Core — seret untuk memutar"></div>
      </div>

      <div class="shell mol-shell">
        <div class="mol-copy">
          <p class="eyebrow mol-eyebrow">Aethera / Molecular Universe</p>
          <h1 id="hero-title">Membaca napas.<br><em>Membuka kemungkinan.</em></h1>
          <p class="mol-lead">Di balik setiap hembusan terdapat dunia mikroskopis yang tak terlihat. Aethera mengembangkan <strong>THERMOBREATH</strong> untuk meneliti bagaimana respons sensor terhadap campuran senyawa dalam napas dapat diterjemahkan menjadi data bagi riset skrining awal pneumonia.</p>
          <div class="mol-actions">
            <a class="button" href="#thermobreath">Jelajahi THERMOBREATH${icon('arrow')}</a>
            <a class="button secondary" href="#technology">Pelajari teknologinya${icon('arrow')}</a>
          </div>
        </div>
      </div>

      <div class="shell mol-hud-wrap">
        <div class="mol-hud" data-mol-hud>
          <div class="mol-hud-info">
            <span class="mol-stage-tag" data-mol-stage-code>STAGE A · THE INVISIBLE</span>
            <p class="mol-stage-text" data-mol-stage-text role="status">Visualisasi konseptual dunia molekuler dan respons sensor.</p>
          </div>
          <div class="mol-hud-controls">
            <button class="mol-btn-primary" type="button" data-mol-transform aria-pressed="false">
              ${icon('wave')}
              <span data-mol-transform-label>Jelajahi dunia molekuler</span>
            </button>
            <button class="mol-btn-secondary" type="button" data-mol-reset title="Kembalikan orientasi & inti molekuler" hidden>Reset</button>
            <button class="mol-btn-secondary" type="button" data-mol-pause aria-pressed="false" hidden>Jeda gerak</button>
          </div>
        </div>
      </div>
    </section>`;
}
