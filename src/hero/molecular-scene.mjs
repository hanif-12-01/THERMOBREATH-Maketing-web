import { selectQualityProfile } from './molecular-state.mjs';

const VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aInitialPos;
layout(location = 1) in vec3 aSensorPos;
layout(location = 2) in vec3 aSignalPos;
layout(location = 3) in float aSize;
layout(location = 4) in float aSeed;
layout(location = 5) in float aKind; // 0: cloud/mote, 1: foreground bokeh, 2: glass sphere

uniform float uTime;
uniform float uMorph;
uniform float uTheme;
uniform float uAspect;
uniform float uDpr;
uniform vec2 uCenter;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform vec2 uRotation;
uniform float uScroll;

out float vKind;
out float vSeed;
out float vDepth;
out float vMorph;
out float vBoost;

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  float breathe = 1.0 + 0.035 * sin(uTime * 0.85 + aSeed * 6.2831);
  vec3 basePos = aInitialPos * breathe;

  // Gentle orbital & organic local drift around origin
  float drift = uTime * (0.24 + aSeed * 0.16);
  basePos.x += sin(drift + aInitialPos.y * 2.5) * 0.032;
  basePos.y += cos(drift * 0.9 + aInitialPos.z * 2.5) * 0.032;
  basePos.z += sin(drift * 0.8 + aInitialPos.x * 2.5) * 0.028;

  // Deterministic two-stage morph: Molecular -> Sensor Aperture -> Signal Wave
  float stagger = clamp((uMorph - aSeed * 0.24) / 0.76, 0.0, 1.0);
  float toSensor = smoothstep(0.0, 0.52, stagger);
  float toSignal = smoothstep(0.42, 1.0, stagger);

  vec3 flowPos = mix(basePos, aSensorPos, toSensor);
  vec3 signalWave = aSignalPos;
  signalWave.y += sin(signalWave.x * 5.2 - uTime * 2.3 + aSeed * 3.14) * 0.065;
  vec3 pos = mix(flowPos, signalWave, toSignal);

  // Scroll dispersion down into product section
  pos.y -= uScroll * (0.36 + aSeed * 0.28);
  pos.x += (aInitialPos.x) * uScroll * 0.22;

  // Rotate Core (less rotation on distant background motes)
  float rotWeight = aKind < 0.5 && aInitialPos.z < -1.1 ? 0.25 : 1.0 - toSignal * 0.65;
  float yaw = uRotation.y * rotWeight + uTime * 0.11 * rotWeight;
  float pitch = uRotation.x * rotWeight + uPointer.y * uPointerStrength * 0.12 * rotWeight;

  pos.xz = rot2(yaw) * pos.xz;
  pos.yz = rot2(pitch) * pos.yz;

  // Local pointer magnetic displacement
  vec2 ptrWorld = (uPointer - uCenter) * vec2(uAspect * 0.85, 0.85);
  vec2 delta = pos.xy - ptrWorld;
  float dist = length(delta);
  float repel = uPointerStrength * exp(-dist * dist * 2.8);
  pos.xy += normalize(delta + vec2(0.0001)) * repel * 0.12;
  pos.z += repel * 0.10;

  // Perspective projection around Core Offset
  float zCam = pos.z - 2.75;
  float fovScale = 1.85 / max(-zCam, 0.45);
  vec2 ndc = vec2((pos.x * fovScale) / max(uAspect, 0.45), pos.y * fovScale) + uCenter;

  gl_Position = vec4(ndc, clamp((-zCam - 0.5) / 5.5, -0.95, 0.95), 1.0);

  float kindScale = aKind > 1.5 ? 2.4 : (aKind > 0.5 ? 1.55 : 1.0);
  gl_PointSize = clamp(aSize * kindScale * fovScale * uDpr * (1.0 - uScroll * 0.25), 2.0, 96.0);

  vKind = aKind;
  vSeed = aSeed;
  vDepth = clamp((pos.z + 1.6) / 2.8, 0.0, 1.0);
  vMorph = toSignal;
  vBoost = repel;
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in float vKind;
in float vSeed;
in float vDepth;
in float vMorph;
in float vBoost;

