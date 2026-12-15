// Restricted glTF 2.0 profile for the two local, pre-transformed Blender exports.
const requests = new Map();
export function load(name) {
  if (!requests.has(name)) {
    const request = fetch('./biomedical/' + name, { signal: AbortSignal.timeout(14000) })
      .then((response) => {
        if (!response.ok) throw Error('Asset unavailable');
        return name.endsWith('.json') ? response.json() : response.arrayBuffer().then(decode);
      })
      .catch((error) => {
        requests.delete(name);
        throw error;
      });
    requests.set(name, request);
  }
  return requests.get(name);
}

export function decode(bytes) {
  const data = new DataView(bytes);
  if (
    data.getUint32(0, true) !== 0x46546c67 ||
    data.getUint32(4, true) !== 2 ||
    data.getUint32(8, true) !== bytes.byteLength
  )
    throw Error('Invalid GLB');
  const length = data.getUint32(12, true);
  const doc = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 20, length)));
  const start = 28 + length;
  function attribute(i) {
    const a = doc.accessors[i],
      view = doc.bufferViews[a.bufferView];
    const Type = { 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }[a.componentType];
    if (view.byteStride || !Type) throw Error('Unsupported attribute');
    return new Type(
      bytes,
      start + (view.byteOffset || 0) + (a.byteOffset || 0),
      a.count * (a.type === 'VEC3' ? 3 : 1),
    );
  }
  const meshes = [],
    anchors = {};
  for (const node of doc.nodes) {
    if (node.name.startsWith('Anchor_')) anchors[node.name.slice(7)] = node.translation;
    if (node.mesh == null) continue;
    const p = doc.meshes[node.mesh].primitives[0];
    const position = attribute(p.attributes.POSITION),
      normal = attribute(p.attributes.NORMAL);
    const index = attribute(p.indices);
    if (normal.length !== position.length || !index.length) throw Error('Missing geometry');
    meshes.push({ name: node.name, position, normal, index });
  }
  if (!meshes.length) throw Error('Empty anatomy');
  return { meshes, anchors };
}

// Camera coordinates match the orthographic projection used by the vertex shader.
// The same matrix projects DOM callouts and the two continuous airflow paths.
export function projection({ yaw, pitch, height, center, aspect }) {
  const c = Math.cos(yaw),
    s = Math.sin(yaw),
    u = Math.cos(pitch),
    v = Math.sin(pitch);
  const rot = new Float32Array([c, v * s, -u * s, 0, u, v, s, -v * c, u * c]);
  const k = 2 / height,
    xScale = k / aspect;
  return {
    rot,
    k,
    xScale,
    center,
    project([x, y, z]) {
      return [50 + 50 * xScale * (c * x + s * z), 50 - 50 * k * (v * s * x + u * y - v * c * z - center)];
    },
  };
}

const vertex = `#version 300 es
layout(location=0) in vec3 aPosition;
layout(location=1) in vec3 aNormal;
uniform mat3 rot;
uniform vec3 zoom;
uniform float breath;
out vec3 n;
out vec3 p;
void main(){
  p=aPosition*(vec3(1.)+breath*vec3(.025,.034,.030));
  p.y-=breath*.039;
  vec3 world=rot*p;
  n=normalize(rot*aNormal);
  gl_Position=vec4(world.x*zoom.x,(world.y-zoom.z)*zoom.y,-world.z*.14,1.);
}`;
const fragment = `#version 300 es
precision highp float;
in vec3 n;
in vec3 p;
uniform float night, reveal, focus, pathology;
uniform vec3 marker;
uniform vec3 tint;
uniform int layer;
out vec4 outColor;
void main(){
  vec3 N=normalize(n);
  float diffuse=clamp(dot(N,normalize(vec3(-.63,.68,.61)))*.56+.52,0.,1.);
  float edge=pow(1.-max(.0,N.z),2.4);
  float spec=pow(max(dot(normalize(vec3(-.43,.6,1.)),N),0.),24.);
  float rim=pow(max(dot(normalize(vec3(.85,.25,.24)),N),0.),3.);
  vec3 sky=vec3(.51,.87,1.);
  vec3 color;
  float alpha=1.;
  if(layer==1){
    vec3 shadow=mix(vec3(.12,.31,.54),vec3(.038,.13,.26),night);
    vec3 top=mix(vec3(.81,.935,1.),vec3(.46,.73,.93),night);
    color=mix(shadow,top,diffuse)+sky*(.36*rim+.17*spec);
    color=mix(color,mix(vec3(.16,.48,.72),sky,night),edge*.72);
    float chest=1.-smoothstep(1.29,2.18,p.y);
    float inner=exp(-.63*p.x*p.x-.26*p.y*p.y);
    alpha=1.-reveal*(.10+.32*chest+.69*inner);
    alpha=clamp(alpha+edge*.13,.07,1.);
    alpha*=smoothstep(-2.21,-1.23,p.y);
  } else if(layer==2){
    float grain=.018*sin(p.y*82.+sin(p.x*38.)*3.)*cos(p.z*76.+p.x*32.);
    color=mix(tint*vec3(.52,.34,.49),tint*1.0,diffuse)+vec3(.14,.19,.18)*spec+grain;
    color+=vec3(.22,.22,.24)*rim+edge*vec3(.20,.12,.10);
    if(pathology>0.){
      float r=distance(p,marker);
      float spot=1.-smoothstep(.14,.30,r+.012*sin(p.x*79.)*sin(p.y*68.));
      color=mix(color,vec3(1.,.64,.21)*(.7+.36*diffuse),spot);
    }
  } else {
    color=tint*(.47+.58*diffuse)+sky*(.14*spec+.13*rim+.13*edge);
    if(layer==3) alpha=mix(.95,.33,pathology);
  }
  color=mix(color,vec3(.64,.97,1.),focus*.38);
  outColor=vec4(color,alpha);
}`;

