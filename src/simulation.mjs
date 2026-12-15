// Times on the demonstration clock, independent of the original CSV timestamps.
export const windows = [
  { phase: 'initializing', start: 0, end: 700 },
  { phase: 'baseline', start: 700, end: 3600 },
  { phase: 'exposure', start: 3600, end: 8200 },
  { phase: 'recovery', start: 8200, end: 12600 },
  { phase: 'processing', start: 12600, end: 14400 },
];
export const duration = windows.at(-1).end;
export const idle = Object.freeze({ phase: 'idle', elapsed: 0, mode: 'step', previous: null });
export const measurementPhases = ['baseline', 'exposure', 'recovery'];

function running(elapsed) {
  const phase = windows.find(({ end }) => elapsed < end)?.phase ?? 'completed';
  return { phase, elapsed: Math.min(elapsed, duration), mode: 'auto', previous: null };
}

export function activePhase(state) {
  return state.phase === 'paused' ? state.previous : state.phase;
}

export function isRunning(state) {
  return state.mode === 'auto' && windows.some(({ phase }) => phase === state.phase);
}

export function transition(state, action, delta = 0) {
  switch (action) {
    case 'error': return { ...idle, phase: 'error' };
    case 'reset': return idle;
    case 'start': return ['idle', 'completed'].includes(state.phase) ? running(0) : state;
    case 'tick': return isRunning(state) && Number.isFinite(delta) && delta > 0 ? running(state.elapsed + delta) : state;
    case 'pause': return isRunning(state) ? { ...state, phase: 'paused', previous: state.phase } : state;
    case 'resume':
      return state.phase === 'paused' ? running(state.elapsed) :
        state.mode === 'step' && windows.some(({ phase }) => phase === state.phase) ? running(state.elapsed) : state;
    case 'next': {
      if (['error', 'completed'].includes(state.phase)) return state;
      const current = windows.findIndex(({ phase }) => phase === activePhase(state));
      const next = windows[current < 0 ? 1 : current + 1];
      return next ? { ...idle, phase: next.phase, elapsed: next.end } :
        { ...idle, phase: 'completed', elapsed: duration };
    }
    default: return state;
  }
}

export function sampleIndex(state, data) {
  const phase = activePhase(state);
  if (phase === 'completed' || phase === 'processing') return data.samples.length - 1;
  const range = data.phases[phase];
  if (!range) return -1;
  const { start, end } = windows.find((entry) => entry.phase === phase);
  const fraction = Math.max(0, Math.min(1, (state.elapsed - start) / (end - start)));
  return range[0] + Math.round(fraction * (range[1] - range[0]));
}

const clamp01 = (value) => Math.max(0, Math.min(1, value));
const smoothstep = (value) => {
  const t = clamp01(value);
  return t * t * (3 - 2 * t);
};

const lcdPhaseCopy = {
  idle: ['SIAP — DEMO', 'Tekan Mulai atau tombol perangkat'],
  initializingBoot: ['INITIALIZING...', 'Menyalakan indikator & LCD'],
  initializingReady: ['SISTEM SIAP', 'Menuju fase baseline'],
  baseline: ['BASELINE', 'Merekam respons awal'],
  exposure: ['EXPOSURE', 'Merekam respons sensor'],
  recovery: ['RECOVERY', 'Mengamati pemulihan respons'],
  processing: ['PROCESSING...', 'Pengolahan sinyal simulasi'],
  completed: ['SIMULASI SELESAI', 'Data contoh tersedia'],
  error: ['DATA TIDAK TERSEDIA', 'Ringkasan fase tetap tersedia'],
};

