/**
 * THE_SCIENCE_WITHIN_SCENE — Procedural WebGL2 + GLSL ES 3.00 Renderer
 * Combines translucent bilateral human-inspired lung shells (with left/right
 * asymmetry and cardiac notch), trachea, bilateral bronchial branching,
 * microscopic alveolar clusters, molecular particle field, Zone D environmental
 * variables, and Zone E external conceptual sensor + digital signal waves.
 */

const MESH_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPosition;
layout(location = 1) in vec3 aNormal;
layout(location = 2) in float aZone;  // 0: trachea/bronchi, 1: alveolar clusters, 2: external sensor plate, 3: outer lung glass
layout(location = 3) in float aFlowT; // 0..1 progression

uniform mat4 uViewProj;
uniform float uTime;
uniform float uLungReveal;
uniform float uMicroWeight;
uniform float uVarWeight;
uniform float uSensorWeight;

out vec3 vWorldPos;
out vec3 vNormal;
out float vZone;
out float vFlowT;

void main() {
  vec3 pos = aPosition;
  vec3 norm = aNormal;

  if (aZone > 2.5) {
    // Artistic organic shimmer on translucent lung surface (not a physiological simulation)
    float breathPulse = sin(uTime * 0.72) * 0.016;
    pos += norm * breathPulse;
    // Slight subtle condensation reveal when lungReveal rises
    float scaleBias = mix(1.06, 1.0, clamp(uLungReveal, 0.0, 1.0));
    pos.xz *= scaleBias;
  } else if (aZone < 1.5) {
    float wave = sin(uTime * 0.85 - aFlowT * 2.5 + pos.y * 0.8);
    float amp = aZone > 0.5 ? 0.018 : 0.010;
    pos += norm * (wave * amp * (1.0 + uMicroWeight * 0.25));
  } else {
    // External conceptual sensing wafer poise (strictly outside biological tissue)
    pos.y += sin(uTime * 0.92) * (0.01 + uSensorWeight * 0.008);
  }

  vWorldPos = pos;
  vNormal = normalize(norm + vec3(0.0, 0.0001, 0.0));
  vZone = aZone;
  vFlowT = aFlowT;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

const MESH_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec3 vWorldPos;
in vec3 vNormal;
in float vZone;
in float vFlowT;

uniform vec3 uCameraPos;
uniform float uTime;
uniform float uTheme;       // 0.0 = Light Glass Lab, 1.0 = Dark Molecular Cosmos
uniform float uLungReveal;
uniform float uMicroWeight;
uniform float uVarWeight;
uniform float uSensorWeight;

out vec4 fragColor;

void main() {
  vec3 N = normalize(vNormal + vec3(0.0, 0.0001, 0.0));
  vec3 V = normalize(uCameraPos - vWorldPos + vec3(0.0, 0.0, 0.0001));
  float ndotv = abs(dot(N, V));
  float fresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 2.2);

  vec3 L = normalize(vec3(-0.42, 0.78, 0.64));
  vec3 H = normalize(L + V);
  float spec = pow(max(dot(N, H), 0.0), 38.0);

  if (vZone > 2.5) {
    // Zone B Outer Bilateral Lung Glass Shells
    vec3 darkCore = vec3(0.08, 0.24, 0.48);
    vec3 darkRim  = vec3(0.48, 0.84, 0.99);
    vec3 lightCore = vec3(0.11, 0.40, 0.74);
    vec3 lightRim  = vec3(0.05, 0.50, 0.80);

    float glassFresnel = pow(clamp(1.0 - ndotv, 0.0, 1.0), 1.65);
    vec3 coreCol = mix(lightCore, darkCore, uTheme);
    vec3 rimCol  = mix(lightRim, darkRim, uTheme);
    vec3 tealTint = mix(vec3(0.04, 0.58, 0.58), vec3(0.36, 0.86, 0.80), uTheme);

    rimCol = mix(rimCol, tealTint, 0.28 + uVarWeight * 0.28);
    vec3 col = mix(coreCol, rimCol, glassFresnel * 0.94);
    col += vec3(0.92, 0.98, 1.0) * spec * mix(0.62, 0.52, uTheme);

    // Subtle elevation reveal fade-in & gentle translucent fade in Ch03 microscopic focus
    float revealAlpha = smoothstep(0.04, 0.85, uLungReveal);
    float microSoften = mix(1.0, 0.62, clamp(uMicroWeight, 0.0, 1.0));
    float baseA = mix(0.16, 0.14, uTheme);
    float rimA  = glassFresnel * mix(0.84, 0.78, uTheme);
    float alpha = clamp((baseA + rimA) * revealAlpha * microSoften, 0.0, 0.84);
    fragColor = vec4(col, alpha);
    return;
  }

  if (vZone > 1.5) {
    // Zone E External Conceptual Sensing Wafer (strictly outside biological anatomy)
    vec3 darkBody = vec3(0.08, 0.22, 0.42);
    vec3 darkRim  = vec3(0.32, 0.86, 0.82);
    vec3 lightBody = vec3(0.07, 0.30, 0.58);
    vec3 lightRim  = vec3(0.04, 0.56, 0.62);

    vec3 bodyCol = mix(lightBody, darkBody, uTheme);
    vec3 rimCol  = mix(lightRim, darkRim, uTheme);

    float pulse = 0.5 + 0.5 * sin(vFlowT * 9.0 - uTime * 2.4);
    float band = smoothstep(0.62, 0.98, pulse) * (0.25 + uSensorWeight * 0.75);
    vec3 col = mix(bodyCol, rimCol, fresnel * 0.85 + band * 0.35);
    col += vec3(0.78, 0.96, 1.0) * spec * 0.46;

    float alpha = mix(0.22, 0.18, uTheme) + fresnel * mix(0.56, 0.52, uTheme) + uSensorWeight * 0.20;
    fragColor = vec4(col, clamp(alpha, 0.0, 0.88));
    return;
  }

  // Zones B (trachea + bronchial tree, aZone=0) & C (alveolar microscopic clusters, aZone=1)
  float flowWave = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(vFlowT * 8.0 - uTime * 2.1));
  vec3 darkCore = vec3(0.06, 0.22, 0.44);
  vec3 darkRim  = vec3(0.42, 0.82, 0.96);
  vec3 darkTeal = vec3(0.34, 0.84, 0.76);

  vec3 lightCore = vec3(0.08, 0.34, 0.66);
  vec3 lightRim  = vec3(0.04, 0.50, 0.76);
  vec3 lightTeal = vec3(0.03, 0.56, 0.54);

  vec3 coreCol = mix(lightCore, darkCore, uTheme);
  vec3 rimCol  = mix(lightRim, darkRim, uTheme);
  vec3 tealCol = mix(lightTeal, darkTeal, uTheme);

  rimCol = mix(rimCol, tealCol, clamp(vZone * 0.6 + uMicroWeight * 0.45, 0.0, 1.0));
  vec3 col = mix(coreCol, rimCol, fresnel * 0.9);
  col += tealCol * flowWave * (0.20 + uMicroWeight * 0.28 + uVarWeight * 0.15);
  col += vec3(0.88, 0.96, 1.0) * spec * mix(0.52, 0.42, uTheme);

  float baseA = mix(0.22, 0.18, uTheme) + vZone * 0.05;
  float rimA  = fresnel * mix(0.68, 0.62, uTheme);
  float boost = vZone > 0.5 ? (0.15 + uMicroWeight * 0.28) : (0.14 + uLungReveal * 0.18);
  float alpha = clamp(baseA + rimA * boost + flowWave * 0.10, 0.0, 0.90);
  fragColor = vec4(col, alpha);
}
`;

const PARTICLE_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in float aSize;
layout(location = 2) in float aSeed;
layout(location = 3) in float aSpecies; // 0: molecular field, 1: ambient motes, 2: T/RH/env variables, 3: ex-vivo sensor stream

uniform mat4 uViewProj;
uniform float uTime;
uniform float uDpr;
uniform vec2 uPointer;
uniform float uPointerStrength;
uniform float uMolecularSpread;
uniform float uMicroWeight;
uniform float uVarWeight;
uniform float uSensorWeight;
uniform float uVarSelect; // 0: temp, 1: humidity, 2: env, 3: drift

out float vSpecies;
out float vSeed;
out float vGlow;

void main() {
  vec3 pos = aPos;
  float t = uTime * (0.36 + aSeed * 0.34);
  pos.x += sin(t + aPos.y * 2.0) * 0.045;
  pos.y += cos(t * 0.85 + aPos.z * 2.0) * 0.042;
  pos.z += sin(t * 0.72 + aPos.x * 2.0) * 0.042;

  if (aSpecies < 0.5) {
    // Chapter 01 wide molecular breath cloud subtly condenses toward anatomy in Ch02+
    float spreadScale = mix(0.84, 1.38, clamp(uMolecularSpread, 0.0, 1.0));
    pos.xy *= spreadScale;
  } else if (aSpecies > 2.5) {
    // Zone E Directed breath-to-sensor stream (strictly outside biological lung -> Zone E plate)
    float s = fract(aSeed + uTime * (0.19 + uSensorWeight * 0.24));
    pos = mix(vec3(0.92, 0.02, 0.16), vec3(2.24, 0.14, 0.22), s);
    pos.y += sin(s * 6.2831 + aSeed * 10.0) * (0.18 * (1.0 - s * 0.6));
    pos.z += cos(s * 5.0 + aSeed * 8.0) * 0.15;
  }

  vec4 clip = uViewProj * vec4(pos, 1.0);
  vec2 ndc = clip.xy / max(clip.w, 0.001);
  vec2 delta = ndc - uPointer;
  float dist = length(delta);
  float push = uPointerStrength * exp(-dist * dist * 16.0);
  pos.xy += normalize(delta + vec2(0.0001)) * push * 0.15;

  vec4 finalClip = uViewProj * vec4(pos, 1.0);
  gl_Position = finalClip;

  float depthFactor = clamp(4.8 / max(finalClip.w, 1.15), 0.55, 1.9);
  float scale = 1.0;
  float glow = 0.75;

  if (aSpecies < 0.5) {
    scale = 1.05 + uMolecularSpread * 0.42 + uMicroWeight * 0.18;
    glow = 0.78 + uMolecularSpread * 0.35;
  } else if (aSpecies > 1.5 && aSpecies < 2.5) {
    float envPulse = 1.0 + 0.18 * sin(uTime * 1.4 + uVarSelect + aSeed * 6.0);
    scale = (0.95 + uVarWeight * 0.72) * envPulse;
    glow = 0.42 + uVarWeight * 0.85;
  } else if (aSpecies > 2.5) {
    scale = 0.85 + uSensorWeight * 0.68;
    glow = 0.34 + uSensorWeight * 0.86;
  }

  gl_PointSize = clamp(aSize * scale * depthFactor * uDpr, 2.0, 42.0);
  vSpecies = aSpecies;
  vSeed = aSeed;
  vGlow = glow + push * 0.38;
}
`;

