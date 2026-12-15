import { createMolecularScene } from './molecular-scene.mjs';
import {
  createInitialHeroState,
  stageInfoFor,
  transitionHeroState,
} from './molecular-state.mjs';

export function activateMolecularHero(heroRoot, reducedMotion) {
  if (!heroRoot) return () => {};

  const stage = heroRoot.querySelector('[data-mol-stage]');
  const canvas = heroRoot.querySelector('[data-mol-canvas]');
  const dragZone = heroRoot.querySelector('[data-mol-drag]');
  const transformBtn = heroRoot.querySelector('[data-mol-transform]');
  const transformLabel = heroRoot.querySelector('[data-mol-transform-label]');
  const resetBtn = heroRoot.querySelector('[data-mol-reset]');
  const pauseBtn = heroRoot.querySelector('[data-mol-pause]');
  const stageCodeEl = heroRoot.querySelector('[data-mol-stage-code]');
  const stageTextEl = heroRoot.querySelector('[data-mol-stage-text]');

  let scene = null;
  let isFallback = false;
  if (canvas instanceof HTMLCanvasElement) {
    try {
      scene = createMolecularScene(canvas);
    } catch {
      scene = null;
    }
  }
  if (!scene) {
    isFallback = true;
    heroRoot.classList.add('is-fallback');
  } else {
    heroRoot.classList.add('is-webgl');
  }

  let state = createInitialHeroState({
    reducedMotion: Boolean(reducedMotion?.matches),
    isFallback,
  });

  let themeTarget = document.documentElement.dataset.theme === 'dark' ? 1 : 0;
  let themeMix = themeTarget;
  let inViewport = true;
  let rafId = 0;
  let lastTs = 0;
  let sceneTime = 0;
  let holdTimer = 0;
  let dragActive = false;
  let dragMoved = false;
  let lastDragX = 0;
  let lastDragY = 0;

  if (resetBtn) resetBtn.hidden = false;
  if (pauseBtn) pauseBtn.hidden = isFallback || state.reducedMotion;

  const syncUi = () => {
    const info = stageInfoFor(state.morph, state.phase);
    if (stageCodeEl) stageCodeEl.textContent = info.code;
    if (stageTextEl) stageTextEl.textContent = info.text;

    const signalActive = state.signalLocked || state.goalMorph > 0.5;
    heroRoot.dataset.molPhase = state.phase;
    heroRoot.classList.toggle('is-signal', signalActive || state.morph > 0.45);
    heroRoot.classList.toggle('is-paused', state.paused);

    if (transformBtn) {
      transformBtn.setAttribute('aria-pressed', String(signalActive));
    }
    if (transformLabel) {
      transformLabel.textContent = signalActive ? 'Kembali ke inti molekuler' : 'Jelajahi dunia molekuler';
    }
    if (pauseBtn) {
      pauseBtn.setAttribute('aria-pressed', String(state.paused));
      pauseBtn.textContent = state.paused ? 'Lanjutkan gerak' : 'Jeda gerak';
    }
    if (resetBtn) {
      const modified = Math.abs(state.rotX) > 0.02 || Math.abs(state.rotY) > 0.02 || signalActive || state.morph > 0.03;
      resetBtn.disabled = !modified;
    }
    if (stage) {
      stage.style.setProperty('--mol-morph', state.morph.toFixed(3));
      stage.style.setProperty('--mol-scroll', state.scrollMix.toFixed(3));
    }
  };

  const renderOnce = () => {
    if (!scene) return;
    scene.render({ time: sceneTime, state, themeMix });
  };

  const frame = (ts) => {
    rafId = 0;
    if (!inViewport || document.hidden || state.paused || state.reducedMotion) return;
    const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
    lastTs = ts;
    sceneTime += dt;

    themeMix += (themeTarget - themeMix) * Math.min(1, dt * 6);
    state = transitionHeroState(state, 'tick', dt);
    syncUi();
    renderOnce();

    if (inViewport && !document.hidden && !state.paused && !state.reducedMotion) {
      rafId = requestAnimationFrame(frame);
    }
  };

  const scheduleFrame = () => {
    if (!scene) return;
    if (state.paused || state.reducedMotion) {
      renderOnce();
      return;
    }
    if (!rafId && inViewport && !document.hidden) {
      lastTs = 0;
      rafId = requestAnimationFrame(frame);
    }
  };

  const resize = () => {
    if (!scene) return;
    const rect = heroRoot.getBoundingClientRect();
    scene.resize(rect.width || window.innerWidth, rect.height || 680);
    renderOnce();
  };

  const pointerPosNormalized = (event) => {
    const rect = heroRoot.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
      y: -(((event.clientY - rect.top) / rect.height) * 2 - 1),
    };
  };

  const onPointerMove = (event) => {
    state = transitionHeroState(state, 'pointer', pointerPosNormalized(event));
    if (dragActive) {
      const dx = event.clientX - lastDragX;
      const dy = event.clientY - lastDragY;
      if (Math.hypot(dx, dy) > 2) dragMoved = true;
      lastDragX = event.clientX;
      lastDragY = event.clientY;
      state = transitionHeroState(state, 'drag', { dx, dy });
    }
    if (state.reducedMotion || state.paused) {
      syncUi();
      renderOnce();
    } else {
      scheduleFrame();
    }
  };

  const onPointerLeave = () => {
    dragActive = false;
    dragZone?.classList.remove('is-dragging');
    state = transitionHeroState(state, 'pointerLeave');
    if (state.reducedMotion || state.paused) {
      syncUi();
      renderOnce();
    }
  };

  const onDragDown = (event) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    dragActive = true;
    dragMoved = false;
    lastDragX = event.clientX;
    lastDragY = event.clientY;
    dragZone?.classList.add('is-dragging');
    dragZone?.setPointerCapture?.(event.pointerId);
  };

  const onDragUp = (event) => {
    if (!dragActive) return;
    dragActive = false;
    dragZone?.classList.remove('is-dragging');
    if (!dragMoved && event.pointerType === 'touch') {
      // Touch tap alternative on core gently toggles transform
      state = transitionHeroState(state, 'transform');
      syncUi();
      scheduleFrame();
    }
  };

  const onTransformDown = () => {
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => {
      state = transitionHeroState(state, 'holdStart');
      syncUi();
      scheduleFrame();
    }, 280);
  };

  const onTransformUp = () => {
    clearTimeout(holdTimer);
    if (state.holding && !state.signalLocked) {
      state = transitionHeroState(state, 'holdEnd');
      syncUi();
      scheduleFrame();
    }
  };

  const onTransformClick = () => {
    clearTimeout(holdTimer);
    state = transitionHeroState(state, 'transform');
    syncUi();
    scheduleFrame();
  };

  const onResetClick = () => {
    state = transitionHeroState(state, 'reset');
    syncUi();
    scheduleFrame();
  };

  const onPauseClick = () => {
    state = transitionHeroState(state, state.paused ? 'resume' : 'pause');
    if (state.paused) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    syncUi();
    scheduleFrame();
  };

  const onScroll = () => {
    const rect = heroRoot.getBoundingClientRect();
    const travel = Math.max(rect.height * 0.85, 360);
    const mix = Math.max(0, Math.min(1, -rect.top / travel));
    state = transitionHeroState(state, 'scroll', mix);
    stage?.style.setProperty('--mol-scroll', mix.toFixed(3));
    if (state.reducedMotion || state.paused) renderOnce();
  };

  const onThemeChange = (event) => {
    themeTarget = event?.detail?.theme === 'dark' ? 1 : 0;
    if (state.reducedMotion || state.paused || isFallback) {
      themeMix = themeTarget;
      renderOnce();
    } else {
      scheduleFrame();
    }
  };

  const onReducedMotionChange = () => {
    const enabled = Boolean(reducedMotion?.matches);
    state = transitionHeroState(state, 'reducedMotion', enabled);
    if (pauseBtn) pauseBtn.hidden = isFallback || enabled;
    if (enabled) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
    syncUi();
    scheduleFrame();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (inViewport) {
      scheduleFrame();
    }
  };

  const io = new IntersectionObserver(
    (entries) => {
      inViewport = Boolean(entries[0]?.isIntersecting);
      if (inViewport) scheduleFrame();
      else {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.02 },
  );

  resize();
  syncUi();
  renderOnce();
  scheduleFrame();

  io.observe(heroRoot);
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('aethera-theme-change', onThemeChange);
  document.addEventListener('visibilitychange', onVisibilityChange);
  reducedMotion?.addEventListener?.('change', onReducedMotionChange);
  heroRoot.addEventListener('pointermove', onPointerMove, { passive: true });
  heroRoot.addEventListener('pointerleave', onPointerLeave);
  dragZone?.addEventListener('pointerdown', onDragDown);
  dragZone?.addEventListener('pointerup', onDragUp);
  dragZone?.addEventListener('pointercancel', onDragUp);
  transformBtn?.addEventListener('pointerdown', onTransformDown);
  transformBtn?.addEventListener('pointerup', onTransformUp);
  transformBtn?.addEventListener('pointercancel', onTransformUp);
  transformBtn?.addEventListener('click', onTransformClick);
  resetBtn?.addEventListener('click', onResetClick);
  pauseBtn?.addEventListener('click', onPauseClick);

  return () => {
    cancelAnimationFrame(rafId);
    clearTimeout(holdTimer);
    io.disconnect();
    window.removeEventListener('resize', resize);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('aethera-theme-change', onThemeChange);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    reducedMotion?.removeEventListener?.('change', onReducedMotionChange);
    heroRoot.removeEventListener('pointermove', onPointerMove);
    heroRoot.removeEventListener('pointerleave', onPointerLeave);
    dragZone?.removeEventListener('pointerdown', onDragDown);
    dragZone?.removeEventListener('pointerup', onDragUp);
    dragZone?.removeEventListener('pointercancel', onDragUp);
    transformBtn?.removeEventListener('pointerdown', onTransformDown);
    transformBtn?.removeEventListener('pointerup', onTransformUp);
    transformBtn?.removeEventListener('pointercancel', onTransformUp);
    transformBtn?.removeEventListener('click', onTransformClick);
    resetBtn?.removeEventListener('click', onResetClick);
    pauseBtn?.removeEventListener('click', onPauseClick);
    scene?.dispose();
  };
}
