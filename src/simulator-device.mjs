import assembly from './assembly.json' with { type: 'json' };
import { anchorAt } from './explosion.mjs';
import { assemblyPoster, parts } from './product.mjs';
import { hasWebGL2, loadModelViewerRuntime, snapshotMaterials, toMeters, waitForModelLoad } from './viewer-shared.mjs';

const groups = assembly.groups;
const partById = new Map(parts.map((part) => [part.id, part]));

const cameraPresets = {
  front: { orbit: '-18deg 78deg 0.305m', target: [-0.014, 0.004, 0.002], fov: 36 },
  init: { orbit: '-12deg 76deg 0.265m', target: [-0.004, 0.005, 0.010], fov: 35 },
  baseline: { orbit: '164deg 75deg 0.385m', target: [-0.004, 0.014, -0.006], fov: 38 },
  exp_inlet: { orbit: '-144deg 75deg 0.345m', target: [-0.022, 0.020, -0.004], fov: 37 },
  exp_chamber: { orbit: '174deg 73deg 0.315m', target: [-0.008, 0.022, -0.008], fov: 37 },
  exp_electronics: { orbit: '186deg 77deg 0.320m', target: [-0.002, 0.004, -0.008], fov: 37 },
  recovery: { orbit: '166deg 76deg 0.390m', target: [-0.002, 0.012, -0.004], fov: 38 },
  processing: { orbit: '188deg 78deg 0.325m', target: [0.004, 0.000, -0.005], fov: 37 },
};

const waypoints = [
  { id: 'mp_in', group: 'mouthpiece', local: [-0.068, 0.038, 0.018] },
  { id: 'mp_throat', group: 'mouthpiece', local: [-0.043, 0.037, 0.002] },
  { id: 'gas_in', group: 'sample_path', local: [-0.026, 0.032, -0.010] },
  { id: 'flow', group: 'flow_sensor', local: [-0.012, 0.010, -0.014] },
  { id: 'chamber', group: 'sensor_chamber', local: [-0.002, 0.037, -0.010] },
  { id: 'mos', group: 'mos_sensor', local: [-0.008, 0.037, -0.010] },
  { id: 'gas_out', group: 'sample_path', local: [0.025, 0.022, -0.014] },
  { id: 'adc', group: 'microcontroller', local: [0.010, -0.018, -0.0052] },
  { id: 'esp32', group: 'microcontroller', local: [-0.003, -0.011, -0.0046] },
  { id: 'lcd', group: 'lcd_assembly', local: [0, 0.024, 0.0242] },
  { id: 'op_button', group: 'lcd_assembly', local: [0, -0.02944, 0.0238], normal: [0, 0, 1] },
];

const buttonCenter = [0, -0.02944, 0.0238];

