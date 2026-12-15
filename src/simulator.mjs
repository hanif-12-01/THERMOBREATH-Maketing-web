import { activePhase, deviceCue, duration, idle, isRunning, measurementPhases, sampleIndex, transition, validateSignals } from './simulation.mjs';
import { createSimulatorDevice } from './simulator-device.mjs';

const phaseCopy = {
  idle: ['Siap — Demo Simulasi', 'Tekan Mulai Simulasi atau tombol operasi perangkat untuk menjelajahi cara kerja THERMOBREATH.'],
  initializing: ['Menyiapkan simulasi', 'Mengaktifkan indikator daya dan LCD perangkat, lalu memuat data sintetis.'],
  baseline: ['Baseline', 'Respons awal sensor digunakan sebagai acuan untuk memahami perubahan selama paparan sampel.'],
  exposure: ['Exposure', 'Aliran sampel ilustratif melewati sensor MOS dan sinyal diteruskan melalui ADC menuju ESP32.'],
  recovery: ['Recovery', 'Fase recovery membantu mengamati perubahan respons sensor setelah paparan sampel berakhir.'],
  processing: ['Pengolahan sinyal', 'Akuisisi data perangkat diteruskan ke modul pengolahan sinyal eksternal (TASK-HW-SW-001) sebelum riset ML.'],
  completed: ['Simulasi selesai', 'Perangkat kembali utuh. Bandingkan kedua kanal, lihat ringkasan fitur, atau jelajahi komponen secara manual.'],
};

const format = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 3 });
const plot = { x: 54, y: 13, width: 446, height: 139 };
const scales = {
  raw: { min: 75, max: 225, ticks: [100, 150, 200], label: 'Respons sensor (kΩ)', unit: ' kΩ' },
  relative: { min: -.4, max: 1.1, ticks: [-.3, 0, .5, 1], label: 'Respons relatif (ΔR/R₀)', unit: '' },
};

function chartFor(data, mode) {
  const scale = scales[mode];
  const last = data.samples.at(-1)[0];
  const x = (time) => plot.x + (time / last) * plot.width;
  const y = (value) => plot.y + (1 - (value - scale.min) / (scale.max - scale.min)) * plot.height;
  const values = data.samples.map(([time, ...ohms]) => [time, ...ohms.map((value, index) => {
    if (mode === 'raw') return value / 1000;
    const reference = data.features[data.channels[index]].r0_ohm;
    return (value - reference) / reference;
  })]);
  const lines = [1, 2].map((channel) => values.map((row, index) =>
    `${index ? 'L' : 'M'}${x(row[0]).toFixed(2)} ${y(row[channel]).toFixed(2)}`));
  const bands = measurementPhases.map((phase, index) => {
    const left = x(data.phases[phase][0]);
    const right = index === measurementPhases.length - 1 ? x(last) : x(data.phases[measurementPhases[index + 1]][0]);
    return `<rect data-band="${phase}" x="${left}" y="${plot.y}" width="${right - left}" height="${plot.height}"/>`;
  });
  const ticks = scale.ticks.map((value) =>
    `<line x1="${plot.x}" x2="${x(last)}" y1="${y(value)}" y2="${y(value)}"/><text x="45" y="${y(value) + 5}" text-anchor="end">${format.format(value)}</text>`);
  const phases = measurementPhases.map((phase) => data.phases[phase][0]);
  const labels = [...phases, last].map((time) => `<text x="${x(time)}" y="176" text-anchor="middle">${time}</text>`);
  return {
    values, lines, scale,
    grid: `${bands.join('')}${ticks.join('')}${labels.join('')}<text x="277" y="197" text-anchor="middle">Waktu sumber (detik)</text>`,
  };
}

