const runtimeCache = new Map();

/** Format 3D vector coordinates as meter strings for model-viewer attributes/hotspots. */
export const toMeters = (coordinates) => coordinates.map((value) => `${value.toFixed(5)}m`).join(' ');

/** Check whether WebGL2 context creation succeeds and immediately release the probe context. */
export function hasWebGL2() {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

/** Lazily load and cache the vendored model-viewer custom element runtime. */
export function loadModelViewerRuntime(runtimePath) {
  const href = new URL(runtimePath, document.baseURI).href;
  let pending = runtimeCache.get(href);
  if (!pending) {
    pending = import(href)
      .then(() => customElements.whenDefined('model-viewer'))
      .catch((error) => {
        runtimeCache.delete(href);
        throw error;
      });
    runtimeCache.set(href, pending);
  }
  return pending;
}

/** Wait until a <model-viewer> element completes loading its GLB source or fails/times out. */
export function waitForModelLoad(element, url, timeoutMs = 15000) {
  return new Promise((resolve, reject) => {
    const listeners = new AbortController();
    const finish = (error) => {
      listeners.abort();
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve(true);
    };
    const timeout = window.setTimeout(() => finish(new Error('Model timeout')), timeoutMs);
    element.addEventListener('load', () => finish(null), { signal: listeners.signal });
    element.addEventListener('error', () => finish(new Error('Model unavailable')), { signal: listeners.signal });
    element.setAttribute('src', url);
  });
}

/** Snapshot material base colors, emissive factors, and alpha modes for reversible updates. */
export function snapshotMaterials(element) {
  const materials = element?.model?.materials ?? [];
  return materials.map((material) => ({
    material,
    name: material.name,
    component: material.name.split('__')[0],
    base: Array.from(material.pbrMetallicRoughness.baseColorFactor),
    emissive: Array.from(material.emissiveFactor),
    strength: material.emissiveStrength,
    alphaMode: material.getAlphaMode?.() ?? 'OPAQUE',
  }));
}