export function createRenderer(canvas) {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    stencil: true,
    antialias: false,
    powerPreference: 'low-power',
  });
  if (!gl) throw Error('WebGL2 unavailable');
  const program = gl.createProgram();
  for (const [type, code] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const loc = Object.fromEntries(
    'rot zoom breath night reveal focus pathology marker tint layer'
      .split(' ')
      .map((k) => [k, gl.getUniformLocation(program, k)]),
  );
  const buffers = [],
    objects = [];
  function upload(asset) {
    function buffer(target, data) {
      const b = gl.createBuffer();
      buffers.push(b);
      gl.bindBuffer(target, b);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    }
    for (const { name, position, normal, index } of asset.meshes) {
      const vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      [position, normal].forEach((value, i) => {
        buffer(gl.ARRAY_BUFFER, value);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 0, 0);
      });
      buffer(gl.ELEMENT_ARRAY_BUFFER, index);
      const layer =
        name === 'Outer_Body'
          ? 1
          : name.startsWith('Lung_')
            ? 2
            : /^(Bronchial|Bronchus|Trache|Oral)/.test(name)
              ? 3
              : 4;
      objects.push({
        name,
        vao,
        layer,
        count: index.length,
        type: index instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT,
      });
    }
  }
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.CULL_FACE);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const palette = {
    Lung_Left_Upper: [0.98, 0.51, 0.48],
    Lung_Left_Lower: [0.95, 0.51, 0.51],
    Lung_Right_Upper: [0.98, 0.51, 0.48],
    Lung_Right_Middle: [1, 0.55, 0.52],
    Lung_Right_Lower: [0.95, 0.51, 0.51],
    Tracheal_Rings: [0.37, 0.77, 0.94],
    Alveolar_Structure: [1, 0.62, 0.57],
    Alveolar_Ducts: [0.9, 0.39, 0.4],
    Granuloma_Core: [1, 0.62, 0.16],
    Immune_Cells: [1, 0.82, 0.42],
    Capillary_Network: [0.77, 0.21, 0.23],
    Mycobacterium_tuberculosis: [1, 0.64, 0.26],
  };
  function draw(camera, state, breath) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.stencilMask(255);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.uniform1f(loc.pathology, Number(state.mode === 'tb'));
    gl.uniform3f(
      loc.marker,
      -0.57 * (1 + breath * 0.025),
      0.39 * (1 + breath * 0.034) - breath * 0.039,
      0.77 * (1 + breath * 0.03),
    );
    gl.uniformMatrix3fv(loc.rot, false, camera.rot);
    gl.uniform3f(loc.zoom, camera.xScale, camera.k, camera.center);
    gl.uniform1f(loc.night, Number(state.dark));
    gl.uniform1f(loc.reveal, state.reveal / 100);
    const detail = state.detail;
    for (const layer of detail ? [4] : [2, 3, 1]) {
      if (layer === 1 && state.reveal >= 100) continue;
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(loc.layer, layer);
      if (layer === 2) {
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.ALWAYS, 1, 255);
        gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      } else {
        gl.disable(gl.STENCIL_TEST);
        gl.stencilMask(0);
      }
      gl.uniform1f(loc.breath, layer === 2 ? breath : 0);
      for (const obj of objects) {
        const name = obj.name;
        if (obj.layer !== layer || (name === 'Oral_Airway' && state.mode !== 'flow')) continue;
        if (detail === 'Tissue' && (name === 'Granuloma_Core' || name === 'Immune_Cells')) continue;
        if (detail && (name === 'Mycobacterium_tuberculosis') !== (detail === 'bacillus')) continue;
        if (layer === 3) {
          if (name.startsWith('Bronchial_Tree')) {
            gl.enable(gl.STENCIL_TEST);
            gl.stencilFunc(gl.EQUAL, 1, 255);
          } else gl.disable(gl.STENCIL_TEST);
        }
        const active = state.selected;
        gl.uniform1f(
          loc.focus,
          Number(
            (active === 'Trachea' && name.startsWith('Trache')) ||
              (active === 'Bronchi' && name.startsWith('Bronch')) ||
              (active === 'Lung_Right' && name.startsWith('Lung_')) ||
              (active === 'Breath' && name === 'Oral_Airway'),
          ),
        );
        gl.uniform3fv(loc.tint, palette[name] || [0.77, 0.94, 1]);
        gl.bindVertexArray(obj.vao);
        // Only the nearest shell surface tints the internal structures.
        if (layer === 1) {
          gl.colorMask(false, false, false, false);
          gl.drawElements(gl.TRIANGLES, obj.count, obj.type, 0);
          gl.colorMask(true, true, true, true);
          gl.depthFunc(gl.EQUAL);
        }
        gl.drawElements(gl.TRIANGLES, obj.count, obj.type, 0);
        gl.depthFunc(gl.LESS);
      }
    }
  }
  return {
    upload,
    draw,
    dispose() {
      for (const { vao } of objects) gl.deleteVertexArray(vao);
      for (const b of buffers) gl.deleteBuffer(b);
      gl.deleteProgram(program);
    },
  };
}