uniform float uTheme; // 0 = Light Glass Lab, 1 = Dark Molecular Universe

out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord * 2.0 - 1.0;
  float r2 = dot(uv, uv);
  if (r2 > 1.0) discard;
  float r = sqrt(r2);

  // Palette Light vs Dark
  vec3 lightDeep = vec3(0.05, 0.22, 0.46);
  vec3 lightBlue = vec3(0.11, 0.38, 0.70);
  vec3 lightCyan = vec3(0.04, 0.50, 0.72);
  vec3 lightTeal = vec3(0.05, 0.54, 0.50);

  vec3 darkBlue = vec3(0.14, 0.39, 0.68);
  vec3 darkCyan = vec3(0.47, 0.78, 0.96);
  vec3 darkTeal = vec3(0.33, 0.78, 0.73);
  vec3 starWhite = vec3(0.94, 0.97, 1.0);

  vec3 toneDark = mix(darkCyan, darkTeal, smoothstep(0.25, 0.85, fract(vSeed * 3.7 + vMorph * 0.4)));
  toneDark = mix(darkBlue, toneDark, 0.45 + 0.55 * vDepth);

  vec3 toneLight = mix(lightCyan, lightTeal, smoothstep(0.25, 0.85, fract(vSeed * 3.7 + vMorph * 0.4)));
  toneLight = mix(lightDeep, toneLight, 0.40 + 0.60 * vDepth);

  vec3 baseTone = mix(toneLight, toneDark, uTheme);

  if (vKind > 1.5) {
    // Refractive Molecular Glass Sphere: crisp Fresnel rim, shaded bottom edge, tight top-left glint
    float nz = sqrt(max(0.0, 1.0 - r2));
    vec3 N = normalize(vec3(uv.x, -uv.y, nz));
    vec3 L = normalize(vec3(-0.52, 0.62, 0.58));
    float fresnel = pow(1.0 - nz, 2.1);
    float spec = pow(max(dot(N, L), 0.0), 26.0);
    float shade = clamp(0.45 + 0.55 * dot(N, L), 0.15, 1.0);

    vec3 lightInner = mix(vec3(0.56, 0.82, 0.96), lightBlue * 0.88, 1.0 - shade);
    vec3 glassInner = mix(lightInner, darkBlue * 0.55, uTheme);
    vec3 rimCol = mix(lightDeep, baseTone, uTheme * 0.85 + 0.15);
    vec3 col = mix(glassInner, rimCol, fresnel * 0.92 + (1.0 - uTheme) * 0.18);
    col += mix(vec3(0.98, 0.99, 1.0), starWhite, uTheme) * (spec * (0.95 - 0.12 * uTheme));

    float edge = smoothstep(1.0, 0.88, r);
    float lightAlpha = (0.48 + fresnel * 0.48 + spec * 0.35) * edge;
    float darkAlpha = (0.30 + fresnel * 0.65 + spec * 0.45) * edge;
    fragColor = vec4(col, clamp(mix(lightAlpha, darkAlpha, uTheme), 0.0, 0.96));
    return;
  }

  if (vKind > 0.5) {
    // Foreground translucent droplet (crisp azure tint in Light mode, soft bokeh in Dark mode)
    float soft = pow(max(0.0, 1.0 - r), 1.65);
    float alpha = soft * (mix(0.32, 0.22, uTheme) + vDepth * 0.24 + vBoost * 0.18);
    vec3 col = mix(mix(lightCyan, lightBlue, 0.5), mix(baseTone, vec3(1.0), 0.20 + vBoost * 0.2), uTheme);
    fragColor = vec4(col, alpha);
    return;
  }

  // Sharp luminous core mote + delicate halo
  float core = smoothstep(0.62, 0.0, r);
  float halo = exp(-r2 * 4.2);
  vec3 lightMoteCol = mix(lightDeep, lightTeal, fract(vSeed * 5.3));
  vec3 darkMoteCol = mix(baseTone, starWhite, core * (0.65 + vBoost * 0.25));
  vec3 col = mix(lightMoteCol, darkMoteCol, uTheme);
  float alpha = (core * mix(0.88, 0.65, uTheme) + halo * mix(0.46, 0.48, uTheme)) * (0.44 + 0.52 * vDepth + vBoost * 0.26);
  fragColor = vec4(col, clamp(alpha, 0.0, 0.95));
}
`;

const LINE_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aInitialPos;
layout(location = 1) in float aSeed;

uniform float uTime;
uniform float uMorph;
uniform float uAspect;
uniform vec2 uCenter;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform vec2 uRotation;
uniform float uScroll;

out float vAlpha;

mat2 rot2(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, -s, s, c);
}

void main() {
  float breathe = 1.0 + 0.035 * sin(uTime * 0.85 + aSeed * 6.2831);
  vec3 pos = aInitialPos * breathe;
  pos.y -= uScroll * 0.36;

  float yaw = uRotation.y + uTime * 0.11;
  float pitch = uRotation.x + uPointer.y * uPointerStrength * 0.12;
  pos.xz = rot2(yaw) * pos.xz;
  pos.yz = rot2(pitch) * pos.yz;

  float zCam = pos.z - 2.75;
  float fovScale = 1.85 / max(-zCam, 0.45);
  vec2 ndc = vec2((pos.x * fovScale) / max(uAspect, 0.45), pos.y * fovScale) + uCenter;

  gl_Position = vec4(ndc, clamp((-zCam - 0.5) / 5.5, -0.95, 0.95), 1.0);
  vAlpha = (1.0 - smoothstep(0.05, 0.55, uMorph)) * (1.0 - uScroll * 0.85);
}
`;

