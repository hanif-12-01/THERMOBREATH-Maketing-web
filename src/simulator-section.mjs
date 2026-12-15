import { model, views } from './product.mjs';

export const signalFile = './demo/thermobreath-simulated-signals.json';

export function renderSimulator() {
  const device = views[0];
  return `<section class="shell simulator-section" id="simulator" aria-labelledby="simulator-title">
    <header class="sim-heading">
      <div><p class="eyebrow" lang="en">Try the Virtual Device</p><h2 id="simulator-title">THERMOBREATH Live Device Experience</h2></div>
      <p class="intro">Jelajahi bagaimana perangkat mengubah sampel napas menjadi respons sensor.</p>
    </header>
    <div class="simulator" data-simulator data-source="${signalFile}" data-model="${model.path}" data-runtime="${model.runtime}" data-animation="${model.animation}">
      <div class="sim-body">
        <div class="sim-disclosure-bar">
          <p class="sim-notice" lang="en">Interactive Concept Demonstration — Simulated Data.</p>
          <p class="sim-disclaimer">SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.</p>
        </div>
        <p class="sim-load-status" data-sim-loading role="status" hidden></p>
        <button class="small-control" type="button" data-sim-retry hidden>Coba muat ulang</button>
        <div class="sim-fallback" data-sim-fallback>
          <noscript><p>Aktifkan JavaScript untuk memutar data sintetis di simulator.</p></noscript>
          <ol>
            <li><strong>Baseline.</strong> Respons awal sensor menjadi acuan.</li>
            <li><strong>Exposure.</strong> Respons berubah saat paparan campuran gas disimulasikan.</li>
            <li><strong>Recovery.</strong> Setelah paparan berhenti, respons bergerak mendekati kondisi awal.</li>
          </ol>
        </div>
        <div data-sim-interface hidden>
          <div class="sim-grid">
            <div class="sim-device">
              <div class="sim-device-head">
                <span class="sim-device-mode" data-sim-device-mode>Menyiapkan 3D…</span>
                <span class="sim-stage-pill" data-sim-stage-pill>SIAP — DEMO</span>
              </div>
              <div class="sim-viewport" data-sim-viewport>
                <div class="viewport-grid" aria-hidden="true"></div>
                <svg class="sim-3d-overlay" data-sim-overlay aria-hidden="true" focusable="false">
                  <path class="sim-gas-path" data-sim-gas-path d="" style="display:none"/>
                  <path class="sim-outlet-path" data-sim-outlet-path d="" style="display:none"/>
                  <g data-sim-gas-particles style="display:none"></g>
                  <path class="sim-elec-path" data-sim-elec-path d="" style="display:none"/>
                  <g data-sim-elec-pulses style="display:none"></g>
                  <circle class="sim-mos-pulse" data-sim-mos-pulse cx="0" cy="0" r="16" style="display:none"/>
                </svg>
                <div class="sim-visual-fallback" data-sim-visual-fallback hidden>
                  <div class="sim-fb-stage" data-sim-fb-stage>
                    <img src="${device.image}" alt="${device.alt}" width="1000" height="1000" loading="lazy" decoding="async">
                    <svg class="sim-fb-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                      <path class="sim-gas-path" data-sim-fb-gas d="" style="display:none"/>
                      <path class="sim-elec-path" data-sim-fb-elec d="" style="display:none"/>
                      <circle class="sim-mos-pulse" data-sim-fb-mos cx="63.78" cy="41.54" r="4.5" style="display:none"/>
                    </svg>
                  </div>
                  <span class="sim-fb-badge" data-sim-fb-badge>Mode ilustrasi bertahap (non-3D)</span>
                </div>
              </div>
              <div class="sim-overlay-legend" aria-hidden="true">
                <span class="legend-gas">Aliran sampel (konsep)</span>
                <span class="legend-elec">Sinyal elektronik (konsep)</span>
              </div>
              <div class="sim-device-toolbar" role="group" aria-label="Kontrol kamera dan model perangkat">
                <button type="button" class="small-control" data-sim-camera-mode>Jelajahi manual</button>
                <button type="button" class="small-control" data-sim-camera-reset>Reset kamera</button>
                <div class="zoom-controls" role="group" aria-label="Zoom perangkat simulator">
                  <button type="button" data-sim-zoom="out" aria-label="Perkecil perangkat">−</button>
                  <button type="button" data-sim-zoom="in" aria-label="Perbesar perangkat">+</button>
                </div>
                <button type="button" class="small-control" data-sim-cutaway aria-pressed="false" hidden>Buka casing</button>
              </div>
              <p class="sim-inspected" data-sim-inspected hidden></p>
              <p class="sim-device-hint" data-sim-hint>Tekan Mulai Simulasi atau tombol operasi perangkat untuk menjelajahi cara kerja THERMOBREATH.</p>
              <figure class="sim-pathway">
                <figcaption>
                  <span>Jalur sampel ilustratif</span>
                  <svg viewBox="0 0 280 35" aria-hidden="true" focusable="false">
                    <path class="sim-air-guide" d="M14 17.5H266"/>
                    <path class="sim-airflow" d="M14 17.5H266"/>
                    <circle cx="14" cy="17.5" r="5"/><circle data-sim-chamber cx="140" cy="17.5" r="7"/><circle cx="266" cy="17.5" r="5"/>
                  </svg>
                  <div><span>Mouthpiece</span><span>Ruang sensor</span><span>Keluar</span></div>
                </figcaption>
              </figure>
              <div class="sim-lcd">
                <div class="sim-lcd-head"><span>LCD VIRTUAL · SINKRON PERANGKAT</span><span>DEMO</span></div>
                <strong data-sim-lcd>Siap — Demo Simulasi</strong>
                <svg class="sim-lcd-trace" viewBox="0 0 220 45" aria-hidden="true" focusable="false">
                  <path d="M0 22.5H220" /><path data-sim-mini d="" />
                </svg>
                <div class="sim-meter"><progress data-sim-progress aria-label="Kemajuan simulasi" max="100" value="0"></progress><span data-sim-percent aria-hidden="true">0%</span></div>
              </div>
            </div>
            <div class="sim-analysis">
              <h3 data-sim-phase-title>Siap menjalankan simulasi</h3>
              <p class="sim-phase-description" data-sim-explanation>Tekan Mulai Simulasi atau tombol operasi perangkat untuk menjelajahi cara kerja THERMOBREATH.</p>
              <span class="visually-hidden" role="status" data-sim-announcement></span>
              <div class="sim-controls" role="group" aria-label="Kontrol simulator">
                <button type="button" class="button" data-sim-primary>Mulai simulasi</button>
                <button type="button" class="small-control" data-sim-next>Mulai per fase</button>
                <button type="button" class="small-control" data-sim-reset>Reset</button>
              </div>
              <figure class="sim-chart">
                <figcaption><h4 data-sim-chart-title>Respons sensor (kΩ)</h4><p>Durasi visual dipercepat untuk demonstrasi.</p></figcaption>
                <div class="sim-chart-options" role="group" aria-label="Tampilan grafik">
                  <button type="button" class="small-control" data-sim-scale="raw" aria-pressed="true">Resistansi</button>
                  <button type="button" class="small-control" data-sim-scale="relative" aria-pressed="false">Respons relatif</button>
                </div>
                <svg viewBox="0 0 520 200" aria-hidden="true" focusable="false">
                  <g data-sim-grid></g>
                  <path data-sim-trace="0" d=""/><path data-sim-trace="1" d=""/>
                </svg>
                <div class="sim-legend" aria-hidden="true"><span>MOS 1</span><span>MOS 2</span></div>
                <p class="sim-readings" data-sim-readings>Grafik akan diisi saat simulasi dimulai.</p>
              </figure>
              <div class="sim-results" data-sim-results hidden>
                <p data-sim-results-note>Akuisisi perangkat konseptual diteruskan ke pengolahan sinyal Python (TASK-HW-SW-001) untuk mengekstrak fitur dasar bagi riset AI.</p>
                <details class="sim-features">
                  <summary>Lihat ringkasan fitur sinyal <span class="plus" aria-hidden="true"></span></summary>
                  <table>
                    <caption class="visually-hidden">Fitur dua kanal ilustratif dari TASK-HW-SW-001</caption>
                    <thead><tr><th scope="col">Fitur</th><th scope="col">MOS 1</th><th scope="col">MOS 2</th></tr></thead>
                    <tbody data-sim-feature-rows></tbody>
                  </table>
                </details>
                <div class="sim-next-actions" data-sim-next-actions hidden>
                  <button type="button" class="small-control" data-sim-explore-manual>Jelajahi perangkat secara manual</button>
                  <a class="text-link" href="#thermobreath">Lihat komponen</a>
                  <a class="text-link" href="#technology">Pelajari teknologi AI</a>
                </div>
              </div>
            </div>
          </div>
          <footer class="sim-footer">
            <p>51 pembacaan sintetis · Waktu sumber 0–50 detik · <a href="${signalFile}">Data TASK-HW-SW-001</a></p>
            <div><a class="text-link" href="#thermobreath">Jelajahi komponen</a><a class="text-link" href="#technology">Pelajari teknologi AI</a></div>
          </footer>
        </div>
      </div>
    </div>
  </section>`;
}