function renderFeatureRows(data) {
  const measures = [
    ['Resistansi awal (kΩ)', 'r0_ohm', (value) => format.format(value / 1000)],
    ['Rata-rata ΔR/R₀', 'mean_response', format.format],
    ['Maks. absolut ΔR/R₀', 'max_response', format.format],
    ['Waktu respons t90 (s)', 'response_time_t90', format.format],
    ['Waktu pemulihan t90 (s)', 'recovery_time_t90', format.format],
  ];
  return measures.map(([label, key, display]) => `<tr><th scope="row">${label}</th>${
    data.channels.map((channel) => {
      const value = data.features[channel][key];
      return `<td>${value === null ? 'Tidak tersedia' : display(value)}</td>`;
    }).join('')}</tr>`).join('');
}

export function activateSimulator(root, reducedMotion) {
  const get = (name) => root.querySelector(`[data-sim-${name}]`);
  const body = root.querySelector('.sim-body');
  const panel = get('interface');
  const loading = get('loading');
  const retry = get('retry');
  const fallback = get('fallback');
  const primary = get('primary');
  const next = get('next');
  const reset = get('reset');
  const lcd = get('lcd');
  const percent = get('percent');
  const meter = get('progress');
  const announcement = get('announcement');
  const heading = get('phase-title');
  const description = get('explanation');
  const grid = get('grid');
  const traces = [...root.querySelectorAll('[data-sim-trace]')];
  const scaleButtons = [...root.querySelectorAll('[data-sim-scale]')];
  const chartTitle = get('chart-title');
  const readings = get('readings');
  const miniTrace = get('mini');
  const results = get('results');
  const nextActions = get('next-actions');
  const exploreManual = get('explore-manual');
  const hint = get('hint');

  let state = idle;
  let data;
  let mode = 'raw';
  let frame = 0;
  let lastTick = 0;
  let chart;
  let miniLine;
  let lastSample = -Infinity;
  let lastPercent = -1;
  let lastStateKey = '';

  const handlePrimaryAction = () => {
    const action = isRunning(state) ? 'pause' : ['idle', 'completed'].includes(state.phase) ? 'start' : 'resume';
    if (action === 'start') device.flashButton();
    dispatch(action);
  };

  const device = createSimulatorDevice(root, {
    reducedMotion,
    onDeviceButton: () => {
      if (!data) return;
      handlePrimaryAction();
    },
    onModeChange: () => {
      if (hint) {
        hint.textContent = device.getState().cameraMode === 'manual' ?
          'Mode jelajah manual aktif. Putar, zoom, atau pilih komponen pada model 3D.' :
          'Tekan Mulai Simulasi atau tombol operasi perangkat untuk menjelajahi cara kerja THERMOBREATH.';
      }
    },
  });

  function render() {
    const phase = activePhase(state);
    const [label, explanation] = phaseCopy[phase];
    const cue = deviceCue(state, data);
    const stateKey = `${state.phase}|${state.mode}|${phase}`;

    if (stateKey !== lastStateKey) {
      root.dataset.state = state.phase;
      root.dataset.phase = phase;
      root.toggleAttribute('data-sim-running', isRunning(state));
      lcd.textContent = state.phase === 'paused' ? `Dijeda · ${label}` : label;
      heading.textContent = state.phase === 'idle' ? 'Siap menjalankan simulasi' : lcd.textContent;
      description.textContent = explanation;
      if (state.phase !== 'idle' || lastStateKey) announcement.textContent = lcd.textContent;
      const showSummary = phase === 'processing' || phase === 'completed';
      results.hidden = !showSummary;
      if (nextActions) nextActions.hidden = phase !== 'completed';
      next.disabled = phase === 'completed';
      if (phase === 'completed' && document.activeElement === next) primary.focus({ preventScroll: true });
      next.textContent = phase === 'idle' ? 'Mulai per fase' : 'Fase berikutnya';
      primary.textContent = isRunning(state) ? 'Jeda' : state.phase === 'paused' ? 'Lanjutkan' :
        phase === 'completed' ? 'Ulangi simulasi' : phase === 'idle' ? 'Mulai simulasi' : 'Lanjutkan otomatis';
      lastStateKey = stateKey;
    }

    if (cue.progress !== lastPercent) {
      meter.value = cue.progress;
      percent.textContent = `${cue.progress}%`;
      lastPercent = cue.progress;
    }

    device.sync(cue, data);

    const index = sampleIndex(state, data);
    if (index === lastSample) return;
    for (const [channel, trace] of traces.entries()) trace.setAttribute('d', chart.lines[channel].slice(0, index + 1).join(' '));
    miniTrace.setAttribute('d', miniLine.slice(0, index + 1).join(' '));
    if (index >= 0) {
      const [time, mos1, mos2] = chart.values[index];
      readings.textContent = `Sumber ${time} detik · MOS 1 ${format.format(mos1)}${chart.scale.unit} · MOS 2 ${format.format(mos2)}${chart.scale.unit}`;
    } else {
      readings.textContent = 'Grafik akan diisi saat simulasi dimulai.';
    }
    readings.dataset.sample = String(index);
    lastSample = index;
  }

  function setScale(value) {
    mode = value;
    chart = chartFor(data, mode);
    grid.innerHTML = chart.grid;
    chartTitle.textContent = chart.scale.label;
    scaleButtons.forEach((button) => button.setAttribute('aria-pressed', String(button.dataset.simScale === mode)));
    lastSample = -Infinity;
    render();
  }

  function tick(now) {
    frame = 0;
    if (!isRunning(state)) return;
    const rawDelta = now - lastTick;
    if (rawDelta >= (reducedMotion.matches ? 160 : 32)) {
      const clampedDelta = Math.min(rawDelta, 450);
      state = transition(state, 'tick', clampedDelta);
      lastTick = now;
      render();
    }
    if (isRunning(state)) frame = requestAnimationFrame(tick);
  }

  function dispatch(action) {
    const previous = state;
    state = transition(state, action);
    if (state === previous && action !== 'reset') return;
    cancelAnimationFrame(frame);
    frame = 0;
    if (isRunning(state)) {
      lastTick = performance.now();
      frame = requestAnimationFrame(tick);
    }
    if (state === idle || action === 'start') {
      const details = results.querySelector('details');
      details.open = false;
      if (state === idle) {
        device.setCameraMode('guided');
        if (mode !== 'raw') { setScale('raw'); return; }
      }
    }
    render();
  }

  primary.addEventListener('click', handlePrimaryAction);
  next.addEventListener('click', () => dispatch('next'));
  reset.addEventListener('click', () => dispatch('reset'));
  exploreManual?.addEventListener('click', () => {
    device.setCameraMode('manual', { reset: true });
    root.querySelector('[data-sim-viewport]')?.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'nearest' });
  });
  scaleButtons.forEach((button) => button.addEventListener('click', () => setScale(button.dataset.simScale)));
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && isRunning(state)) dispatch('pause');
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting && isRunning(state)) dispatch('pause');
      root.toggleAttribute('data-sim-visible', entry.isIntersecting);
    }).observe(body);
  }

  async function load() {
    const retryHadFocus = document.activeElement === retry;
    root.dataset.state = 'loading';
    loading.hidden = false;
    loading.textContent = 'Menyiapkan perangkat 3D & data sintetis…';
    retry.hidden = true;
    try {
      const response = await fetch(root.dataset.source, { cache: 'no-cache' });
      if (!response.ok) throw new Error('Signal data was unavailable.');
      data = validateSignals(await response.json());
      const reference = data.features[data.channels[0]].r0_ohm;
      miniLine = data.samples.map(([time, value], index) =>
        `${index ? 'L' : 'M'}${(220 * time / data.samples.at(-1)[0]).toFixed(1)} ${(33 - 25 * ((value - reference) / reference)).toFixed(1)}`);
      get('feature-rows').innerHTML = renderFeatureRows(data);
      state = idle;
      setScale('raw');
      panel.hidden = false;
      fallback.hidden = loading.hidden = true;
      void device.mount();
      if (retryHadFocus) primary.focus({ preventScroll: true });
    } catch {
      state = transition(state, 'error');
      root.dataset.state = state.phase;
      loading.textContent = 'Data simulasi belum dapat dimuat. Ringkasan fase tetap tersedia.';
      retry.hidden = false;
      if (retryHadFocus) retry.focus({ preventScroll: true });
    }
  }
  retry.addEventListener('click', load);
  void load();
}