const LINE_FRAGMENT_SHADER = `#version 300 es
precision highp float;
in float vAlpha;
uniform float uTheme;
out vec4 fragColor;
void main() {
  vec3 lightLine = vec3(0.07, 0.30, 0.58);
  vec3 darkLine = vec3(0.42, 0.78, 0.94);
  vec3 col = mix(lightLine, darkLine, uTheme);
  fragColor = vec4(col, vAlpha * mix(0.38, 0.28, uTheme));
}
`;

function compileShader(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const info = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`GLSL compile error: ${info}`);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const info = gl.getProgramInfoLog(prog);
    gl.deleteProgram(prog);
    throw new Error(`GLSL link error: ${info}`);
  }
  return prog;
}

function makePrng(seed = 1337) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildMolecularGeometry(profile) {
  const rand = makePrng(20261125);
  const { particleCount, glassNodes, bondCount } = profile;

  // 5 Asymmetric organic clusters forming THE MOLECULAR CORE
  const lobes = [
    [-0.30, 0.14, 0.10],
    [0.26, 0.34, -0.18],
    [0.36, -0.22, 0.24],
    [-0.14, -0.36, -0.22],
    [0.05, 0.04, 0.34],
  ];

  const initialPos = new Float32Array(particleCount * 3);
  const sensorPos = new Float32Array(particleCount * 3);
  const signalPos = new Float32Array(particleCount * 3);
  const sizes = new Float32Array(particleCount);
  const seeds = new Float32Array(particleCount);
  const kinds = new Float32Array(particleCount);

  const glassCenters = [];
  const bgCount = Math.round(particleCount * 0.24);
  const fgCount = Math.round(particleCount * 0.06);

  for (let i = 0; i < particleCount; i += 1) {
    const rSeed = rand();
    seeds[i] = rSeed;
    const i3 = i * 3;

    let ix;
    let iy;
    let iz;
    let kind = 0;
    let size = 4.2 + rand() * 5.8;

    if (i < glassNodes) {
      // Focal translucent glass spheres sitting on outer asymmetric shell
      const lobe = lobes[i % lobes.length];
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(2 * rand() - 1);
      const rad = 0.22 + rand() * 0.34;
      ix = lobe[0] + rad * Math.sin(phi) * Math.cos(theta);
      iy = lobe[1] + rad * Math.sin(phi) * Math.sin(theta);
      iz = lobe[2] + rad * Math.cos(phi);
      glassCenters.push([ix, iy, iz, rSeed]);
      kind = 2;
      size = 13 + rand() * 14;
    } else if (i < glassNodes + fgCount) {
      // Foreground large soft bokeh droplets
      ix = (rand() - 0.5) * 2.1;
      iy = (rand() - 0.5) * 1.4;
      iz = 0.72 + rand() * 0.55;
      kind = 1;
      size = 11 + rand() * 11;
    } else if (i < glassNodes + fgCount + bgCount) {
      // Background deep micro motes
      ix = (rand() - 0.5) * 3.4;
      iy = (rand() - 0.5) * 2.0;
      iz = -1.9 + rand() * 1.1;
      kind = 0;
      size = 2.6 + rand() * 3.4;
    } else {
      // Midground Core organic lobe + helical ribbons
      const lobe = lobes[i % lobes.length];
      const angle = rand() * Math.PI * 2;
      const spread = Math.pow(rand(), 0.72) * 0.44;
      const twist = angle + spread * 4.0;
      ix = lobe[0] * 0.92 + Math.cos(twist) * spread;
      iy = lobe[1] * 0.92 + Math.sin(twist) * spread * 0.88;
      iz = lobe[2] * 0.92 + (rand() - 0.5) * spread * 1.35;
      kind = 0;
      size = 3.2 + rand() * 6.4;
    }

    initialPos[i3] = ix;
    initialPos[i3 + 1] = iy;
    initialPos[i3 + 2] = iz;

    // Stage B Target: Focused curved sensor surface grid
    const col = ((i % 48) / 47 - 0.5) * 1.15;
    const row = (Math.floor(i / 48) / Math.max(1, Math.ceil(particleCount / 48)) - 0.5) * 0.72;
    sensorPos[i3] = col;
    sensorPos[i3 + 1] = row;
    sensorPos[i3 + 2] = -0.14 + Math.cos(col * 1.8) * 0.16;

    // Stage C Target: Multi-harmonic 3D digital response signal curves (spread glass nodes evenly across crests!)
    const u = i < glassNodes
      ? (i / Math.max(1, glassNodes - 1)) * 1.65 - 0.58
      : (i / particleCount) * 2.0 - 1.0;
    const lane = (i % 3) - 1;
    const xSig = u * 1.18;
    const env = Math.exp(-u * u * 1.05);
    const ySig = lane * 0.16 + Math.sin(xSig * 4.5 + lane * 0.8) * 0.22 * env;
    const zSig = Math.cos(xSig * 3.0 + lane) * 0.14;
    signalPos[i3] = xSig;
    signalPos[i3 + 1] = ySig;
    signalPos[i3 + 2] = zSig;

    sizes[i] = size;
    kinds[i] = kind;
  }

  // Selective filaments connecting glass spheres to nearby neighbors + 2 subtle tilted orbital ellipses
  const lineVerts = [];
  const lineSeeds = [];
  let createdBonds = 0;
  for (let a = 0; a < glassCenters.length && createdBonds < bondCount; a += 1) {
    const ga = glassCenters[a];
    const neighbors = [];
    for (let b = a + 1; b < glassCenters.length; b += 1) {
      const gb = glassCenters[b];
      const d = Math.hypot(ga[0] - gb[0], ga[1] - gb[1], ga[2] - gb[2]);
      if (d < 0.72) neighbors.push([d, gb]);
    }
    neighbors.sort((x, y) => x[0] - y[0]);
    for (const [, gb] of neighbors.slice(0, 4)) {
      if (createdBonds >= bondCount) break;
      lineVerts.push(ga[0], ga[1], ga[2], gb[0], gb[1], gb[2]);
      lineSeeds.push(ga[3], gb[3]);
      createdBonds += 1;
    }
  }

  // Add 2 subtle tilted orbital arcs
  const orbitSegments = 56;
  for (let o = 0; o < 2; o += 1) {
    const rx = o === 0 ? 0.96 : 0.78;
    const ry = o === 0 ? 0.52 : 0.64;
    const tilt = o === 0 ? 0.48 : -0.62;
    for (let s = 0; s < orbitSegments; s += 1) {
      const t0 = (s / orbitSegments) * Math.PI * 2;
      const t1 = ((s + 1) / orbitSegments) * Math.PI * 2;
      const x0 = Math.cos(t0) * rx;
      const y0 = Math.sin(t0) * ry * Math.cos(tilt);
      const z0 = Math.sin(t0) * ry * Math.sin(tilt);
      const x1 = Math.cos(t1) * rx;
      const y1 = Math.sin(t1) * ry * Math.cos(tilt);
      const z1 = Math.sin(t1) * ry * Math.sin(tilt);
      lineVerts.push(x0, y0, z0, x1, y1, z1);
      lineSeeds.push(0.5, 0.5);
    }
  }

  return {
    particleCount,
    initialPos,
    sensorPos,
    signalPos,
    sizes,
    seeds,
    kinds,
    linePos: new Float32Array(lineVerts),
    lineSeeds: new Float32Array(lineSeeds),
    lineVertexCount: lineVerts.length / 3,
  };
}