const PARTICLE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in float vSpecies;
in float vSeed;
in float vGlow;

uniform float uTheme;
uniform float uVarWeight;
uniform float uSensorWeight;
uniform float uVarSelect;

out vec4 fragColor;

void main() {
  vec2 uv = gl_PointCoord - vec2(0.5);
  float r = length(uv);
  if (r > 0.5) discard;

  float core = smoothstep(0.5, 0.0, r);
  float ring = smoothstep(0.5, 0.25, r) * 0.42;
  float intensity = pow(core, 1.55) + ring;

  vec3 colDark = vec3(0.48, 0.82, 0.98);
  vec3 colLight = vec3(0.07, 0.42, 0.76);

  if (vSpecies < 0.5) {
    colDark = mix(vec3(0.48, 0.80, 0.97), vec3(0.35, 0.84, 0.76), fract(vSeed * 3.7));
    colLight = mix(vec3(0.08, 0.40, 0.74), vec3(0.04, 0.54, 0.54), fract(vSeed * 3.7));
  } else if (vSpecies > 1.5 && vSpecies < 2.5) {
    // Zone D Variables (cool silver-aqua / pearl-blue, zero pathological red)
    vec3 warmGold = vec3(0.86, 0.90, 0.76);
    vec3 coolAqua = vec3(0.50, 0.88, 0.96);
    float shift = clamp(0.25 + 0.5 * sin(uVarSelect * 1.57 + vSeed * 4.0) * 0.5, 0.0, 0.85);
    colDark = mix(coolAqua, warmGold, shift * uVarWeight);
    colLight = mix(vec3(0.05, 0.54, 0.68), vec3(0.14, 0.45, 0.64), shift * uVarWeight);
  } else if (vSpecies > 2.5) {
    colDark = mix(vec3(0.36, 0.84, 0.80), vec3(0.64, 0.95, 0.92), uSensorWeight);
    colLight = mix(vec3(0.04, 0.56, 0.58), vec3(0.09, 0.42, 0.76), 0.35);
  }

  vec3 col = mix(colLight, colDark, uTheme);
  float alpha = clamp(intensity * vGlow * mix(0.76, 0.74, uTheme), 0.0, 0.95);
  fragColor = vec4(col, alpha);
}
`;

const LINE_VERTEX_SHADER = `#version 300 es
precision highp float;

