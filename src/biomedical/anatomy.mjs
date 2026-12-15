// Three.js stage for the Blender-produced Biomedical Experience assets.
// Blender owns modelling, materials, morph targets and animation clips (see
// Asset Blender/Biomedical Experience/working/v2). This module only loads the
// GLBs, renders them, drives the clips, shows hotspots and airflow particles.
const THREE_URL = new URL('../../vendor/three/three-bio.min.mjs', import.meta.url);
const requests = new Map();

export function load(name) {
  if (!requests.has(name)) {
    const request = fetch('./biomedical/' + name, { signal: AbortSignal.timeout(20000) })
      .then((response) => {
        if (!response.ok) throw Error('Asset unavailable');
        return name.endsWith('.json') ? response.json() : response.arrayBuffer();
      })
      .catch((error) => {
        requests.delete(name);
        throw error;
      });
    requests.set(name, request);
  }
  return requests.get(name);
}

// Dependency-free GLB inspection (tests, integrity checks): JSON chunk, anchors,
// mesh node names and animation clip names. Rendering uses GLTFLoader.
export function decode(bytes) {
  const data = new DataView(bytes);
  if (
    bytes.byteLength < 28 ||
    data.getUint32(0, true) !== 0x46546c67 ||
    data.getUint32(4, true) !== 2 ||
    data.getUint32(8, true) !== bytes.byteLength
  )
    throw Error('Invalid GLB');
  const length = data.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  const anchors = {};
  const meshes = [];
  for (const node of json.nodes) {
    if (node.name.startsWith('Anchor_')) anchors[node.name.slice(7)] = node.translation || [0, 0, 0];
    if (node.mesh != null) meshes.push(node.name);
  }
  if (!meshes.length) throw Error('Empty anatomy');
  return { json, anchors, meshes, animations: (json.animations || []).map((a) => a.name) };
}

// Orthographic view used both by the WebGL camera and by the DOM hotspots.
export function projection({ yaw, pitch, height, center, aspect }) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    u = Math.cos(pitch),
    v = Math.sin(pitch);
  const k = 2 / height,
    xScale = k / aspect;
  return {
    yaw,
    pitch,
    height,
    center,
    aspect,
    right: [c, 0, s],
    up: [v * s, u, -v * c],
    back: [-s * u, v, c * u],
    project([x, y, z]) {
      return [50 + 50 * xScale * (c * x + s * z), 50 - 50 * k * (v * s * x + u * y - v * c * z - center)];
    },
  };
}

const SKELETON = /^(Ribs_|Sternum|Clavicle_|Thoracic_Spine)/;
const LESION = /^(TB_|Hilar_)/;
const CUTAWAY = /Cutaway/;
const FOCUS = {
  Trachea: /^(Trachea|Larynx)/,
  Bronchi: /^Bronch/,
  Lung_Right: /^Lung_(Left|Right)_(Upper|Middle|Lower)$/,
  Breath: /^Upper_Airway/,
  Diaphragm: /^Diaphragm/,
  Pathology: LESION,
};
const DETAIL_FILE = { Tissue: 'alveoli.glb', Pathology: 'granuloma.glb', bacillus: 'mycobacterium.glb' };
export const detailFile = (key) => DETAIL_FILE[key];

function visibleIn(key, mode) {
  if (SKELETON.test(key)) return mode === 'human';
  if (key === 'Upper_Airway') return mode === 'flow';
  if (CUTAWAY.test(key) || LESION.test(key)) return mode === 'tb';
  if (mode === 'tb' && (/^Lung_Right_(Upper|Middle|Lower)$/.test(key) || key === 'Bronchial_Tree_Right')) return false;
  return true;
}

