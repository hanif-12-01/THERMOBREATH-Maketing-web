import {
  CAMERA_LIMITS,
  CAMERA_PRESETS,
  CHALLENGE_VARIABLES,
  CHAPTERS,
  OVERVIEW_CAMERA,
} from './chapter-registry.mjs';
import { HOTSPOTS, getHotspotByCode, getHotspotById } from './hotspots.mjs';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => t * t * (3 - 2 * t);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function cloneCamera(cam) {
  return {
    yaw: cam.yaw,
    pitch: cam.pitch,
    dist: cam.dist,
    target: [cam.target[0], cam.target[1], cam.target[2]],
  };
}

function cloneWeights(w) {
  return {
    lungReveal: w.lungReveal,
    micro: w.micro,
    variables: w.variables,
    sensor: w.sensor,
    molecularSpread: w.molecularSpread,
  };
}

/**
 * Computes deterministic, fully reversible camera & scene weights for guided scroll [0..1].
 */
export function computeGuidedPose(scrollProgress) {
  const p = clamp(scrollProgress, 0, 1);
  const scaled = p * (CHAPTERS.length - 1);
  const idx0 = Math.min(CHAPTERS.length - 1, Math.floor(scaled));
  const idx1 = Math.min(CHAPTERS.length - 1, idx0 + 1);
  const localT = smoothstep(scaled - idx0);

  const c0 = CHAPTERS[idx0].camera;
  const c1 = CHAPTERS[idx1].camera;
  const w0 = CHAPTERS[idx0].sceneWeights;
  const w1 = CHAPTERS[idx1].sceneWeights;

  const activeChapter = Math.round(scaled);

  return {
    activeChapter,
    camera: {
      yaw: lerp(c0.yaw, c1.yaw, localT),
      pitch: lerp(c0.pitch, c1.pitch, localT),
      dist: lerp(c0.dist, c1.dist, localT),
      target: [
        lerp(c0.target[0], c1.target[0], localT),
        lerp(c0.target[1], c1.target[1], localT),
        lerp(c0.target[2], c1.target[2], localT),
      ],
    },
    sceneWeights: {
      lungReveal: lerp(w0.lungReveal, w1.lungReveal, localT),
      micro: lerp(w0.micro, w1.micro, localT),
      variables: lerp(w0.variables, w1.variables, localT),
      sensor: lerp(w0.sensor, w1.sensor, localT),
      molecularSpread: lerp(w0.molecularSpread, w1.molecularSpread, localT),
    },
  };
}

/**
 * Selects adaptive WebGL2 quality tier for THE_SCIENCE_WITHIN_SCENE.
 */
export function selectChallengeQuality({
  reducedMotion = false,
  viewportWidth = 1280,
  deviceMemory = 8,
  hardwareConcurrency = 8,
  saveData = false,
} = {}) {
  if (reducedMotion || saveData || viewportWidth < 720 || deviceMemory <= 2 || hardwareConcurrency <= 2) {
    return {
      tier: 'low',
      particleCount: 820,
      lungLat: 16,
      lungLon: 22,
      tubularSegments: 14,
      radialSegments: 10,
      maxDpr: 1.0,
    };
  }
  if (viewportWidth < 1100 || deviceMemory <= 4 || hardwareConcurrency <= 4) {
    return {
      tier: 'medium',
      particleCount: 1440,
      lungLat: 20,
      lungLon: 28,
      tubularSegments: 20,
      radialSegments: 14,
      maxDpr: 1.5,
    };
  }
  return {
    tier: 'high',
    particleCount: 1800,
    lungLat: 18,
    lungLon: 24,
    tubularSegments: 18,
    radialSegments: 12,
    maxDpr: 1.75,
  };
}

/**
 * Single Source of Truth controller for THE SCIENCE WITHIN:
 * manages guided scroll progress, manual camera exploration, hotspot transitions,
 * camera ownership resolution, theme continuity, pause, and fallbacks.
 */