layout(location = 0) in vec3 aPos;
layout(location = 1) in float aLineT;
layout(location = 2) in float aChannel; // 0: external wafer grid, 1: MOS signal A, 2: MOS signal B

uniform mat4 uViewProj;
uniform float uTime;
uniform float uSensorWeight;

out float vChannel;

void main() {
  vec3 pos = aPos;
  if (aChannel > 0.5) {
    float freq = aChannel > 1.5 ? 9.5 : 7.0;
    float speed = aChannel > 1.5 ? 2.8 : 2.1;
    float amp = (0.05 + uSensorWeight * 0.09) * sin(aLineT * 3.14159);
    pos.y += sin(aLineT * freq - uTime * speed) * amp;
  } else {
    pos.y += sin(uTime * 0.92) * (0.01 + uSensorWeight * 0.008);
  }
  vChannel = aChannel;
  gl_Position = uViewProj * vec4(pos, 1.0);
}
`;

const LINE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

in float vChannel;

uniform float uTheme;
uniform float uSensorWeight;

out vec4 fragColor;

void main() {
  vec3 darkLine = vChannel > 0.5 ? vec3(0.36, 0.90, 0.84) : vec3(0.46, 0.80, 0.97);
  vec3 lightLine = vChannel > 0.5 ? vec3(0.03, 0.54, 0.56) : vec3(0.08, 0.42, 0.76);
  vec3 col = mix(lightLine, darkLine, uTheme);
  float alpha = vChannel > 0.5 ? (0.28 + uSensorWeight * 0.64) : (0.24 + uSensorWeight * 0.36);
  fragColor = vec4(col, alpha);
}
`;

function createShader(gl, type, source) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Shader creation failed');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) || 'Unknown GLSL compile error';
    gl.deleteShader(shader);
    throw new Error(log);
  }
  return shader;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Program creation failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'Unknown link error';
    gl.deleteProgram(prog);
    throw new Error(log);
  }
  return prog;
}

function vecSub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function vecAdd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function vecScale(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function vecCross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function vecNormalize(a) {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}
function vecDot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

function evalCubicBezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return [
    uuu * p0[0] + 3 * uu * t * p1[0] + 3 * u * tt * p2[0] + ttt * p3[0],
    uuu * p0[1] + 3 * uu * t * p1[1] + 3 * u * tt * p2[1] + ttt * p3[1],
    uuu * p0[2] + 3 * uu * t * p1[2] + 3 * u * tt * p2[2] + ttt * p3[2],
  ];
}