export async function createRenderer(canvas) {
  const T = await import(THREE_URL.href);
  const gl = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  gl.setPixelRatio(1);
  gl.setClearColor(0x000000, 0);
  gl.outputColorSpace = T.SRGBColorSpace;
  gl.toneMapping = T.ACESFilmicToneMapping;
  gl.toneMappingExposure = 1.08;
  const scene = new T.Scene();
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 80);
  scene.add(camera);
  const hemi = new T.HemisphereLight(0xe8f6ff, 0x6a5060, 1.25);
  scene.add(hemi);
  const key = new T.DirectionalLight(0xffffff, 2.1);
  const rim = new T.DirectionalLight(0x9fdcff, 1.1);
  key.position.set(-4, 5, 6);
  rim.position.set(5, 2, -4);
  for (const light of [key, rim]) {
    camera.add(light);
    camera.add(light.target);
    light.target.position.set(0, 0, -20);
  }
  const loader = new T.GLTFLoader();
  const parse = (bytes) => new Promise((done, fail) => loader.parse(bytes.slice(0), '', done, fail));
  const main = new T.Group();
  scene.add(main);
  const parts = new Map(); // Blender object name -> meshes
  const details = {};
  let mixer, actions = {}, skin, particles, flow = 0, lobeT = 0, tbT = 0, shownDetail = '', lastTheme = null;

  // Blender object name for a mesh: a multi-material object becomes a Group (the glTF node)
  // whose child meshes are primitives without their own node association.
  function register(gltf, table) {
    const assoc = gltf.parser.associations;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const name = assoc.get(o)?.nodes === undefined && o.parent ? o.parent.name : o.name;
      o.material = o.material.clone();
      o.material.userData.opacity = o.material.opacity;
      o.material.userData.transparent = o.material.transparent;
      o.material.userData.emissive = o.material.emissive?.clone();
      if (!table.has(name)) table.set(name, []);
      table.get(name).push(o);
    });
  }

  function glass(material) {
    material.transparent = true;
    material.depthWrite = false;
    material.side = T.FrontSide;
    material.userData.uniform = { value: 0.5 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uShell = material.userData.uniform;
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uShell;\nvoid main() {')
        .replace(
          '#include <opaque_fragment>',
          'float edge = pow(1.0 - abs(normalize(normal).z), 2.4);\n' +
            'diffuseColor.a = clamp(uShell + edge * (0.16 + 0.6 * uShell), 0.05, 1.0);\n' +
            '#include <opaque_fragment>',
        );
    };
    material.customProgramCacheKey = () => 'aethera-glass';
  }

  function clipActions(root, clips, target) {
    const m = new T.AnimationMixer(root);
    for (const clip of clips) {
      const action = m.clipAction(clip);
      action.play();
      action.paused = true;
      target[clip.name] = action;
    }
    return m;
  }

  function buildParticles(routes) {
    const tables = routes.map((r) => new T.CatmullRomCurve3(r.points.map((p) => new T.Vector3(...p))).getSpacedPoints(180));
    const perPath = 24;
    const count = tables.length * perPath;
    const position = new Float32Array(count * 3);
    const alpha = new Float32Array(count);
    const offset = Float32Array.from({ length: count }, (_, i) => ((i % perPath) + 0.37 * Math.floor(i / perPath)) / perPath);
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.BufferAttribute(position, 3));
    geometry.setAttribute('alpha', new T.BufferAttribute(alpha, 1));
    const material = new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      uniforms: { uColor: { value: new T.Color(0x38c8ff) }, uSize: { value: 6 } },
      vertexShader:
        'attribute float alpha; varying float vA; uniform float uSize;\n' +
        'void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_PointSize = uSize; }',
      fragmentShader:
        'uniform vec3 uColor; varying float vA;\n' +
        'void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(uColor, vA * smoothstep(.5, .15, d)); }',
    });
    const points = new T.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 30;
    return { points, tables, perPath, position, alpha, offset, geometry, material };
  }

  function updateParticles(dt, phase) {
    const p = particles;
    // Tidal flow: air advances on inspiration and returns on expiration.
    flow += Math.sin(phase * Math.PI * 2) * 0.31 * (dt / 1000);
    for (let i = 0; i < p.alpha.length; i++) {
      const table = p.tables[Math.floor(i / p.perPath)];
      const u = (((p.offset[i] + flow) % 1) + 1) % 1;
      const q = table[Math.min(table.length - 1, Math.floor(u * (table.length - 1)))];
      p.position.set([q.x, q.y, q.z], i * 3);
      p.alpha[i] = Math.sin(Math.PI * u) * 0.95;
    }
    p.geometry.attributes.position.needsUpdate = true;
    p.geometry.attributes.alpha.needsUpdate = true;
  }

  function theme(dark) {
    if (dark === lastTheme) return;
    lastTheme = dark;
    hemi.color.set(dark ? 0xa9d8ff : 0xe8f6ff);
    hemi.groundColor.set(dark ? 0x1d2440 : 0x6a5060);
    hemi.intensity = dark ? 1.0 : 1.25;
    rim.intensity = dark ? 1.8 : 1.1;
    for (const mesh of parts.get('Outer_Body') || []) mesh.material.color.set(dark ? 0x3d83c4 : 0x7fb4e6);
    if (particles) {
      particles.material.uniforms.uColor.value.set(dark ? 0x6fe3ff : 0x0a8fd6);
      particles.material.blending = dark ? T.AdditiveBlending : T.NormalBlending;
    }
  }

  async function add(bytes, routes) {
    const gltf = await parse(bytes);
    main.add(gltf.scene);
    register(gltf, parts);
    skin = parts.get('Outer_Body') || [];
    for (const mesh of skin) {
      glass(mesh.material);
      mesh.renderOrder = 20;
    }
    mixer = clipActions(gltf.scene, gltf.animations, actions);
    const anchors = {};
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (o.name.startsWith('Anchor_')) anchors[o.name.slice(7)] = o.getWorldPosition(new T.Vector3()).toArray();
    });
    particles = buildParticles(routes);
    scene.add(particles.points);
    return { anchors, clips: Object.keys(actions) };
  }

  async function addDetail(name, bytes) {
    if (details[name]) return details[name];
    const gltf = await parse(bytes);
    const group = new T.Group();
    group.add(gltf.scene);
    const box = new T.Box3().setFromObject(gltf.scene);
    gltf.scene.position.sub(box.getCenter(new T.Vector3()));
    group.visible = false;
    scene.add(group);
    const table = new Map();
    register(gltf, table);
    const acts = {};
    const detail = { group, table, actions: acts, mixer: clipActions(gltf.scene, gltf.animations, acts), t: 0 };
    details[name] = detail;
    return detail;
  }

  function setTime(action, time) {
    if (!action) return;
    action.time = Math.max(0, Math.min(action.getClip().duration - 1e-4, time));
  }

  function style(mode, state) {
    const reveal = state.reveal / 100;
    for (const [name, meshes] of parts) {
      const show = visibleIn(name, mode) && !(name === 'Outer_Body' && reveal >= 1);
      const focus = FOCUS[state.selected]?.test(name) && !state.detail;
      for (const mesh of meshes) {
        mesh.visible = show;
        const m = mesh.material;
        if (name === 'Outer_Body') {
          m.userData.uniform.value = Math.max(0.03, 1 - reveal * 0.97) * 0.85;
          continue;
        }
        let opacity = m.userData.opacity;
        if (SKELETON.test(name)) opacity = 0.5;
        if (mode === 'flow' && name.startsWith('Lung_')) opacity = 0.26;
        if (mode === 'flow' && /^(Heart|Great_Vessels|Diaphragm)/.test(name)) opacity = 0.35;
        // Anatomy: lungs become glass-like so the real segmental bronchial tree stays readable.
        if (mode === 'anatomy' && !state.detail && /^Lung_(Left|Right)_(Upper|Middle|Lower)$/.test(name))
          opacity = /^(Trachea|Bronchi)$/.test(state.selected) ? 0.24 : 0.62;
        if (mode === 'anatomy' && /^(Heart|Great_Vessels)/.test(name)) opacity = 0.22;
        const transparent = opacity < 0.999 || m.userData.transparent;
        if (m.transparent !== transparent) {
          m.transparent = transparent;
          m.needsUpdate = true;
        }
        m.opacity = opacity;
        m.depthWrite = !transparent;
        if (m.emissive) {
          if (focus) m.emissive.setRGB(0.03, 0.13, 0.18);
          else m.emissive.copy(m.userData.emissive);
        }
      }
    }
  }

  // view: projection(); phase: breathing cycle 0..1; dt: ms since previous frame.
  function draw(view, state, phase, dt, instant) {
    if (gl.domElement.width !== canvas.width || gl.domElement.height !== canvas.height)
      gl.setSize(canvas.width, canvas.height, false);
    const { height, aspect, center, up, back } = view;
    camera.left = (-height * aspect) / 2;
    camera.right = (height * aspect) / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    const target = new T.Vector3(...up).multiplyScalar(center);
    camera.position.copy(target).addScaledVector(new T.Vector3(...back), 30);
    camera.up.set(...up);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    theme(state.dark);
    const mode = state.mode;
    const detailName = state.detail ? (state.detail === 'bacillus' ? 'bacillus' : state.detail) : '';
    if (detailName !== shownDetail) {
      for (const [name, d] of Object.entries(details)) d.group.visible = name === detailName;
      if (details[detailName]) details[detailName].t = 0;
      shownDetail = detailName;
    }
    main.visible = !detailName;
    particles.points.visible = !detailName && mode === 'flow' && state.reveal >= 12;
    let busy = false;
    const step = dt / 1000;
    if (!detailName) {
      style(mode, state);
      const breathing = actions.Breathing_Cycle;
      if (breathing) setTime(breathing, mode === 'tb' ? 0 : phase * breathing.getClip().duration);
      const tb = actions.TB_Progression;
      if (tb) {
        const end = tb.getClip().duration;
        tbT = mode === 'tb' ? (instant ? end : Math.min(end, tbT + step)) : 0;
        setTime(tb, tbT);
        busy ||= mode === 'tb' && tbT < end;
      }
      const lobes = actions.Lobes_Separate;
      if (lobes) {
        const goal = state.selected === 'Lung_Right' && mode === 'anatomy' ? lobes.getClip().duration : 0;
        lobeT = instant ? goal : lobeT + (goal - lobeT) * Math.min(1, step * 4);
        if (Math.abs(goal - lobeT) < 1e-3) lobeT = goal;
        setTime(lobes, lobeT);
        busy ||= lobeT !== goal;
      }
      mixer.update(0);
      if (particles.points.visible) updateParticles(instant ? 0 : dt, phase);
    } else {
      const d = details[detailName];
      if (d) {
        const once = { Pathology: 'Granuloma_Formation', bacillus: 'Envelope_Explode' }[detailName];
        if (once && d.actions[once]) {
          const end = d.actions[once].getClip().duration;
          d.t = instant ? end : Math.min(end, d.t + step);
          setTime(d.actions[once], d.t);
          busy ||= d.t < end;
        }
        const loop = d.actions.Alveoli_Breathing || d.actions.Bacillus_Drift;
        if (loop) setTime(loop, phase * loop.getClip().duration);
        d.mixer.update(0);
      }
    }
    gl.render(scene, camera);
    return busy;
  }

  return {
    add,
    addDetail,
    draw,
    dispose() {
      scene.traverse((o) => {
        o.geometry?.dispose();
        if (o.material) for (const m of [].concat(o.material)) {
          for (const v of Object.values(m)) if (v && v.isTexture) v.dispose();
          m.dispose();
        }
      });
      gl.dispose();
    },
  };
}
