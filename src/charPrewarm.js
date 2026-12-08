/**
 * 9 Dec: remove the hitch when a main character first appears. A hero skin is a 4096 JPEG (2.5-4 MB); with no pre-upload the
 * GPU upload and the shader compile both landed on the first frame the model was drawn. assetSlots calls prewarmCharacter()
 * on the loaded model BEFORE it is added to the scene (the code-built stand-in stays visible meanwhile): textures go up one
 * per frame (renderer.initTexture, so never more than one 4096 upload in a frame), then the material programs are compiled
 * (compileAsync, fallback compile). Same pattern as src/propGate.js. No texture size, format or model is changed.
 * The renderer comes from src/loaders.js (set by main.js via setLoaderRenderer), the camera from initCharacterLOD.
 */
import { getLoaderRenderer } from './loaders.js';

let camera = null;
export function setCharPrewarmCamera(c) { camera = c; }
const uploaded = new WeakSet();
const nextFrame = () => new Promise((r) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));

function textures(obj) {
  const out = [];
  obj.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material || [])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !uploaded.has(t) && !out.includes(t)) out.push(t); }
  });
  return out;
}

/** resolves when the model is safe to show; never rejects, never waits more than ~3 s for the compile */
export async function prewarmCharacter(obj, scene) {
  const renderer = getLoaderRenderer();
  if (!renderer || !obj) return;
  try {
    for (const t of textures(obj)) {
      uploaded.add(t);
      await nextFrame(); // one texture per frame
      try { renderer.initTexture(t); } catch (e) { /* first draw uploads it instead */ }
    }
    if (camera && scene) {
      await nextFrame();
      // compile only walks visible objects; the model is not in the scene yet, so pass it as the root
      let p = null;
      try { p = renderer.compileAsync ? renderer.compileAsync(obj, camera, scene) : (renderer.compile(obj, camera, scene), null); } catch (e) { /* compiled at first draw */ }
      if (p) await Promise.race([p, new Promise((r) => setTimeout(r, 3000))]);
    }
  } catch (e) { /* prewarm is best effort */ }
}