function evalCubicTangent(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return vecNormalize([
    3 * u * u * (p1[0] - p0[0]) + 6 * u * t * (p2[0] - p1[0]) + 3 * t * t * (p3[0] - p2[0]),
    3 * u * u * (p1[1] - p0[1]) + 6 * u * t * (p2[1] - p1[1]) + 3 * t * t * (p3[1] - p2[1]),
    3 * u * u * (p1[2] - p0[2]) + 6 * u * t * (p2[2] - p1[2]) + 3 * t * t * (p3[2] - p2[2]),
  ]);
}

function buildBiomedicalGeometry(quality) {
  const vertices = [];
  const indices = [];

  function pushVertex(pos, normal, zone, flowT) {
    vertices.push(pos[0], pos[1], pos[2], normal[0], normal[1], normal[2], zone, flowT);
    return (vertices.length / 8) - 1;
  }

  function addTube(p0, p1, p2, p3, rStart, rEnd, zone, flowOffset, flowSpan, ringMod = 0) {
    const segs = quality.tubularSegments;
    const rads = quality.radialSegments;
    const baseVertex = vertices.length / 8;
    let prevT = evalCubicTangent(p0, p1, p2, p3, 0);
    const upHint = Math.abs(prevT[1]) < 0.85 ? [0, 1, 0] : [1, 0, 0];
    let frameN = vecNormalize(vecCross(upHint, prevT));
    let frameB = vecNormalize(vecCross(prevT, frameN));

    for (let i = 0; i <= segs; i += 1) {
      const t = i / segs;
      const center = evalCubicBezier(p0, p1, p2, p3, t);
      const tang = evalCubicTangent(p0, p1, p2, p3, t);
      const proj = vecDot(frameN, tang);
      frameN = vecNormalize(vecSub(frameN, vecScale(tang, proj)));
      frameB = vecNormalize(vecCross(tang, frameN));
      prevT = tang;

      const ringRib = ringMod ? Math.sin(t * Math.PI * 12) * ringMod : 0;
      const r = rStart + (rEnd - rStart) * t + ringRib;
      const flowT = flowOffset + flowSpan * t;

      for (let j = 0; j <= rads; j += 1) {
        const theta = (j / rads) * Math.PI * 2;
        const normal = vecNormalize(vecAdd(vecScale(frameN, Math.cos(theta)), vecScale(frameB, Math.sin(theta))));
        const pos = vecAdd(center, vecScale(normal, r));
        pushVertex(pos, normal, zone, flowT);
      }
    }

    const stride = rads + 1;
    for (let i = 0; i < segs; i += 1) {
      for (let j = 0; j < rads; j += 1) {
        const a = baseVertex + i * stride + j;
        const b = baseVertex + (i + 1) * stride + j;
        const c = baseVertex + (i + 1) * stride + j + 1;
        const d = baseVertex + i * stride + j + 1;
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  function addAlveolarSphere(center, radius, zone, flowT, latBands = 10, lonBands = 14) {
    const baseVertex = vertices.length / 8;
    for (let lat = 0; lat <= latBands; lat += 1) {
      const phi = (lat / latBands) * Math.PI;
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      for (let lon = 0; lon <= lonBands; lon += 1) {
        const theta = (lon / lonBands) * Math.PI * 2;
        const normal = vecNormalize([Math.cos(theta) * sinPhi, cosPhi, Math.sin(theta) * sinPhi]);
        const wobble = 1.0 + 0.06 * Math.sin(phi * 3.0 + theta * 2.0);
        const pos = [
          center[0] + normal[0] * radius * wobble,
          center[1] + normal[1] * radius * wobble,
          center[2] + normal[2] * radius * wobble,
        ];
        pushVertex(pos, normal, zone, flowT);
      }
    }
    const stride = lonBands + 1;
    for (let lat = 0; lat < latBands; lat += 1) {
      for (let lon = 0; lon < lonBands; lon += 1) {
        const a = baseVertex + lat * stride + lon;
        const b = baseVertex + (lat + 1) * stride + lon;
        const c = baseVertex + (lat + 1) * stride + lon + 1;
        const d = baseVertex + lat * stride + lon + 1;
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  /**
   * Sculpted human-inspired translucent lung shell (conceptual anatomical silhouette):
   * - Tapered superior apex, wider lateral costal curve, concave diaphragmatic base,
   * - Right lung (side = -1): slightly broader, shorter above diaphragm, 3 subtle contour waves
   * - Left lung (side = +1): distinct medial cardiac notch indentation & sleeker width.
   */
  function addLungLobe(side) {
    const latBands = quality.lungLat;
    const lonBands = quality.lungLon;
    const isLeft = side > 0;
    const baseVertex = vertices.length / 8;

    function evalLungSurface(u, v) {
      const phi = v * Math.PI; // 0 = apex (+y), PI = base (-y)
      const theta = u * Math.PI * 2;
      const sy = Math.cos(phi);
      const sinP = Math.sin(phi);
      const ux = Math.cos(theta) * sinP;
      const uz = Math.sin(theta) * sinP;

      // Taper near apex, swell mid-lower chest
      const apexTaper = 0.42 + 0.68 * Math.pow(v, 0.58);
      const widthBase = isLeft ? 0.41 : 0.47;
      let rx = ux * widthBase * apexTaper;
      const rz = uz * 0.36 * (0.62 + 0.44 * sinP);
      let ry = sy * (isLeft ? 0.80 : 0.76);

      // Gentle diaphragmatic concavity on the base
      if (sy < -0.35) {
        const baseFactor = Math.min(1, (-sy - 0.35) / 0.65);
        ry += baseFactor * baseFactor * 0.14 * (1 - 0.45 * Math.abs(ux));
      }

      // Flatten medial mediastinal surface slightly facing x = 0
      const towardMedial = isLeft ? ux < 0 : ux > 0;
      if (towardMedial) {
        rx *= 0.66;
      }

      // Cardiac notch indentation on left lung anteromedial lower third
      if (isLeft && ux < 0.05 && sy < 0.15 && sy > -0.78 && uz > -0.25) {
        const notch = Math.exp(-Math.pow((sy + 0.32) / 0.36, 2)) * Math.max(0, 0.2 - ux) * 0.34;
        rx += notch;
      }

      // Interlobar subtle contour ripple for sculptural organic feel
      const fissure = Math.sin((sy - side * ux * 0.4) * 5.2) * 0.014;
      const xOffset = side * 0.52;
      const yOffset = isLeft ? -0.02 : 0.0;

      return [xOffset + rx + fissure * 0.5, yOffset + ry, rz];
    }

    const eps = 0.015;
    for (let lat = 0; lat <= latBands; lat += 1) {
      const v = Math.min(0.996, Math.max(0.004, lat / latBands));
      for (let lon = 0; lon <= lonBands; lon += 1) {
        const u = lon / lonBands;
        const pos = evalLungSurface(u, v);
        const pU = evalLungSurface((u + eps) % 1, v);
        const pV = evalLungSurface(u, Math.min(0.999, v + eps));
        const dU = vecSub(pU, pos);
        const dV = vecSub(pV, pos);
        // Outward normal via finite-difference cross product
        let norm = vecCross(dV, dU);
        const radial = [pos[0] - side * 0.5, pos[1], pos[2]];
        if (vecDot(norm, radial) < 0) norm = vecScale(norm, -1);
        norm = vecNormalize(norm);
        pushVertex(pos, norm, 3.0, v);
      }
    }

    const stride = lonBands + 1;
    for (let lat = 0; lat < latBands; lat += 1) {
      for (let lon = 0; lon < lonBands; lon += 1) {
        const a = baseVertex + lat * stride + lon;
        const b = baseVertex + (lat + 1) * stride + lon;
        const c = baseVertex + (lat + 1) * stride + lon + 1;
        const d = baseVertex + lat * stride + lon + 1;
        indices.push(a, b, d, b, c, d);
      }
    }
  }

  // Zone B: Bilateral Lung Glass Shells (Right anatomical on -X, Left anatomical on +X)
  addLungLobe(-1);
  addLungLobe(1);

  // Zone B: Trachea + Bilateral Bronchial Tree nested cleanly inside lungs
  addTube([0.0, 1.24, -0.02], [0.0, 1.02, 0.0], [0.0, 0.78, 0.02], [0.0, 0.54, 0.02], 0.115, 0.105, 0.0, 0.0, 0.25, 0.008);

  // Right lung bronchial tree (-X)
  addTube([0.0, 0.56, 0.02], [-0.18, 0.44, 0.02], [-0.32, 0.34, 0.02], [-0.46, 0.22, 0.02], 0.088, 0.056, 0.0, 0.24, 0.34);
  addTube([-0.34, 0.34, 0.02], [-0.48, 0.46, 0.0], [-0.58, 0.52, -0.04], [-0.66, 0.56, -0.02], 0.052, 0.028, 0.0, 0.54, 0.35);
  addTube([-0.44, 0.22, 0.02], [-0.58, 0.06, 0.08], [-0.66, -0.14, 0.06], [-0.72, -0.34, 0.02], 0.052, 0.026, 0.0, 0.56, 0.38);
  addTube([-0.48, -0.02, 0.05], [-0.46, -0.22, 0.1], [-0.42, -0.38, 0.08], [-0.36, -0.48, 0.04], 0.038, 0.022, 0.0, 0.68, 0.3);

  // Left lung bronchial tree (+X) + deep microscopic branch into Zone C
  addTube([0.0, 0.56, 0.02], [0.2, 0.42, 0.03], [0.34, 0.28, 0.04], [0.5, 0.14, 0.05], 0.084, 0.052, 0.0, 0.24, 0.34);
  addTube([0.34, 0.28, 0.04], [0.46, 0.42, 0.0], [0.58, 0.5, -0.04], [0.68, 0.54, -0.02], 0.048, 0.026, 0.0, 0.54, 0.36);
  addTube([0.48, 0.15, 0.05], [0.56, -0.02, 0.12], [0.62, -0.2, 0.14], [0.68, -0.38, 0.08], 0.05, 0.026, 0.0, 0.58, 0.4);
  addTube([0.46, 0.14, 0.05], [0.4, -0.08, 0.16], [0.36, -0.26, 0.2], [0.34, -0.44, 0.16], 0.04, 0.022, 0.0, 0.66, 0.32);

  // Zone C: Microscopic Alveolar-Inspired Clusters nested on deep termini
  const alveolarClusters = [
    [[0.46, -0.14, 0.2], 0.105, 0.85],
    [[0.36, -0.22, 0.22], 0.082, 0.9],
    [[0.55, -0.2, 0.16], 0.088, 0.88],
    [[0.68, -0.38, 0.08], 0.098, 0.92],
    [[0.34, -0.44, 0.16], 0.092, 0.94],
    [[0.68, 0.54, -0.02], 0.082, 0.84],
    [[-0.66, 0.56, -0.02], 0.085, 0.84],
    [[-0.72, -0.34, 0.02], 0.095, 0.9],
    [[-0.36, -0.48, 0.04], 0.085, 0.92],
  ];
  for (const [c, rad, ft] of alveolarClusters) {
    addAlveolarSphere(c, rad, 1.0, ft);
  }

  // Zone E: External Conceptual Sensor Plate (strictly OUTSIDE biological lung boundaries: x = 2.0 .. 2.52)
  const basePlate = vertices.length / 8;
  const rows = 8;
  const cols = 8;
  const px = 2.24;
  const py = 0.14;
  const pz = 0.22;
  const w = 0.52;
  const h = 0.7;
  for (let iy = 0; iy <= rows; iy += 1) {
    const v = iy / rows - 0.5;
    for (let ix = 0; ix <= cols; ix += 1) {
      const u = ix / cols - 0.5;
      const curve = -0.07 * (u * u + v * v);
      const pos = [px + u * w, py + v * h, pz + curve];
      const norm = vecNormalize([-0.24 * u, -0.16 * v, 1.0]);
      pushVertex(pos, norm, 2.0, (ix / cols + iy / rows) * 0.5);
    }
  }
  const pStride = cols + 1;
  for (let iy = 0; iy < rows; iy += 1) {
    for (let ix = 0; ix < cols; ix += 1) {
      const a = basePlate + iy * pStride + ix;
      const b = basePlate + (iy + 1) * pStride + ix;
      const c = basePlate + (iy + 1) * pStride + ix + 1;
      const d = basePlate + iy * pStride + ix + 1;
      indices.push(a, d, c, a, c, b);
    }
  }

  return {
    vertices: new Float32Array(vertices),
    indices: new Uint16Array(indices),
    indexCount: indices.length,
  };
}

function buildParticles(count) {
  const data = new Float32Array(count * 6);
  let seed = 9182731;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    const ratio = i / count;
    let species = 1.0;
    let x = 0;
    let y = 0;
    let z = 0;
    let size = 6.5;

    if (ratio < 0.36) {
      // Species 0: Wide molecular breath field
      species = 0.0;
      x = (rand() - 0.5) * 3.1;
      y = (rand() - 0.5) * 2.1;
      z = (rand() - 0.5) * 1.4;
      size = 6.5 + rand() * 8.5;
    } else if (ratio < 0.58) {
      // Species 2: Zone D Environmental variables droplets (temp/humidity/env)
      species = 2.0;
      x = -1.15 + rand() * 2.3;
      y = -0.82 + rand() * 1.05;
      z = -0.25 + rand() * 0.98;
      size = 7.2 + rand() * 9.0;
    } else if (ratio < 0.72) {
      // Species 3: Ex-vivo breath-to-external-sensor flow stream
      species = 3.0;
      x = 1.0 + rand() * 1.2;
      y = (rand() - 0.5) * 0.4;
      z = (rand() - 0.5) * 0.4;
      size = 6.5 + rand() * 7.0;
    } else {
      // Species 1: Atmospheric depth motes
      species = 1.0;
      x = (rand() - 0.5) * 6.0;
      y = (rand() - 0.5) * 3.4;
      z = -1.8 + rand() * 2.8;
      size = 4.2 + rand() * 6.0;
    }

    const base = i * 6;
    data[base] = x;
    data[base + 1] = y;
    data[base + 2] = z;
    data[base + 3] = size;
    data[base + 4] = rand();
    data[base + 5] = species;
  }
  return data;
}

function buildSensorLines() {
  const verts = [];
  const push = (x, y, z, t, ch) => verts.push(x, y, z, t, ch);

  const px = 2.24;
  const py = 0.14;
  const pz = 0.225;
  const halfW = 0.26;
  const halfH = 0.35;

  for (let i = -2; i <= 2; i += 1) {
    const yy = py + (i / 2) * halfH;
    push(px - halfW, yy, pz - 0.015, 0, 0);
    push(px + halfW, yy, pz - 0.015, 1, 0);
    const xx = px + (i / 2) * halfW;
    push(xx, py - halfH, pz - 0.015, 0, 0);
    push(xx, py + halfH, pz - 0.015, 1, 0);
  }

  const segs = 38;
  for (let c = 1; c <= 2; c += 1) {
    const yOff = c === 1 ? 0.22 : 0.02;
    for (let i = 0; i < segs; i += 1) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      push(2.54 + t0 * 0.72, yOff, 0.23, t0, c);
      push(2.54 + t1 * 0.72, yOff, 0.23, t1, c);
    }
  }
  return { vertices: new Float32Array(verts), vertexCount: verts.length / 5 };
}

function makePerspectiveMatrix(fovRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function makeLookAtMatrix(eye, target, up) {
  const z = vecNormalize(vecSub(eye, target));
  const x = vecNormalize(vecCross(up, z));
  const y = vecCross(z, x);
  return new Float32Array([
    x[0], y[0], z[0], 0,
    x[1], y[1], z[1], 0,
    x[2], y[2], z[2], 0,
    -vecDot(x, eye), -vecDot(y, eye), -vecDot(z, eye), 1,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col += 1) {
    for (let row = 0; row < 4; row += 1) {
      out[col * 4 + row] =
        a[0 * 4 + row] * b[col * 4 + 0] +
        a[1 * 4 + row] * b[col * 4 + 1] +
        a[2 * 4 + row] * b[col * 4 + 2] +
        a[3 * 4 + row] * b[col * 4 + 3];
    }
  }
  return out;
}

const VAR_INDEX = { suhu: 0, kelembapan: 1, lingkungan: 2, variasi: 3 };

/**
 * Creates the WebGL2 3D scene for THE SCIENCE WITHIN.
 */
export function createBiomedicalScene(canvas, { quality, theme = 'light', onContextLost = null } = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL2 unavailable');

  const meshProg = createProgram(gl, MESH_VERTEX_SHADER, MESH_FRAGMENT_SHADER);
  const partProg = createProgram(gl, PARTICLE_VERTEX_SHADER, PARTICLE_FRAGMENT_SHADER);
  const lineProg = createProgram(gl, LINE_VERTEX_SHADER, LINE_FRAGMENT_SHADER);

  const meshGeo = buildBiomedicalGeometry(quality);
  const meshVao = gl.createVertexArray();
  const meshVbo = gl.createBuffer();
  const meshEbo = gl.createBuffer();
  gl.bindVertexArray(meshVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, meshVbo);
  gl.bufferData(gl.ARRAY_BUFFER, meshGeo.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, meshEbo);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, meshGeo.indices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 32, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 32, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 32, 24);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 32, 28);

  const partData = buildParticles(quality.particleCount);
  const partVao = gl.createVertexArray();
  const partVbo = gl.createBuffer();
  gl.bindVertexArray(partVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, partVbo);
  gl.bufferData(gl.ARRAY_BUFFER, partData, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 24, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 24, 16);
  gl.enableVertexAttribArray(3);
  gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 24, 20);

  const lineGeo = buildSensorLines();
  const lineVao = gl.createVertexArray();
  const lineVbo = gl.createBuffer();
  gl.bindVertexArray(lineVao);
  gl.bindBuffer(gl.ARRAY_BUFFER, lineVbo);
  gl.bufferData(gl.ARRAY_BUFFER, lineGeo.vertices, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1, 1, gl.FLOAT, false, 20, 12);
  gl.enableVertexAttribArray(2);
  gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16);

  gl.bindVertexArray(null);

  const meshUni = {
    uViewProj: gl.getUniformLocation(meshProg, 'uViewProj'),
    uTime: gl.getUniformLocation(meshProg, 'uTime'),
    uCameraPos: gl.getUniformLocation(meshProg, 'uCameraPos'),
    uTheme: gl.getUniformLocation(meshProg, 'uTheme'),
    uLungReveal: gl.getUniformLocation(meshProg, 'uLungReveal'),
    uMicroWeight: gl.getUniformLocation(meshProg, 'uMicroWeight'),
    uVarWeight: gl.getUniformLocation(meshProg, 'uVarWeight'),
    uSensorWeight: gl.getUniformLocation(meshProg, 'uSensorWeight'),
  };
  const partUni = {
    uViewProj: gl.getUniformLocation(partProg, 'uViewProj'),
    uTime: gl.getUniformLocation(partProg, 'uTime'),
    uDpr: gl.getUniformLocation(partProg, 'uDpr'),
    uPointer: gl.getUniformLocation(partProg, 'uPointer'),
    uPointerStrength: gl.getUniformLocation(partProg, 'uPointerStrength'),
    uMolecularSpread: gl.getUniformLocation(partProg, 'uMolecularSpread'),
    uMicroWeight: gl.getUniformLocation(partProg, 'uMicroWeight'),
    uVarWeight: gl.getUniformLocation(partProg, 'uVarWeight'),
    uSensorWeight: gl.getUniformLocation(partProg, 'uSensorWeight'),
    uVarSelect: gl.getUniformLocation(partProg, 'uVarSelect'),
    uTheme: gl.getUniformLocation(partProg, 'uTheme'),
  };
  const lineUni = {
    uViewProj: gl.getUniformLocation(lineProg, 'uViewProj'),
    uTime: gl.getUniformLocation(lineProg, 'uTime'),
    uTheme: gl.getUniformLocation(lineProg, 'uTheme'),
    uSensorWeight: gl.getUniformLocation(lineProg, 'uSensorWeight'),
  };

  let cssWidth = Math.max(1, canvas.clientWidth || 720);
  let cssHeight = Math.max(1, canvas.clientHeight || 560);
  let dpr = Math.min(window.devicePixelRatio || 1, quality.maxDpr);
  let themeMix = theme === 'dark' ? 1.0 : 0.0;
  let themeGoal = themeMix;
  let lastViewProj = new Float32Array(16);
  let disposed = false;

  const handleContextLost = (e) => {
    e.preventDefault();
    if (typeof onContextLost === 'function') onContextLost();
  };
  canvas.addEventListener('webglcontextlost', handleContextLost, false);

  function resize(width, height, devicePixelRatio = window.devicePixelRatio || 1) {
    cssWidth = Math.max(1, width);
    cssHeight = Math.max(1, height);
    dpr = Math.min(devicePixelRatio, quality.maxDpr);
    const backingW = Math.round(cssWidth * dpr);
    const backingH = Math.round(cssHeight * dpr);
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function setTheme(nextTheme) {
    themeGoal = nextTheme === 'dark' ? 1.0 : 0.0;
  }

  function updateCameraMatrices(cam) {
    const cosP = Math.cos(cam.pitch);
    const eye = [
      cam.target[0] + cam.dist * Math.sin(cam.yaw) * cosP,
      cam.target[1] + cam.dist * Math.sin(cam.pitch),
      cam.target[2] + cam.dist * Math.cos(cam.yaw) * cosP,
    ];
    const aspect = Math.max(0.45, cssWidth / Math.max(1, cssHeight));
    const proj = makePerspectiveMatrix((44 * Math.PI) / 180, aspect, 0.1, 32.0);
    const view = makeLookAtMatrix(eye, cam.target, [0, 1, 0]);
    lastViewProj = mulMat4(proj, view);
    return eye;
  }

  function render(snap, dt = 0.016) {
    if (disposed || gl.isContextLost()) return;
    themeMix += (themeGoal - themeMix) * Math.min(1, dt * 8 + (snap.reducedMotion ? 1 : 0));
    const eye = updateCameraMatrices(snap.camera);
    const w = snap.sceneWeights;

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(false);

    // 1. Molecular & Variable Particle Field
    gl.useProgram(partProg);
    gl.bindVertexArray(partVao);
    gl.uniformMatrix4fv(partUni.uViewProj, false, lastViewProj);
    gl.uniform1f(partUni.uTime, snap.animTime);
    gl.uniform1f(partUni.uDpr, dpr);
    gl.uniform2f(partUni.uPointer, snap.pointer.x, -snap.pointer.y);
    gl.uniform1f(partUni.uPointerStrength, snap.pointer.strength);
    gl.uniform1f(partUni.uMolecularSpread, w.molecularSpread);
    gl.uniform1f(partUni.uMicroWeight, w.micro);
    gl.uniform1f(partUni.uVarWeight, w.variables);
    gl.uniform1f(partUni.uSensorWeight, w.sensor);
    gl.uniform1f(partUni.uVarSelect, VAR_INDEX[snap.activeVariable] ?? 0);
    gl.uniform1f(partUni.uTheme, themeMix);
    gl.drawArrays(gl.POINTS, 0, quality.particleCount);

    // 2. Bilateral Lungs + Trachea/Bronchi + Alveolar Clusters + External Sensor Plate
    gl.useProgram(meshProg);
    gl.bindVertexArray(meshVao);
    gl.uniformMatrix4fv(meshUni.uViewProj, false, lastViewProj);
    gl.uniform1f(meshUni.uTime, snap.animTime);
    gl.uniform3f(meshUni.uCameraPos, eye[0], eye[1], eye[2]);
    gl.uniform1f(meshUni.uTheme, themeMix);
    gl.uniform1f(meshUni.uLungReveal, w.lungReveal);
    gl.uniform1f(meshUni.uMicroWeight, w.micro);
    gl.uniform1f(meshUni.uVarWeight, w.variables);
    gl.uniform1f(meshUni.uSensorWeight, w.sensor);
    gl.drawElements(gl.TRIANGLES, meshGeo.indexCount, gl.UNSIGNED_SHORT, 0);

    // 3. External Sensor Grid & Digital Signal Waveforms
    gl.useProgram(lineProg);
    gl.bindVertexArray(lineVao);
    gl.uniformMatrix4fv(lineUni.uViewProj, false, lastViewProj);
    gl.uniform1f(lineUni.uTime, snap.animTime);
    gl.uniform1f(lineUni.uTheme, themeMix);
    gl.uniform1f(lineUni.uSensorWeight, w.sensor);
    gl.drawArrays(gl.LINES, 0, lineGeo.vertexCount);

    gl.bindVertexArray(null);
  }

  function projectPoint(worldPos) {
    const m = lastViewProj;
    const x = worldPos[0];
    const y = worldPos[1];
    const z = worldPos[2];
    const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
    const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
    const cz = m[2] * x + m[6] * y + m[10] * z + m[14];
    const cw = m[3] * x + m[7] * y + m[11] * z + m[15];
    if (cw <= 0.05) return { xPx: 0, yPx: 0, visible: false };
    const ndcX = cx / cw;
    const ndcY = cy / cw;
    const ndcZ = cz / cw;
    const visible = ndcZ >= -1 && ndcZ <= 1 && Math.abs(ndcX) <= 1.15 && Math.abs(ndcY) <= 1.15;
    return {
      xPx: (ndcX * 0.5 + 0.5) * cssWidth,
      yPx: (0.5 - ndcY * 0.5) * cssHeight,
      visible,
    };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    canvas.removeEventListener('webglcontextlost', handleContextLost);
    gl.deleteBuffer(meshVbo);
    gl.deleteBuffer(meshEbo);
    gl.deleteVertexArray(meshVao);
    gl.deleteBuffer(partVbo);
    gl.deleteVertexArray(partVao);
    gl.deleteBuffer(lineVbo);
    gl.deleteVertexArray(lineVao);
    gl.deleteProgram(meshProg);
    gl.deleteProgram(partProg);
    gl.deleteProgram(lineProg);
  }

  resize(cssWidth, cssHeight);

  return {
    resize,
    setTheme,
    render,
    projectPoint,
    dispose,
  };
}
