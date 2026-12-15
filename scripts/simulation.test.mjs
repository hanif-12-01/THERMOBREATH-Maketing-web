import assert from 'node:assert/strict';
import { test } from 'node:test';
import data from '../public/demo/thermobreath-simulated-signals.json' with { type: 'json' };
import { activePhase, deviceCue, duration, idle, isRunning, sampleIndex, transition, validateSignals } from '../src/simulation.mjs';

test('automatic playback keeps phase and source samples aligned at the boundaries', () => {
  const start = transition(idle, 'start');
  assert.equal(start.phase, 'initializing');
  assert.equal(sampleIndex(start, data), -1);
  for (const [time, phase, sample] of [
    [700, 'baseline', 0], [3599, 'baseline', 9], [3600, 'exposure', 10], [8199, 'exposure', 30],
    [8200, 'recovery', 31], [12599, 'recovery', 50], [12600, 'processing', 50], [duration, 'completed', 50],
  ]) {
    const state = transition(start, 'tick', time);
    assert.equal(state.phase, phase);
    assert.equal(sampleIndex(state, data), sample);
  }
});

test('pause freezes sample, rapid repeats are idempotent, reset and replay reinitialize', () => {
  const playing = transition(transition(idle, 'start'), 'tick', 4300);
  assert.equal(transition(playing, 'start'), playing);
  const paused = transition(playing, 'pause');
  assert.equal(paused.phase, 'paused');
  assert.equal(activePhase(paused), 'exposure');
  assert.equal(sampleIndex(paused, data), sampleIndex(playing, data));
  assert.equal(transition(paused, 'tick', 12000), paused);
  assert.deepEqual(transition(paused, 'resume'), playing);
  assert.equal(transition(paused, 'reset'), idle);
  const done = transition(playing, 'tick', duration);
  assert.deepEqual(transition(done, 'start'), transition(idle, 'start'));
});

test('step mode presents full data for each phase and can hand over to the clock', () => {
  let state = idle;
  for (const [phase, sample] of [['baseline', 9], ['exposure', 30], ['recovery', 50], ['processing', 50], ['completed', 50]]) {
    state = transition(state, 'next');
    assert.equal(state.phase, phase);
    assert.equal(sampleIndex(state, data), sample);
    assert(!isRunning(state));
    assert.equal(transition(state, 'tick', 9000), state);
  }
  const baseline = transition(idle, 'next');
  const automatic = transition(baseline, 'resume');
  assert.equal(automatic.phase, 'exposure');
  assert.equal(sampleIndex(automatic, data), 10);
});

test('the published research excerpt is synthetic and accepts only valid sample and feature shapes', () => {
  assert.equal(validateSignals(data), data);
  assert.deepEqual(data.phases, { baseline: [0, 9], exposure: [10, 30], recovery: [31, 50] });
  assert.deepEqual(data.samples[30], [30, 200000, 105000]);
  assert.equal(data.features.mos_ch1.response_time_t90, 18);
  assert.equal(data.features.mos_ch2.recovery_time_t90, null);
  for (const malformed of [null, { ...data, dataType: 'CLINICAL' },
    { ...data, samples: data.samples.slice(1) }, { ...data, phases: { ...data.phases, exposure: [9, 30] } }]) {
    assert.throws(() => validateSignals(malformed));
  }
  const error = transition(idle, 'error');
  assert.equal(error.phase, 'error');
  assert.equal(transition(error, 'next'), error);
  assert.equal(transition(error, 'reset'), idle);
});

test('deviceCue synchronizes casing reveal, airflow, electronics, MOS response, and pause clock', () => {
  const ready = deviceCue(idle, data);
  assert.equal(ready.phase, 'idle');
  assert.equal(ready.powerOn, false);
  assert.equal(ready.assemblyOpen, 0);
  assert.equal(ready.casingFrontAlpha, 1);
  assert.equal(ready.airflowIntensity, 0);
  assert.equal(ready.lcdTitle, 'SIAP — DEMO');

  const initBoot = deviceCue(transition(idle, 'start'), data);
  assert.equal(initBoot.powerOn, true);
  assert.equal(initBoot.lcdTitle, 'INITIALIZING...');
  assert.equal(initBoot.highlight.button, true);

  const initReady = deviceCue(transition(transition(idle, 'start'), 'tick', 500), data);
  assert.equal(initReady.lcdTitle, 'SISTEM SIAP');

  const baselineCue = deviceCue(transition(transition(idle, 'start'), 'tick', 2000), data);
  assert.equal(baselineCue.phase, 'baseline');
  assert.equal(baselineCue.assemblyOpen, 0.44);
  assert(baselineCue.casingFrontAlpha < 0.3);
  assert.equal(baselineCue.highlight.chamber, true);
  assert.equal(baselineCue.highlight.mos, true);

  const exposurePlay = transition(transition(idle, 'start'), 'tick', 7000);
  const exposureCue = deviceCue(exposurePlay, data);
  assert.equal(exposureCue.phase, 'exposure');
  assert.equal(exposureCue.airflowIntensity, 1);
  assert.equal(exposureCue.electronicsIntensity, 0.85);
  assert(exposureCue.mosResponse.ch1Norm > 0.5);
  assert.equal(exposureCue.lcdTitle, 'EXPOSURE');

  const pausedCue = deviceCue(transition(exposurePlay, 'pause'), data);
  assert.equal(pausedCue.isPaused, true);
  assert.equal(pausedCue.clockPhase, exposureCue.clockPhase);
  assert.equal(pausedCue.assemblyOpen, exposureCue.assemblyOpen);
  assert.deepEqual(pausedCue.mosResponse, exposureCue.mosResponse);

  const processingStep = deviceCue(transition(transition(transition(transition(idle, 'next'), 'next'), 'next'), 'next'), data);
  assert.equal(processingStep.phase, 'processing');
  assert.equal(processingStep.assemblyOpen, 0.42);
  assert.equal(processingStep.highlight.microcontroller, true);
  assert.equal(processingStep.lcdTitle, 'PROCESSING...');

  const completedCue = deviceCue(transition(exposurePlay, 'tick', duration), data);
  assert.equal(completedCue.phase, 'completed');
  assert.equal(completedCue.assemblyOpen, 0);
  assert.equal(completedCue.casingFrontAlpha, 1);
  assert.equal(completedCue.airflowIntensity, 0);
  assert.equal(completedCue.lcdTitle, 'SIMULASI SELESAI');
});