export function createScienceWithinController({
  reducedMotion = false,
  webglAvailable = true,
  theme = 'light',
  qualityLevel = 'high',
} = {}) {
  let isReducedMotion = Boolean(reducedMotion);
  let hasWebgl = Boolean(webglAvailable);
  let currentTheme = theme;
  let isVisible = false;
  let paused = false;
  let dragging = false;

  let activeChapter = 0;
  let interactionMode = 'guided'; // 'guided' | 'manual'
  let scrollProgress = 0;
  let activeHotspotId = null;
  let activeVariable = CHALLENGE_VARIABLES[0].id;
  const exploredHotspots = new Set();

  let camera = cloneCamera(CHAPTERS[0].camera);
  let sceneWeights = cloneWeights(CHAPTERS[0].sceneWeights);
  let tween = null; // { fromCam, toCam, fromW, toW, elapsed, duration, kind: 'hotspot' | 'returnToGuided' | 'preset' }

  let pointerTarget = { x: 0, y: 0, active: false };
  let pointer = { x: 0, y: 0, strength: 0 };
  let animTime = 0;

  function deriveCameraOwner() {
    if (!hasWebgl) return 'fallback';
    if (dragging) return 'manual';
    if (tween) {
      if (tween.kind === 'returningToGuided') return 'returningToGuided';
      return 'hotspotTransition';
    }
    if (paused) return 'paused';
    return interactionMode === 'manual' ? 'manual' : 'guided';
  }

  function snapshot() {
    const activeHotspot = activeHotspotId ? getHotspotById(activeHotspotId) : null;
    const owner = deriveCameraOwner();
    return {
      activeChapter,
      chapter: CHAPTERS[activeChapter],
      interactionMode,
      cameraOwner: owner,
      scrollProgress,
      camera: cloneCamera(camera),
      manualCameraState: interactionMode === 'manual' ? cloneCamera(camera) : null,
      sceneWeights: cloneWeights(sceneWeights),
      activeHotspotId,
      activeHotspot,
      activeVariable,
      exploredHotspots: [...exploredHotspots],
      exploredCount: exploredHotspots.size,
      totalHotspots: HOTSPOTS.length,
      transitionStatus: tween ? 'active' : 'idle',
      theme: currentTheme,
      motionEnabled: !paused && !isReducedMotion,
      paused,
      reducedMotion: isReducedMotion,
      isVisible,
      qualityLevel,
      viewerStatus: hasWebgl ? 'webgl2' : 'fallback',
      webglAvailable: hasWebgl,
      pointer: { ...pointer },
      animTime,
    };
  }

  function cancelTween() {
    tween = null;
  }

  function startTween(goalCamera, goalWeights, kind, durationSec = 0.78) {
    if (isReducedMotion || !hasWebgl) {
      camera = cloneCamera(goalCamera);
      sceneWeights = cloneWeights(goalWeights);
      tween = null;
      return;
    }
    tween = {
      fromCam: cloneCamera(camera),
      toCam: cloneCamera(goalCamera),
      fromW: cloneWeights(sceneWeights),
      toW: cloneWeights(goalWeights),
      elapsed: 0,
      duration: durationSec,
      kind,
    };
  }

  function setScrollProgress(nextProgress) {
    scrollProgress = clamp(nextProgress, 0, 1);
    if (interactionMode !== 'guided' || tween || dragging) {
      return snapshot();
    }
    const guided = computeGuidedPose(scrollProgress);
    activeChapter = guided.activeChapter;
    camera = guided.camera;
    sceneWeights = guided.sceneWeights;
    return snapshot();
  }

  function enterManualMode() {
    interactionMode = 'manual';
    cancelTween();
    return snapshot();
  }

  function selectChapter(index, { manual = true } = {}) {
    const idx = clamp(Math.round(index), 0, CHAPTERS.length - 1);
    const ch = CHAPTERS[idx];
    activeChapter = idx;
    activeHotspotId = null;
    if (manual) interactionMode = 'manual';
    startTween(ch.camera, ch.sceneWeights, 'hotspot', 0.8);
    return snapshot();
  }

  function selectHotspot(idOrCode) {
    const hotspot = getHotspotById(idOrCode) || getHotspotByCode(idOrCode);
    if (!hotspot) return snapshot();
    interactionMode = 'manual';
    activeHotspotId = hotspot.id;
    activeChapter = hotspot.chapterIndex;
    exploredHotspots.add(hotspot.id);
    const chWeights = CHAPTERS[hotspot.chapterIndex].sceneWeights;
    startTween(hotspot.cameraPreset, chWeights, 'hotspot', 0.78);
    return snapshot();
  }

  function clearHotspot() {
    activeHotspotId = null;
    return snapshot();
  }

  function applyPreset(presetName) {
    const presetCam = CAMERA_PRESETS[presetName];
    if (!presetCam) return snapshot();
    interactionMode = 'manual';
    activeHotspotId = null;
    const presetWeights =
      presetName === 'microscopic'
        ? CHAPTERS[2].sceneWeights
        : presetName === 'sensor'
          ? CHAPTERS[4].sceneWeights
          : CHAPTERS[1].sceneWeights;
    startTween(presetCam, presetWeights, 'preset', 0.72);
    return snapshot();
  }

  function setVariable(varId) {
    if (CHALLENGE_VARIABLES.some((v) => v.id === varId)) {
      activeVariable = varId;
    }
    return snapshot();
  }

  function startDrag() {
    dragging = true;
    interactionMode = 'manual';
    cancelTween();
    return snapshot();
  }

  function dragBy(deltaX, deltaY) {
    if (!dragging) {
      dragging = true;
      interactionMode = 'manual';
      cancelTween();
    }
    camera.yaw = clamp(camera.yaw - deltaX * 0.0052, CAMERA_LIMITS.minYaw, CAMERA_LIMITS.maxYaw);
    camera.pitch = clamp(camera.pitch + deltaY * 0.0044, CAMERA_LIMITS.minPitch, CAMERA_LIMITS.maxPitch);
    return snapshot();
  }

  function endDrag() {
    dragging = false;
    return snapshot();
  }

  function zoomBy(deltaDist) {
    interactionMode = 'manual';
    cancelTween();
    camera.dist = clamp(camera.dist + deltaDist, CAMERA_LIMITS.minDist, CAMERA_LIMITS.maxDist);
    return snapshot();
  }

  function stepZoom(direction) {
    return zoomBy(direction < 0 ? 0.55 : -0.55);
  }

  function resetCamera() {
    interactionMode = 'manual';
    activeHotspotId = null;
    startTween(OVERVIEW_CAMERA, CHAPTERS[1].sceneWeights, 'preset', 0.72);
    return snapshot();
  }

  function returnToGuided() {
    activeHotspotId = null;
    interactionMode = 'guided';
    const guided = computeGuidedPose(scrollProgress);
    activeChapter = guided.activeChapter;
    startTween(guided.camera, guided.sceneWeights, 'returningToGuided', 0.72);
    return snapshot();
  }

  function togglePause(force) {
    paused = typeof force === 'boolean' ? force : !paused;
    return snapshot();
  }

  function setTheme(nextTheme) {
    currentTheme = nextTheme === 'dark' ? 'dark' : 'light';
    return snapshot();
  }

  function setVisible(visible) {
    isVisible = Boolean(visible);
    return snapshot();
  }

  function setReducedMotion(value) {
    isReducedMotion = Boolean(value);
    if (isReducedMotion && tween) {
      camera = cloneCamera(tween.toCam);
      sceneWeights = cloneWeights(tween.toW);
      tween = null;
    }
    return snapshot();
  }

  function setWebglAvailable(value) {
    hasWebgl = Boolean(value);
    if (!hasWebgl && tween) {
      camera = cloneCamera(tween.toCam);
      sceneWeights = cloneWeights(tween.toW);
      tween = null;
    }
    return snapshot();
  }

  function setPointer(nx, ny) {
    pointerTarget = { x: clamp(nx, -1, 1), y: clamp(ny, -1, 1), active: true };
  }

  function clearPointer() {
    pointerTarget.active = false;
  }

  function step(dtSec = 0.016) {
    const dt = clamp(dtSec, 0, 0.2);
    const animDt = clamp(dtSec, 0, 0.05);
    if (!paused && !isReducedMotion) {
      animTime += animDt;
    }

    if (tween) {
      tween.elapsed += dt;
      const raw = clamp(tween.elapsed / tween.duration, 0, 1);
      const t = easeOutCubic(raw);
      camera.yaw = lerp(tween.fromCam.yaw, tween.toCam.yaw, t);
      camera.pitch = lerp(tween.fromCam.pitch, tween.toCam.pitch, t);
      camera.dist = lerp(tween.fromCam.dist, tween.toCam.dist, t);
      camera.target[0] = lerp(tween.fromCam.target[0], tween.toCam.target[0], t);
      camera.target[1] = lerp(tween.fromCam.target[1], tween.toCam.target[1], t);
      camera.target[2] = lerp(tween.fromCam.target[2], tween.toCam.target[2], t);

      sceneWeights.lungReveal = lerp(tween.fromW.lungReveal, tween.toW.lungReveal, t);
      sceneWeights.micro = lerp(tween.fromW.micro, tween.toW.micro, t);
      sceneWeights.variables = lerp(tween.fromW.variables, tween.toW.variables, t);
      sceneWeights.sensor = lerp(tween.fromW.sensor, tween.toW.sensor, t);
      sceneWeights.molecularSpread = lerp(tween.fromW.molecularSpread, tween.toW.molecularSpread, t);

      if (raw >= 1) tween = null;
    }

    const goalStrength = pointerTarget.active && !isReducedMotion ? 1 : 0;
    const damp = 1 - Math.exp(-dt * 8);
    pointer.x = lerp(pointer.x, pointerTarget.active ? pointerTarget.x : 0, damp);
    pointer.y = lerp(pointer.y, pointerTarget.active ? pointerTarget.y : 0, damp);
    pointer.strength = lerp(pointer.strength, goalStrength, damp);

    return snapshot();
  }

  return {
    getSnapshot: snapshot,
    setScrollProgress,
    enterManualMode,
    selectChapter,
    selectHotspot,
    clearHotspot,
    applyPreset,
    setVariable,
    startDrag,
    dragBy,
    endDrag,
    zoomBy,
    stepZoom,
    resetCamera,
    returnToGuided,
    togglePause,
    setTheme,
    setVisible,
    setReducedMotion,
    setWebglAvailable,
    setPointer,
    clearPointer,
    step,
  };
}