/** Derive synchronized 3D device, LCD, airflow, electronics, and camera cues from a single simulation state. */
export function deviceCue(state, data) {
  const phase = state.phase === 'error' ? 'error' : activePhase(state);
  const isPaused = state.phase === 'paused';
  const elapsed = state.elapsed;
  const stepMode = state.mode === 'step';
  const sampleIdx = data ? sampleIndex(state, data) : -1;
  const progress = Math.round((100 * elapsed) / duration);

  let substage = phase;
  if (phase === 'initializing') substage = elapsed < 380 ? 'boot' : 'ready';
  else if (phase === 'exposure') substage = elapsed < 4700 ? 'inlet' : elapsed < 6900 ? 'chamber' : 'electronics';
  else if (phase === 'processing') substage = !stepMode && elapsed >= 13900 ? 'reassemble' : 'analyze';

  let assemblyOpen = 0;
  if (phase === 'baseline') assemblyOpen = 0.44 * smoothstep((elapsed - 700) / 900);
  else if (phase === 'exposure') assemblyOpen = 0.44 + 0.02 * smoothstep((elapsed - 3600) / 1400);
  else if (phase === 'recovery') assemblyOpen = 0.46 - 0.02 * smoothstep((elapsed - 8200) / 1600);
  else if (phase === 'processing') {
    assemblyOpen = stepMode || elapsed < 13900 ? 0.42 : 0.42 - 0.34 * smoothstep((elapsed - 13900) / 500);
  }
  assemblyOpen = Number(assemblyOpen.toFixed(4));

  const alphaBlend = clamp01(assemblyOpen / 0.35);
  const casingFrontAlpha = Number((1 - 0.76 * alphaBlend).toFixed(3));
  const casingBackAlpha = Number((1 - 0.80 * alphaBlend).toFixed(3));

  const airflowIntensity = phase === 'exposure' ? 1 : phase === 'baseline' ? 0.28 : 0;
  const outletActive = phase === 'recovery' || (phase === 'exposure' && elapsed >= 6360);
  const electronicsIntensity = phase === 'processing' ? 1 :
    phase === 'exposure' ? (substage === 'inlet' ? 0.35 : 0.85) :
      phase === 'initializing' ? 0.38 : phase === 'recovery' ? 0.35 : phase === 'baseline' ? 0.18 : 0;

  let ch1Norm = 0;
  let ch2Norm = 0;
  let ch1Ohm = 0;
  let ch2Ohm = 0;
  if (data && sampleIdx >= 0) {
    const [, r1, r2] = data.samples[sampleIdx];
    const r01 = data.features.mos_ch1.r0_ohm;
    const r02 = data.features.mos_ch2.r0_ohm;
    ch1Ohm = r1;
    ch2Ohm = r2;
    ch1Norm = clamp01(Math.abs((r1 - r01) / r01));
    ch2Norm = clamp01(Math.abs((r2 - r02) / r02) / 0.35);
  }
  const peakNorm = Math.max(ch1Norm, ch2Norm);
  const pulse = phase === 'exposure' ? 0.35 + 0.65 * peakNorm :
    phase === 'baseline' ? 0.22 : phase === 'recovery' ? 0.18 + 0.45 * peakNorm : 0;

  const powerOn = !['idle', 'error'].includes(phase);
  const cameraKey = phase === 'initializing' ? 'init' :
    phase === 'exposure' ? `exp_${substage}` :
      ['baseline', 'recovery', 'processing'].includes(phase) ? phase : 'front';
  const lcdKey = phase === 'initializing' ? (substage === 'boot' ? 'initializingBoot' : 'initializingReady') : phase;
  const [lcdTitle, lcdSubtitle] = lcdPhaseCopy[lcdKey] ?? lcdPhaseCopy.idle;

  return {
    phase,
    substage,
    isPaused,
    powerOn,
    progress,
    sampleIdx,
    assemblyOpen,
    casingFrontAlpha,
    casingBackAlpha,
    airflowIntensity,
    outletActive,
    electronicsIntensity,
    mosResponse: {
      ch1Norm: Number(ch1Norm.toFixed(3)),
      ch2Norm: Number(ch2Norm.toFixed(3)),
      ch1Ohm,
      ch2Ohm,
      pulse: Number(pulse.toFixed(3)),
    },
    highlight: {
      mouthpiece: phase === 'baseline' || phase === 'exposure',
      sampleInlet: phase === 'baseline' || phase === 'exposure',
      sampleOutlet: outletActive,
      flow: phase === 'baseline' || phase === 'exposure',
      chamber: phase === 'baseline' || phase === 'exposure' || phase === 'recovery',
      mos: phase === 'baseline' || phase === 'exposure' || phase === 'recovery',
      microcontroller: phase === 'initializing' || (phase === 'exposure' && substage !== 'inlet') || phase === 'processing',
      power: powerOn,
      button: phase === 'initializing',
    },
    cameraKey,
    lcdTitle,
    lcdSubtitle,
    clockPhase: (elapsed % 1200) / 1200,
  };
}

export function validateSignals(candidate) {
  if (candidate?.schemaVersion !== 1 || candidate.experiment !== 'TASK-HW-SW-001' ||
      candidate.dataType !== 'SIMULATED_DATA' || candidate.unit !== 'Ohm' ||
      candidate.timestampUnit !== 's' || candidate.sampleRateHz !== 1 ||
      candidate.channels?.join() !== 'mos_ch1,mos_ch2' ||
      !Array.isArray(candidate.samples) || candidate.samples.length !== 51 ||
      !candidate.samples.every((sample, index) => Array.isArray(sample) && sample.length === 3 &&
        sample[0] === index && sample.slice(1).every((value) => Number.isFinite(value) && value > 0))) {
    throw new Error('Invalid synthetic signal file.');
  }
  let next = 0;
  for (const phase of measurementPhases) {
    const range = candidate.phases?.[phase];
    if (!Array.isArray(range) || range.length !== 2 || range[0] !== next || !Number.isInteger(range[1]) ||
        range[1] < range[0] || range[1] >= candidate.samples.length) {
      throw new Error('Invalid phase definition.');
    }
    next = range[1] + 1;
  }
  if (next !== candidate.samples.length) throw new Error('Incomplete phase definition.');
  for (const channel of candidate.channels) {
    const recorded = candidate.features?.[channel];
    if (!recorded || !['r0_ohm', 'mean_response', 'max_response', 'response_time_t90'].every((name) =>
      Number.isFinite(recorded[name])) || recorded.r0_ohm <= 0 ||
      (recorded.recovery_time_t90 !== null && !Number.isFinite(recorded.recovery_time_t90))) {
      throw new Error('Invalid source feature summary.');
    }
  }
  return candidate;
}
