import assert from 'node:assert/strict';
import test from 'node:test';
import {
  HERO_STATES,
  createInitialHeroState,
  selectQualityProfile,
  stageInfoFor,
  transitionHeroState,
} from '../src/hero/molecular-state.mjs';

test('quality profile scales particle budget cleanly from desktop to mobile', () => {
  const high = selectQualityProfile({ width: 1440, hardwareConcurrency: 8 });
  const medium = selectQualityProfile({ width: 900, hardwareConcurrency: 4 });
  const low = selectQualityProfile({ width: 390, hardwareConcurrency: 4 });
  assert.equal(high.tier, 'high');
  assert.equal(medium.tier, 'medium');
  assert.equal(low.tier, 'low');
  assert(high.particleCount > medium.particleCount && medium.particleCount > low.particleCount);
});

test('transform, tick, reforming, and reset follow deterministic timeline across stages A-D', () => {
  let state = createInitialHeroState();
  assert.equal(state.phase, 'idle');
  assert(HERO_STATES.includes(state.phase));
  assert.match(stageInfoFor(state.morph, state.phase).code, /STAGE A/);

  state = transitionHeroState(state, 'transform');
  assert.equal(state.phase, 'transforming');

  for (let i = 0; i < 45; i += 1) {
    state = transitionHeroState(state, 'tick', 0.05);
  }
  assert.equal(state.phase, 'signal');
  assert.equal(state.morph, 1);
  assert.match(stageInfoFor(state.morph, state.phase).code, /STAGE C/);

  state = transitionHeroState(state, 'transform');
  assert.equal(state.phase, 'reforming');
  assert.match(stageInfoFor(state.morph, state.phase).code, /STAGE D/);

  for (let i = 0; i < 45; i += 1) {
    state = transitionHeroState(state, 'tick', 0.05);
  }
  assert.equal(state.phase, 'idle');
  assert.equal(state.morph, 0);
});

test('pointer & drag damp cleanly back to zero drift on pointerLeave and reset', () => {
  let state = createInitialHeroState();
  state = transitionHeroState(state, 'pointer', { x: 0.6, y: -0.4 });
  state = transitionHeroState(state, 'drag', { dx: 30, dy: -20 });
  assert(state.rotY !== 0 && state.pointerActive);

  state = transitionHeroState(state, 'pointerLeave');
  assert.equal(state.pointerActive, false);
  for (let i = 0; i < 40; i += 1) state = transitionHeroState(state, 'tick', 0.04);
  assert(Math.abs(state.pointerX) < 0.001);

  state = transitionHeroState(state, 'reset');
  assert.equal(state.rotX, 0);
  assert.equal(state.rotY, 0);
  assert.equal(state.goalMorph, 0);
});

test('pause, reducedMotion, and fallback respect state invariants', () => {
  let state = createInitialHeroState({ reducedMotion: true });
  assert.equal(state.phase, 'reducedMotion');
  state = transitionHeroState(state, 'transform');
  assert.equal(state.morph, 1);

  const fb = createInitialHeroState({ isFallback: true });
  assert.equal(fb.phase, 'fallback');
  const paused = transitionHeroState(createInitialHeroState(), 'pause');
  assert.equal(paused.paused, true);
  assert.equal(transitionHeroState(paused, 'tick', 0.05), paused);
});