export function createMolecularScene(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: false,
  });
  if (!gl) return null;

  let pointProgram = createProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER);
  let lineProgram = createProgram(gl, LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);

  let width = 1280;
  let height = 720;
  let dpr = 1;
  let quality = selectQualityProfile({ width: window.innerWidth, hardwareConcurrency: navigator.hardwareConcurrency || 4 });
  let geom = buildMolecularGeometry(quality);

  let pointVao = gl.createVertexArray();
  let lineVao = gl.createVertexArray();
  const buffers = [];

  const uploadBuffers = () => {
    while (buffers.length) gl.deleteBuffer(buffers.pop());

    const bindAttr = (vao, loc, data, comps) => {
      gl.bindVertexArray(vao);
      const buf = gl.createBuffer();
      buffers.push(buf);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, comps, gl.FLOAT, false, 0, 0);
    };

    bindAttr(pointVao, 0, geom.initialPos, 3);
    bindAttr(pointVao, 1, geom.sensorPos, 3);
    bindAttr(pointVao, 2, geom.signalPos, 3);
    bindAttr(pointVao, 3, geom.sizes, 1);
    bindAttr(pointVao, 4, geom.seeds, 1);
    bindAttr(pointVao, 5, geom.kinds, 1);

    bindAttr(lineVao, 0, geom.linePos, 3);
    bindAttr(lineVao, 1, geom.lineSeeds, 1);
    gl.bindVertexArray(null);
  };

  uploadBuffers();

  const uP = {
    time: gl.getUniformLocation(pointProgram, 'uTime'),
    morph: gl.getUniformLocation(pointProgram, 'uMorph'),
    theme: gl.getUniformLocation(pointProgram, 'uTheme'),
    aspect: gl.getUniformLocation(pointProgram, 'uAspect'),
    dpr: gl.getUniformLocation(pointProgram, 'uDpr'),
    center: gl.getUniformLocation(pointProgram, 'uCenter'),
    pointer: gl.getUniformLocation(pointProgram, 'uPointer'),
    pointerStrength: gl.getUniformLocation(pointProgram, 'uPointerStrength'),
    rotation: gl.getUniformLocation(pointProgram, 'uRotation'),
    scroll: gl.getUniformLocation(pointProgram, 'uScroll'),
  };
  const uL = {
    time: gl.getUniformLocation(lineProgram, 'uTime'),
    morph: gl.getUniformLocation(lineProgram, 'uMorph'),
    theme: gl.getUniformLocation(lineProgram, 'uTheme'),
    aspect: gl.getUniformLocation(lineProgram, 'uAspect'),
    center: gl.getUniformLocation(lineProgram, 'uCenter'),
    pointer: gl.getUniformLocation(lineProgram, 'uPointer'),
    pointerStrength: gl.getUniformLocation(lineProgram, 'uPointerStrength'),
    rotation: gl.getUniformLocation(lineProgram, 'uRotation'),
    scroll: gl.getUniformLocation(lineProgram, 'uScroll'),
  };

  let lost = false;

  const resize = (nextW, nextH) => {
    width = Math.max(300, Math.round(nextW));
    height = Math.max(360, Math.round(nextH));
    const nextQuality = selectQualityProfile({ width: window.innerWidth, hardwareConcurrency: navigator.hardwareConcurrency || 4 });
    if (nextQuality.tier !== quality.tier) {
      quality = nextQuality;
      geom = buildMolecularGeometry(quality);
      uploadBuffers();
    }
    dpr = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const render = ({ time, state, themeMix }) => {
    if (lost) return;
    const aspect = width / Math.max(height, 1);
    const center = width >= 960 ? [0.36, 0.03] : [0.0, -0.14];

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    // 1. Selective molecular bonds + tilted orbit arcs
    gl.useProgram(lineProgram);
    gl.uniform1f(uL.time, time);
    gl.uniform1f(uL.morph, state.morph);
    gl.uniform1f(uL.theme, themeMix);
    gl.uniform1f(uL.aspect, aspect);
    gl.uniform2f(uL.center, center[0], center[1]);
    gl.uniform2f(uL.pointer, state.pointerX, state.pointerY);
    gl.uniform1f(uL.pointerStrength, state.pointerStrength);
    gl.uniform2f(uL.rotation, state.rotX, state.rotY);
    gl.uniform1f(uL.scroll, state.scrollMix);
    gl.bindVertexArray(lineVao);
    gl.drawArrays(gl.LINES, 0, geom.lineVertexCount);

    // 2. Layered Particles & Refractive Glass Spheres
    gl.useProgram(pointProgram);
    gl.uniform1f(uP.time, time);
    gl.uniform1f(uP.morph, state.morph);
    gl.uniform1f(uP.theme, themeMix);
    gl.uniform1f(uP.aspect, aspect);
    gl.uniform1f(uP.dpr, dpr);
    gl.uniform2f(uP.center, center[0], center[1]);
    gl.uniform2f(uP.pointer, state.pointerX, state.pointerY);
    gl.uniform1f(uP.pointerStrength, state.pointerStrength);
    gl.uniform2f(uP.rotation, state.rotX, state.rotY);
    gl.uniform1f(uP.scroll, state.scrollMix);
    gl.bindVertexArray(pointVao);
    gl.drawArrays(gl.POINTS, 0, geom.particleCount);
    gl.bindVertexArray(null);
  };

  const onLost = (e) => {
    e.preventDefault();
    lost = true;
  };
  const onRestored = () => {
    lost = false;
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);

  const dispose = () => {
    canvas.removeEventListener('webglcontextlost', onLost);
    canvas.removeEventListener('webglcontextrestored', onRestored);
    while (buffers.length) gl.deleteBuffer(buffers.pop());
    if (pointVao) gl.deleteVertexArray(pointVao);
    if (lineVao) gl.deleteVertexArray(lineVao);
    if (pointProgram) gl.deleteProgram(pointProgram);
    if (lineProgram) gl.deleteProgram(lineProgram);
  };

  return {
    resize,
    render,
    dispose,
    getProfile: () => quality,
  };
}