const catmullPath = (pts) => {
  if (pts.length < 2) return '';
  if (pts.length === 2) return `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
};

const drawRoundedRect = (ctx, x, y, w, h, r) => {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
};

/**
 * Create the interactive 3D device controller for the Virtual THERMOBREATH Simulator.
 * Reuses the existing GLB + <model-viewer> runtime with dynamic CanvasTexture LCD,
 * cutaway reveal, material highlights, 3D-projected airflow & electronics overlays,
 * 3D operation button, guided/manual camera modes, and multi-stage non-WebGL fallback.
 */
export function createSimulatorDevice(root, { reducedMotion, onDeviceButton, onModeChange }) {
  const viewport = root.querySelector('[data-sim-viewport]');
  const overlay = root.querySelector('[data-sim-overlay]');
  const gasPathEl = overlay.querySelector('[data-sim-gas-path]');
  const outletPathEl = overlay.querySelector('[data-sim-outlet-path]');
  const gasParticlesGroup = overlay.querySelector('[data-sim-gas-particles]');
  const elecPathEl = overlay.querySelector('[data-sim-elec-path]');
  const elecPulsesGroup = overlay.querySelector('[data-sim-elec-pulses]');
  const mosPulseEl = overlay.querySelector('[data-sim-mos-pulse]');
  const fallbackWrap = root.querySelector('[data-sim-visual-fallback]');
  const fallbackImg = fallbackWrap.querySelector('img');
  const fallbackGas = fallbackWrap.querySelector('[data-sim-fb-gas]');
  const fallbackElec = fallbackWrap.querySelector('[data-sim-fb-elec]');
  const fallbackMos = fallbackWrap.querySelector('[data-sim-fb-mos]');
  const fallbackBadge = fallbackWrap.querySelector('[data-sim-fb-badge]');

  const modeBadge = root.querySelector('[data-sim-device-mode]');
  const stagePill = root.querySelector('[data-sim-stage-pill]');
  const cameraModeBtn = root.querySelector('[data-sim-camera-mode]');
  const cameraResetBtn = root.querySelector('[data-sim-camera-reset]');
  const cutawayBtn = root.querySelector('[data-sim-cutaway]');
  const zoomButtons = [...root.querySelectorAll('[data-sim-zoom]')];
  const inspectedEl = root.querySelector('[data-sim-inspected]');

  const modelUrl = root.dataset.model;
  const runtimeUrl = root.dataset.runtime;
  const animationName = root.dataset.animation || 'Assembly';

  let viewer;
  let materials = [];
  let lcdMaterial = null;
  let lcdCanvasTexture = null;
  let lcdCanvas = null;
  let lcdSignature = '';
  let hotspotElements = new Map();
  let buttonHotspot = null;
  let mounting = false;
  let mounted = false;
  let isFallback = false;
  let cameraMode = 'guided';
  let manualCutaway = false;
  let inspectedComponent = null;
  let buttonPressUntil = 0;
  let lastCameraKey = '';
  let lastAppliedOpen = -1;
  let lastAppliedAlpha = -1;
  let lastMaterialSig = '';
  let overlayTimer = 0;
  let lastCue = null;
  let lastData = null;

  const gasDots = Array.from({ length: 7 }, () => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('r', '4.2');
    circle.setAttribute('class', 'sim-gas-particle');
    gasParticlesGroup.append(circle);
    return circle;
  });

  const elecDots = Array.from({ length: 4 }, () => {
    const circle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    circle.setAttribute('r', '3.8');
    circle.setAttribute('class', 'sim-elec-pulse');
    elecPulsesGroup.append(circle);
    return circle;
  });

  function updateToolbar() {
    const modeText = isFallback ? 'Ilustrasi bertahap (non-3D)' :
      cameraMode === 'manual' ? 'Jelajah manual · 3D' : 'Tur otomatis · 3D';
    if (modeBadge) modeBadge.textContent = modeText;
    root.dataset.deviceCameraMode = cameraMode;
    root.dataset.deviceKind = isFallback ? 'fallback' : mounted ? '3d' : 'loading';
    if (cameraModeBtn) {
      cameraModeBtn.textContent = cameraMode === 'manual' ? 'Kembali ke tur otomatis' : 'Jelajahi manual';
      cameraModeBtn.disabled = isFallback;
    }
    if (cameraResetBtn) cameraResetBtn.disabled = isFallback;
    zoomButtons.forEach((btn) => { btn.disabled = isFallback; });
    if (cutawayBtn) {
      const canManualCutaway = !isFallback && cameraMode === 'manual' &&
        (!lastCue || ['idle', 'completed', 'error'].includes(lastCue.phase) || lastCue.isPaused);
      cutawayBtn.hidden = !canManualCutaway;
      cutawayBtn.setAttribute('aria-pressed', String(manualCutaway));
      cutawayBtn.textContent = manualCutaway ? 'Tutup casing' : 'Buka casing';
    }
    if (inspectedEl) {
      const part = inspectedComponent ? partById.get(inspectedComponent) : null;
      inspectedEl.hidden = !part;
      if (part) inspectedEl.textContent = `${part.name} — ${part.text}`;
    }
  }

  function applyCameraPreset(key, instant = false) {
    if (!viewer) return;
    const preset = cameraPresets[key] ?? cameraPresets.front;
    viewer.setAttribute('camera-target', toMeters(preset.target));
    viewer.setAttribute('camera-orbit', preset.orbit);
    viewer.setAttribute('field-of-view', `${preset.fov}deg`);
    if (instant || reducedMotion.matches) viewer.jumpCameraToGoal();
  }

  function setCameraMode(mode, { reset = false } = {}) {
    cameraMode = mode;
    if (mode === 'guided') {
      manualCutaway = false;
      inspectedComponent = null;
      lastCameraKey = '';
      if (lastCue) applyCameraPreset(lastCue.cameraKey, reducedMotion.matches);
    } else if (reset && viewer) {
      applyCameraPreset('front', reducedMotion.matches);
    }
    updateToolbar();
    if (lastCue) sync(lastCue, lastData);
    onModeChange?.(cameraMode);
  }

  function flashButton() {
    buttonPressUntil = performance.now() + 280;
    if (buttonHotspot) {
      buttonHotspot.classList.add('is-pressed');
      window.setTimeout(() => buttonHotspot?.classList.remove('is-pressed'), 260);
    }
    if (lastCue) applyMaterials(lastCue);
    window.setTimeout(() => { if (lastCue) applyMaterials(lastCue); }, 290);
  }

  function updateHotspots(assemblyOpen) {
    if (!viewer || !mounted) return;
    for (const wp of waypoints) {
      const group = groups[wp.group];
      const world = anchorAt(assemblyOpen, {
        anchor: wp.local,
        offset: group.offset,
        window: group.window,
      });
      viewer.updateHotspot({
        name: `hotspot-sim-${wp.id}`,
        position: toMeters(world),
        normal: toMeters(wp.normal ?? group.normal),
      });
    }
  }

  function drawLcd(cue, data) {
    if (!lcdCanvas || !lcdCanvasTexture) return;
    const sig = `${cue.phase}|${cue.substage}|${cue.isPaused}|${cue.sampleIdx}|${cue.progress}`;
    if (sig === lcdSignature) return;
    lcdSignature = sig;

    const w = lcdCanvas.width;
    const h = lcdCanvas.height;
    const ctx = lcdCanvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, w, h);
    // glTF mesh UVs map v=0 at maxY; CanvasTexture uploads with flipY=true.
    ctx.translate(0, h);
    ctx.scale(1, -1);

    // Background
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#091b31');
    bg.addColorStop(1, '#0d2542');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Outer bezel card
    drawRoundedRect(ctx, 18, 18, w - 36, h - 36, 44);
    ctx.fillStyle = '#0e2847';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = cue.powerOn ? '#43a5e6' : '#2a5882';
    ctx.stroke();

    // Header row: R&D + Power LED + Brand
    ctx.fillStyle = '#cbe7ff';
    ctx.font = '700 26px Manrope, Segoe UI, sans-serif';
    ctx.fillText('R&D · DEMO', 46, 68);

    // Power indicator dot
    ctx.beginPath();
    ctx.arc(w - 58, 58, 11, 0, Math.PI * 2);
    ctx.fillStyle = cue.powerOn ? (cue.isPaused ? '#fbbf24' : '#52e5ff') : '#385878';
    ctx.fill();

    ctx.fillStyle = '#60d9fa';
    ctx.font = '800 42px Manrope, Segoe UI, sans-serif';
    ctx.fillText('THERMOBREATH', 46, 124);

    // Status pill
    const pillColor = cue.phase === 'exposure' ? '#126498' :
      cue.phase === 'processing' ? '#8c530b' :
        cue.phase === 'completed' ? '#145b6e' :
          cue.powerOn ? '#174978' : '#1b3552';
    drawRoundedRect(ctx, 44, 152, w - 88, 128, 20);
    ctx.fillStyle = pillColor;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = cue.phase === 'processing' ? '#fbbf24' : '#53b7ec';
    ctx.stroke();

    const title = cue.isPaused ? `DIJEDA · ${cue.lcdTitle}` : cue.lcdTitle;
    ctx.fillStyle = '#f3fbff';
    ctx.font = '800 33px Manrope, Segoe UI, sans-serif';
    ctx.fillText(title, 66, 206);
    ctx.fillStyle = '#cdeaff';
    ctx.font = '600 24px Manrope, Segoe UI, sans-serif';
    ctx.fillText(cue.lcdSubtitle, 66, 248);

    // Live 2-channel sensor waveform box
    drawRoundedRect(ctx, 44, 304, w - 88, 224, 18);
    ctx.fillStyle = '#071629';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#254f7a';
    ctx.stroke();

    // Grid lines
    ctx.strokeStyle = '#143354';
    ctx.lineWidth = 1;
    for (let gy = 352; gy <= 488; gy += 45) {
      ctx.beginPath();
      ctx.moveTo(60, gy);
      ctx.lineTo(w - 60, gy);
      ctx.stroke();
    }

    ctx.fillStyle = '#97cbe8';
    ctx.font = '700 20px Manrope, Segoe UI, sans-serif';
    ctx.fillText('SINYAL MOS 1 & MOS 2 (SIMULASI)', 64, 338);

    if (data && cue.sampleIdx >= 0) {
      const r01 = data.features.mos_ch1.r0_ohm;
      const r02 = data.features.mos_ch2.r0_ohm;
      const plotX = 64;
      const plotW = w - 128;
      const plotTop = 362;
      const plotH = 140;
      const mapY = (rel) => plotTop + plotH - ((rel + 0.4) / 1.5) * plotH;

      const drawTrace = (col, color, dashed) => {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.lineCap = 'round';
        if (dashed) ctx.setLineDash([10, 8]);
        ctx.beginPath();
        const maxIdx = Math.min(cue.sampleIdx, data.samples.length - 1);
        for (let i = 0; i <= maxIdx; i++) {
          const [t, v1, v2] = data.samples[i];
          const val = col === 1 ? (v1 - r01) / r01 : (v2 - r02) / r02;
          const px = plotX + (t / 50) * plotW;
          const py = mapY(val);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
      };

      drawTrace(1, '#5cd6ff', false);
      drawTrace(2, '#4ee3c1', true);
    } else {
      ctx.fillStyle = '#73a3c7';
      ctx.font = '600 22px Manrope, Segoe UI, sans-serif';
      ctx.fillText('Menunggu simulasi dimulai…', 64, 438);
    }

    // Progress bar
    ctx.fillStyle = '#b4dcf7';
    ctx.font = '700 22px Manrope, Segoe UI, sans-serif';
    ctx.fillText(`Progres: ${cue.progress}%`, 46, 574);
    if (data && cue.sampleIdx >= 0) {
      const [t, r1, r2] = data.samples[cue.sampleIdx];
      ctx.fillStyle = '#7fe0ff';
      ctx.fillText(`t=${t}s · ${(r1 / 1000).toFixed(0)}/${(r2 / 1000).toFixed(0)} kΩ`, 210, 574);
    }
    drawRoundedRect(ctx, 44, 592, w - 88, 16, 8);
    ctx.fillStyle = '#1b3e63';
    ctx.fill();
    if (cue.progress > 0) {
      drawRoundedRect(ctx, 44, 592, Math.max(16, ((w - 88) * cue.progress) / 100), 16, 8);
      ctx.fillStyle = '#5cd6ff';
      ctx.fill();
    }

    // Disclaimer footer
    ctx.strokeStyle = '#2d5c86';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(44, 636);
    ctx.lineTo(w - 44, 636);
    ctx.stroke();

    ctx.fillStyle = '#e2f4ff';
    ctx.font = '700 20px Manrope, Segoe UI, sans-serif';
    ctx.fillText('Data contoh nonklinis · TASK-HW-SW-001', 46, 672);
    ctx.fillStyle = '#9fd3f5';
    ctx.font = '700 18px Manrope, Segoe UI, sans-serif';
    ctx.fillText('SIMULASI — BUKAN HASIL DIAGNOSIS MEDIS.', 46, 704);

    ctx.restore();
    lcdCanvasTexture.source.update();
  }

  function applyMaterials(cue) {
    if (!viewer || !mounted) return;
    const now = performance.now();
    const buttonPressed = now < buttonPressUntil;
    const effectiveOpen = cameraMode === 'manual' && manualCutaway && cue.assemblyOpen === 0 ? 0.44 : cue.assemblyOpen;
    const pulseStep = Math.round(cue.mosResponse.pulse * 12);
    const matSig = `${cue.phase}|${cue.substage}|${cue.powerOn}|${effectiveOpen.toFixed(2)}|${pulseStep}|${cameraMode}|${inspectedComponent ?? ''}|${buttonPressed}`;
    if (matSig === lastMaterialSig) return;
    lastMaterialSig = matSig;
    const alphaT = Math.max(0, Math.min(1, effectiveOpen / 0.35));
    const frontAlpha = Number((1 - 0.76 * alphaT).toFixed(3));
    const backAlpha = Number((1 - 0.80 * alphaT).toFixed(3));
    const hasActiveFocus = Object.values(cue.highlight).some(Boolean);

    for (const entry of materials) {
      const { material, name, component, base, emissive, strength, alphaMode } = entry;

      // Casing front/back dynamic transparency
      if (component === 'casing_front' || component === 'casing_back') {
        const targetAlpha = component === 'casing_front' ? frontAlpha : backAlpha;
        if (targetAlpha < 0.99) {
          if (material.getAlphaMode?.() !== 'BLEND') material.setAlphaMode?.('BLEND');
          material.pbrMetallicRoughness.setBaseColorFactor([base[0], base[1], base[2], targetAlpha]);
        } else {
          if (material.getAlphaMode?.() !== alphaMode) material.setAlphaMode?.(alphaMode);
          material.pbrMetallicRoughness.setBaseColorFactor(base);
        }
        material.setEmissiveFactor(emissive);
        material.setEmissiveStrength(strength);
        continue;
      }

      // Dynamic LCD screen brightness
      if (name.includes('LCD | Simulasi nonklinis')) {
        const boost = cue.powerOn ? 0.85 : 0.42;
        material.setEmissiveFactor([boost, boost, boost]);
        material.setEmissiveStrength(cue.powerOn ? 1.15 : 0.65);
        continue;
      }

      // Power button & symbol feedback
      if (name.includes('TB_UI_White')) {
        if (buttonPressed || cue.highlight.button) {
          material.setEmissiveFactor([0.35, 0.92, 1.0]);
          material.setEmissiveStrength(2.2);
        } else if (cue.powerOn) {
          material.setEmissiveFactor([0.2, 0.82, 1.0]);
          material.setEmissiveStrength(1.25);
        } else {
          material.setEmissiveFactor(emissive);
          material.setEmissiveStrength(strength);
        }
        continue;
      }

      if (name.includes('TB_Accent_Blue') && component === 'lcd_assembly') {
        if (buttonPressed || cue.highlight.button) {
          material.setEmissiveFactor([0.08, 0.48, 0.95]);
          material.setEmissiveStrength(0.85);
        } else {
          material.setEmissiveFactor(emissive);
          material.setEmissiveStrength(strength);
        }
        continue;
      }

      // Manual component inspection highlight
      if (cameraMode === 'manual' && inspectedComponent === component) {
        material.pbrMetallicRoughness.setBaseColorFactor(base);
        material.setEmissiveFactor([0.1, 0.45, 0.88]);
        material.setEmissiveStrength(0.65);
        continue;
      }

      // Phase-driven internal subsystem highlights
      let emColor = emissive;
      let emStr = strength;
      let dim = false;

      if (component === 'mos_sensor' && cue.highlight.mos) {
        const pulse = 0.42 + cue.mosResponse.pulse * 0.72;
        emColor = [0.06, 0.56, 0.96];
        emStr = pulse;
      } else if (component === 'microcontroller' && cue.highlight.microcontroller) {
        emColor = [0.92, 0.56, 0.08];
        emStr = 0.48 + cue.electronicsIntensity * 0.68;
      } else if (component === 'sample_path') {
        if (name.includes('Sample inlet') && cue.highlight.sampleInlet) {
          emColor = [0.06, 0.55, 0.96];
          emStr = cue.phase === 'exposure' ? 0.95 : 0.45;
        } else if (name.includes('Sample outlet') && cue.highlight.sampleOutlet) {
          emColor = [0.05, 0.72, 0.65];
          emStr = 0.85;
        } else if (hasActiveFocus) {
          dim = true;
        }
      } else if (component === 'mouthpiece' && cue.highlight.mouthpiece) {
        emColor = [0.08, 0.46, 0.86];
        emStr = cue.phase === 'exposure' ? 0.5 : 0.25;
      } else if (component === 'flow_sensor' && cue.highlight.flow) {
        emColor = [0.08, 0.58, 0.88];
        emStr = cue.phase === 'exposure' ? 0.65 : 0.3;
      } else if (component === 'sensor_chamber' && cue.highlight.chamber) {
        emColor = [0.12, 0.52, 0.86];
        emStr = cue.phase === 'exposure' ? 0.42 : 0.22;
      } else if (component === 'power_assembly' && cue.highlight.power && effectiveOpen > 0.05) {
        emColor = [0.18, 0.48, 0.72];
        emStr = 0.22;
      } else if (hasActiveFocus && effectiveOpen > 0.05 && component !== 'lcd_assembly') {
        dim = true;
      }

      const color = dim ? base.map((ch, idx) => (idx < 3 ? ch * 0.62 + 0.06 : ch)) : base;
      material.pbrMetallicRoughness.setBaseColorFactor(color);
      material.setEmissiveFactor(emColor);
      material.setEmissiveStrength(emStr);
    }

    if (Math.abs(frontAlpha - lastAppliedAlpha) > 0.01) lastAppliedAlpha = frontAlpha;
  }

  function updateOverlay(cue) {
    if (!viewer || !mounted || !overlay) return;
    const rect = viewer.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    overlay.setAttribute('viewBox', `0 0 ${rect.width.toFixed(0)} ${rect.height.toFixed(0)}`);

    const pt = (id) => {
      const hs = viewer.queryHotspot(`hotspot-sim-${id}`);
      return hs?.canvasPosition ?? null;
    };

    // Keep 3D button hotspot visible only when front of LCD faces camera and casing isn't pushed far away
    if (buttonHotspot) {
      const btnHs = viewer.queryHotspot('hotspot-sim-op_button');
      const effectiveOpen = cameraMode === 'manual' && manualCutaway && cue.assemblyOpen === 0 ? 0.44 : cue.assemblyOpen;
      buttonHotspot.hidden = !btnHs?.facingCamera || effectiveOpen > 0.75;
    }

    const gasPts = ['mp_in', 'mp_throat', 'gas_in', 'flow', 'chamber', 'mos'].map(pt).filter(Boolean);
    const outletPts = ['mos', 'gas_out'].map(pt).filter(Boolean);
    const elecPts = ['mos', 'adc', 'esp32', 'lcd'].map(pt).filter(Boolean);

    const showGas = cue.airflowIntensity > 0 && gasPts.length >= 5;
    gasPathEl.style.display = showGas ? '' : 'none';
    gasParticlesGroup.style.display = showGas && cue.phase === 'exposure' ? '' : 'none';

    if (showGas) {
      const d = catmullPath(gasPts);
      gasPathEl.setAttribute('d', d);
      gasPathEl.style.opacity = String(cue.airflowIntensity === 1 ? 0.88 : 0.42);
      if (cue.phase === 'exposure') {
        const total = gasPathEl.getTotalLength();
        gasDots.forEach((dot, idx) => {
          const t = reducedMotion.matches ? (idx + 0.5) / gasDots.length :
            (cue.clockPhase + idx / gasDots.length) % 1;
          const pos = gasPathEl.getPointAtLength(total * t);
          dot.setAttribute('cx', pos.x.toFixed(1));
          dot.setAttribute('cy', pos.y.toFixed(1));
          dot.setAttribute('opacity', String(0.35 + 0.65 * Math.sin(t * Math.PI)));
        });
      }
    }

    const showOutlet = cue.outletActive && outletPts.length === 2;
    outletPathEl.style.display = showOutlet ? '' : 'none';
    if (showOutlet) outletPathEl.setAttribute('d', catmullPath(outletPts));

    const effectiveOpen = cameraMode === 'manual' && manualCutaway && cue.assemblyOpen === 0 ? 0.44 : cue.assemblyOpen;
    const showElec = effectiveOpen > 0.15 && cue.electronicsIntensity > 0.25 && elecPts.length >= 3;
    elecPathEl.style.display = showElec ? '' : 'none';
    elecPulsesGroup.style.display = showElec ? '' : 'none';
    if (showElec) {
      elecPathEl.setAttribute('d', catmullPath(elecPts));
      elecPathEl.style.opacity = String(Math.min(0.95, 0.35 + cue.electronicsIntensity * 0.6));
      const total = elecPathEl.getTotalLength();
      elecDots.forEach((dot, idx) => {
        const t = reducedMotion.matches ? (idx + 0.5) / elecDots.length :
          (cue.clockPhase * 1.4 + idx / elecDots.length) % 1;
        const pos = elecPathEl.getPointAtLength(total * t);
        dot.setAttribute('cx', pos.x.toFixed(1));
        dot.setAttribute('cy', pos.y.toFixed(1));
        dot.setAttribute('opacity', String(0.4 + 0.6 * Math.sin(t * Math.PI)));
      });
    }

    const mosPt = pt('mos');
    if (mosPt && cue.highlight.mos) {
      mosPulseEl.style.display = '';
      mosPulseEl.setAttribute('cx', mosPt.x.toFixed(1));
      mosPulseEl.setAttribute('cy', mosPt.y.toFixed(1));
      const r = 14 + cue.mosResponse.pulse * 12;
      mosPulseEl.setAttribute('r', r.toFixed(1));
      mosPulseEl.setAttribute('opacity', String((0.35 + cue.mosResponse.pulse * 0.55).toFixed(2)));
    } else {
      mosPulseEl.style.display = 'none';
    }
  }

  function scheduleOverlayUpdate() {
    if (!mounted || !lastCue || overlayTimer) return;
    overlayTimer = requestAnimationFrame(() => {
      overlayTimer = 0;
      if (lastCue) updateOverlay(lastCue);
    });
  }

  function updateFallbackVisual(cue) {
    if (!isFallback) return;
    const inside = ['baseline', 'exposure', 'recovery', 'processing'].includes(cue.phase);
    const nextSrc = inside ? assemblyPoster.path : './images/product/thermobreath-poster.webp';
    if (fallbackImg.getAttribute('src') !== nextSrc) fallbackImg.src = nextSrc;
    fallbackWrap.dataset.fbPhase = cue.phase;
    fallbackBadge.textContent = inside ?
      `Mode ilustrasi bertahap (non-3D) · ${cue.lcdTitle}` :
      `Mode ilustrasi bertahap (non-3D) · ${cue.lcdTitle}`;

    if (inside) {
      const toSvg = (id) => {
        const [x, y] = assemblyPoster.anchors[id];
        return { x, y };
      };
      const gas = ['mouthpiece', 'sample_path', 'flow_sensor', 'sensor_chamber', 'mos_sensor'].map(toSvg);
      const elec = ['mos_sensor', 'microcontroller', 'lcd_assembly'].map(toSvg);
      fallbackGas.setAttribute('d', catmullPath(gas));
      fallbackGas.style.display = cue.airflowIntensity > 0 ? '' : 'none';
      fallbackElec.setAttribute('d', catmullPath(elec));
      fallbackElec.style.display = cue.electronicsIntensity > 0.25 ? '' : 'none';
      const mos = toSvg('mos_sensor');
      fallbackMos.setAttribute('cx', String(mos.x));
      fallbackMos.setAttribute('cy', String(mos.y));
      fallbackMos.style.display = cue.highlight.mos ? '' : 'none';
    } else {
      fallbackGas.style.display = 'none';
      fallbackElec.style.display = 'none';
      fallbackMos.style.display = 'none';
    }
  }

  function activateFallback(reason = '') {
    isFallback = true;
    mounted = false;
    mounting = false;
    viewer?.remove();
    viewer = undefined;
    materials = [];
    hotspotElements.clear();
    buttonHotspot = null;
    overlay.hidden = true;
    fallbackWrap.hidden = false;
    if (reason) fallbackWrap.dataset.fbReason = reason;
    updateToolbar();
    if (lastCue) updateFallbackVisual(lastCue);
  }

  function sync(cue, data) {
    lastCue = cue;
    lastData = data;
    if (stagePill) {
      stagePill.textContent = cue.isPaused ? `Dijeda · ${cue.lcdTitle}` : cue.lcdTitle;
    }

    if (isFallback) {
      updateFallbackVisual(cue);
      updateToolbar();
      return;
    }
    if (!mounted || !viewer) return;

    const effectiveOpen = cameraMode === 'manual' && manualCutaway && cue.assemblyOpen === 0 ? 0.44 : cue.assemblyOpen;
    if (Math.abs(effectiveOpen - lastAppliedOpen) > 0.0005 && viewer.duration > 0) {
      viewer.currentTime = Math.min(viewer.duration * effectiveOpen, viewer.duration - 0.00001);
      lastAppliedOpen = effectiveOpen;
      updateHotspots(effectiveOpen);
    }

    drawLcd(cue, data);
    applyMaterials(cue);
    updateOverlay(cue);

    if (cameraMode === 'guided' && cue.cameraKey !== lastCameraKey) {
      lastCameraKey = cue.cameraKey;
      applyCameraPreset(cue.cameraKey, reducedMotion.matches);
    }
    updateToolbar();
  }

  async function mount() {
    if (mounted || mounting) return !isFallback;
    mounting = true;
    isFallback = false;
    fallbackWrap.hidden = true;
    overlay.hidden = false;
    updateToolbar();

    /** @type {any} */
    let element;
    try {
      if (!modelUrl || !hasWebGL2()) throw new Error('WebGL unavailable');
      await loadModelViewerRuntime(runtimeUrl);

      element = document.createElement('model-viewer');
      for (const [key, value] of Object.entries({
        alt: 'Simulasi 3D interaktif THERMOBREATH',
        'camera-controls': '',
        'disable-pan': '',
        'disable-tap': '',
        'touch-action': 'pan-y',
        'interaction-prompt': 'none',
        'environment-image': 'neutral',
        'shadow-intensity': '.22',
        exposure: '1.05',
        'min-camera-orbit': 'auto 22deg 0.09m',
        'max-camera-orbit': 'auto 150deg 1.15m',
        reveal: 'manual',
        loading: 'eager',
        'camera-orbit': cameraPresets.front.orbit,
        'camera-target': toMeters(cameraPresets.front.target),
        'field-of-view': `${cameraPresets.front.fov}deg`,
        'animation-name': animationName,
        'animation-crossfade-duration': '0',
      })) element.setAttribute(key, value);

      hotspotElements.clear();
      for (const wp of waypoints) {
        const group = groups[wp.group];
        if (wp.id === 'op_button') {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'sim-3d-power-btn';
          btn.slot = `hotspot-sim-${wp.id}`;
          btn.setAttribute('data-sim-3d-button', '');
          btn.dataset.position = toMeters(wp.local);
          btn.dataset.normal = toMeters(wp.normal);
          btn.setAttribute('aria-label', 'Tombol operasi perangkat THERMOBREATH');
          btn.innerHTML = '<span aria-hidden="true"></span>';
          btn.addEventListener('click', (event) => {
            event.stopPropagation();
            flashButton();
            onDeviceButton?.();
          });
          element.append(btn);
          buttonHotspot = btn;
          hotspotElements.set(wp.id, btn);
        } else {
          const anchor = document.createElement('span');
          anchor.className = 'sim-3d-anchor';
          anchor.slot = `hotspot-sim-${wp.id}`;
          anchor.setAttribute('aria-hidden', 'true');
          anchor.dataset.position = toMeters(wp.local);
          anchor.dataset.normal = toMeters(group.normal);
          element.append(anchor);
          hotspotElements.set(wp.id, anchor);
        }
      }

      viewport.prepend(element);
      await waitForModelLoad(element, modelUrl);

      if (!element.isConnected) return false;
      viewer = element;
      if (element.availableAnimations.includes(animationName)) {
        element.play({ repetitions: 1 });
        element.pause();
      }
      materials = snapshotMaterials(element);
      lcdMaterial = materials.find((item) => item.name.includes('LCD | Simulasi nonklinis'))?.material ?? null;

      if (lcdMaterial && typeof element.createCanvasTexture === 'function') {
        lcdCanvasTexture = element.createCanvasTexture();
        lcdCanvas = lcdCanvasTexture?.source?.element ?? null;
        if (lcdCanvas) {
          lcdCanvas.width = 512;
          lcdCanvas.height = 746;
          lcdMaterial.pbrMetallicRoughness.baseColorTexture?.setTexture(lcdCanvasTexture);
          lcdMaterial.emissiveTexture?.setTexture(lcdCanvasTexture);
          lcdSignature = '';
        }
      }

      element.dismissPoster?.();

      // Detect manual user camera interaction and hand control over gracefully.
      let downPoint = null;
      element.addEventListener('pointerdown', (event) => {
        downPoint = [event.clientX, event.clientY];
      });
      element.addEventListener('pointercancel', () => { downPoint = null; });
      element.addEventListener('wheel', () => {
        if (cameraMode === 'guided') setCameraMode('manual');
      }, { passive: true });
      element.addEventListener('camera-change', (event) => {
        if (event?.detail?.source === 'user-interaction' && cameraMode === 'guided') {
          setCameraMode('manual');
        }
        scheduleOverlayUpdate();
      });
      element.addEventListener('click', (event) => {
        if (!downPoint || event.target instanceof HTMLButtonElement) return;
        const dist = Math.hypot(event.clientX - downPoint[0], event.clientY - downPoint[1]);
        downPoint = null;
        if (dist > 6) return;

        const mat = element.materialFromPoint?.(event.clientX, event.clientY);
        const hitPos = element.positionAndNormalFromPoint?.(event.clientX, event.clientY);
        const nearButton = hitPos?.position && Math.hypot(
          hitPos.position.x - buttonCenter[0],
          hitPos.position.y - buttonCenter[1],
          hitPos.position.z - buttonCenter[2],
        ) < 0.011;

        if (nearButton || mat?.name.includes('TB_UI_White')) {
          flashButton();
          onDeviceButton?.();
          return;
        }
        if (cameraMode === 'manual' && mat) {
          const comp = mat.name.split('__')[0];
          if (partById.has(comp)) {
            inspectedComponent = inspectedComponent === comp ? null : comp;
            updateToolbar();
            if (lastCue) applyMaterials(lastCue);
          }
        }
      });
      element.addEventListener('error', () => activateFallback('runtime-error'), { once: true });

      mounted = true;
      mounting = false;
      lastCameraKey = '';
      lastAppliedOpen = -1;
      lastMaterialSig = '';
      updateHotspots(lastCue?.assemblyOpen ?? 0);
      if (lastCue) sync(lastCue, lastData);
      else updateToolbar();
      return true;
    } catch {
      element?.remove();
      activateFallback('unavailable');
      return false;
    }
  }

  function unmount() {
    cancelAnimationFrame(overlayTimer);
    overlayTimer = 0;
    mounting = false;
    mounted = false;
    viewer?.remove();
    viewer = undefined;
    materials = [];
    lcdMaterial = null;
    lcdCanvasTexture = null;
    lcdCanvas = null;
    lcdSignature = '';
    hotspotElements.clear();
    buttonHotspot = null;
    lastCameraKey = '';
    lastAppliedOpen = -1;
    lastMaterialSig = '';
  }

  cameraModeBtn?.addEventListener('click', () => {
    setCameraMode(cameraMode === 'guided' ? 'manual' : 'guided');
  });
  cameraResetBtn?.addEventListener('click', () => {
    if (!viewer) return;
    applyCameraPreset(cameraMode === 'guided' && lastCue ? lastCue.cameraKey : 'front', reducedMotion.matches);
  });
  cutawayBtn?.addEventListener('click', () => {
    manualCutaway = !manualCutaway;
    if (lastCue) sync(lastCue, lastData);
  });
  for (const btn of zoomButtons) {
    btn.addEventListener('click', () => {
      if (!viewer) return;
      if (cameraMode === 'guided') setCameraMode('manual');
      const orbit = viewer.getCameraOrbit();
      const nextRadius = Math.max(0.11, Math.min(0.95, orbit.radius * (btn.dataset.simZoom === 'in' ? 0.82 : 1.22)));
      viewer.setAttribute('camera-orbit', `${orbit.theta}rad ${orbit.phi}rad ${nextRadius.toFixed(4)}m`);
      if (reducedMotion.matches) viewer.jumpCameraToGoal();
    });
  }

  return {
    mount,
    unmount,
    sync,
    flashButton,
    setCameraMode,
    getState: () => ({ mounted, isFallback, cameraMode, manualCutaway, inspectedComponent }),
  };
}
