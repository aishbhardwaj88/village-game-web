import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js';
import { sharedTexturePlugin } from './sharedTextures.js';
import { ver } from './assetUrl.js';

let sharedLoader = null;

/** KTX2 (Basis) GPU textures for props and vehicles. The transcoder (public/basis/) is only fetched when the first KTX2
 * texture is parsed, which happens after Play, so nothing here touches the title screen. Needs the renderer once, to
 * ask which GPU formats it takes (BC7 / ASTC / ETC2, else RGBA8 as a fallback, so every browser works). */
let ktx2 = null;
let loaderRenderer = null;
/** 9 Dec: the renderer, for src/charPrewarm.js (texture pre-upload before a character shows) */
export function getLoaderRenderer() { return loaderRenderer; }
export function setLoaderRenderer(renderer) {
  loaderRenderer = renderer;
  // No .ktx2 / KHR_texture_basisu asset ships today (checked 25 Nov), so KTX2Loader is a separate chunk fetched 10 s after boot,
  // never on the boot path. A model that needs it before then would fail to parse; add the first KTX2 asset only together
  // with an eager import here.
  if (ktx2) ktx2.detectSupport(renderer); // a hero model may have started the KTX2 loader first
  const start = ensureKTX2;
  // Starts only once the Play gate has opened (window.__loadMarks.gateEnd, src/main.js), at least 10 s in: the chunk is not needed to unlock Play.
  const wait = setInterval(() => { if (window.__loadMarks && window.__loadMarks.gateEnd && performance.now() > 10000) { clearInterval(wait); start().catch(() => {}); } }, 500);
}

let ktx2Start = null;
/** 9 Dec: the 10 main characters' skins ship as KTX2 (tools/hero-ktx2.mjs), so a model that needs the KTX2 loader starts it
 * at once instead of waiting for the 10 s idle start below. Safe to call many times. */
export function ensureKTX2() {
  if (!ktx2Start) ktx2Start = import('three/examples/jsm/loaders/KTX2Loader.js').then(({ KTX2Loader }) => {
    if (!ktx2) ktx2 = new KTX2Loader().setTranscoderPath(`${import.meta.env.BASE_URL}basis/`).setWorkerLimit(2);
    if (loaderRenderer) ktx2.detectSupport(loaderRenderer);
    if (sharedLoader) sharedLoader.setKTX2Loader(ktx2);
  }).catch((e) => { ktx2Start = null; throw e; });
  return ktx2Start;
}
const needsKTX2 = (buf) => { try { const v = new DataView(buf), n = v.getUint32(12, true); return new TextDecoder().decode(new Uint8Array(buf, 20, n)).includes('KHR_texture_basisu'); } catch (e) { return false; } };

/** Bumped every time a .glb finishes loading. Models are swapped into the scene by the caller's own callback after this
 * fires, and their collision boxes only exist once that has happened, so src/zoneManager.js watches this counter and
 * rebuilds the collider list shortly after it changes (a model arriving late used to stay walk-through until the next
 * zone change). */
export const modelLoads = { count: 0 };

/** D1 (load time): while held, model loads the predicate does not exempt are queued and only start on releaseModelLoads(),
 * so the opening-view models are not sharing the 4G link with the far half of the village. Off unless main.js holds. */
let holdKeep = null; const heldLoads = [];
export function holdModelLoads(exempt) { holdKeep = exempt; }
export function releaseModelLoads() { if (!holdKeep) return; holdKeep = null; (window.__loadMarks = window.__loadMarks || {}).modelsReleased = performance.now(); heldLoads.splice(0).forEach((f) => f()); }
/** ONE place that turns a project-relative asset path into the URL every fetch and every GLTF load uses (prefetch, props, vehicles).
 * Same string everywhere = one HTTP cache entry, so a later content-hash / cache-bust change here cannot download a file twice. */
export const assetUrl = (path) => new URL(path, document.baseURI).href;
/** Prop and vehicle URLs (src/propGate.js) are never held back by holdModelLoads: they gate the Play button themselves. */
export const exemptModelUrls = new Set();

/** Step 3 (gzip models): after the build, tools/gz-models.mjs turns every non-character .glb in dist/ into .glb.gz (GitHub Pages
 * does not compress .glb) and the build embeds the list. Everything that loads a model goes through this block:
 * listed files are fetched as .gz and unpacked here (DecompressionStream, fflate if the browser lacks it); anything not listed
 * (characters, dev server, desktop build) loads as the plain file exactly as before. */
const gzKey = (url) => { try { const u = new URL(url, document.baseURI); return u.pathname.slice(new URL('./', document.baseURI).pathname.length); } catch (e) { return url; } };
// the list is embedded by the build (vite define __GZ_MODELS__, from tools/asset-hashes.mjs): no extra fetch before the first model.
const gzSet = new Set((typeof window !== 'undefined' && window.__GZ_MODELS__) || []);
export const gzReady = Promise.resolve();
// the .gz url carries ?v=<hash> (ver) so public/sw.js caches it cache-first, like every other hashed asset
export const modelFetchUrl = (url) => { const u = new URL(url, document.baseURI); return gzSet.has(gzKey(url)) ? ver(`${u.origin}${u.pathname}.gz${u.search}`) : url; };
async function gunzip(buf) {
  const h = new Uint8Array(buf, 0, 2); if (h[0] !== 0x1f || h[1] !== 0x8b) return buf; // a server that already unpacked it in transit
  if (typeof DecompressionStream === 'function') {
    try { return await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); } catch (e) { /* fall through to fflate */ }
  }
  const u = gunzipSync(new Uint8Array(buf)); return u.buffer.slice(u.byteOffset, u.byteOffset + u.byteLength);
}
/** Resumable download (25 Nov). The normal path is ONE plain request, so the service worker / HTTP cache keep working. If it
 * errors or stalls (no byte for STALL_MS), the bytes already received are kept and the rest is fetched with Range requests in
 * PIECE-sized pieces (so a file over 300 KB resumes in 256 KB steps, never from zero); each piece retries with a short back-off.
 * A host that ignores Range (answers 200) restarts that file once from zero. Finished resumed files are written to the
 * service worker's asset cache, because a Range request never reaches it. */
export const DL = { PIECE: 256 * 1024, STALL_MS: 8000, TRIES: 4, retried: 0, resumedBytes: 0 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function readWithStall(res, chunks, ctl) { // appends body chunks as they arrive (kept even if the read later fails); aborts when nothing arrives for STALL_MS
  const rd = res.body && res.body.getReader ? res.body.getReader() : null;
  if (!rd) { chunks.push(new Uint8Array(await res.arrayBuffer())); return; }
  for (;;) {
    const t = setTimeout(() => ctl.abort(), DL.STALL_MS);
    let r; try { r = await rd.read(); } finally { clearTimeout(t); }
    if (r.done) return;
    chunks.push(r.value);
  }
}
const joinChunks = (chunks, total) => { const out = new Uint8Array(total); let o = 0; for (const c of chunks) { out.set(c, o); o += c.length; } return out; };
const sumLen = (chunks) => chunks.reduce((n, c) => n + c.length, 0);
async function fetchResumable(target, init) {
  let chunks = [], total = 0, ranged = false, fails = 0;
  for (;;) {
    if (fails) { DL.retried++; await sleep(300 * fails); }
    const ctl = new AbortController(), before = sumLen(chunks);
    try {
      const resume = before > 0;
      const headers = resume ? { Range: `bytes=${before}-${(total ? Math.min(total, before + DL.PIECE) : before + DL.PIECE) - 1}` } : null;
      const res = await fetch(target, Object.assign({}, init, { signal: ctl.signal }, headers ? { headers } : {}));
      if (resume && res.status === 200) { chunks = []; total = 0; ranged = false; } // host ignored Range: the whole file again, from zero
      else if (resume && res.status !== 206) throw new Error(`HTTP ${res.status} ${target}`);
      if (!res.ok) { const e = new Error(`HTTP ${res.status} ${target}`); e.fatal = res.status >= 400 && res.status < 500; throw e; }
      if (res.status === 206) {
        ranged = true; DL.resumedBytes += Number(res.headers.get('content-length')) || 0;
        const m = /\/(\d+)$/.exec(res.headers.get('content-range') || ''); if (m) total = Number(m[1]);
      } else total = Number(res.headers.get('content-length')) || 0;
      const was = sumLen(chunks);
      await readWithStall(res, chunks, ctl);
      const have = sumLen(chunks);
      if (total && have < total) { if (have === was) throw new Error('empty piece'); fails = 0; continue; } // connection closed early or piece done: next piece
      const out = joinChunks(chunks, have);
      if (ranged && typeof caches !== 'undefined') { try { caches.open('dopahar-assets-v1').then((c) => c.put(target, new Response(out, { status: 200 }))).catch(() => {}); } catch (e) { /* no cache storage */ } }
      return out.buffer;
    } catch (e) {
      ctl.abort();
      if (e.fatal || ++fails >= DL.TRIES) throw e;
      if (!ranged && sumLen(chunks) > 0) ranged = true; // bytes kept: the next request resumes with Range
    }
  }
}
/** Fetches a model's bytes ready to parse (unpacked when it travelled gzipped). Rejects on HTTP errors. */
const modelInFlight = new Map(); // 4 Dec load time: two callers asking for one model at the same moment share one request (each gets its own copy of the bytes)
export async function fetchModel(url, init) {
  if (init) return fetchModelOnce(url, init);
  url = assetUrl(url); // 17 Dec (load): 'assets/x.glb' and its absolute form are one file; keyed apart, 5 vehicles and a rider downloaded twice before Play (1.2 MB)
  const kept = modelDone.get(url);
  if (kept) return kept.slice(0); // 5 Dec load pass: 15 models (moped x3, bicycle x2, scooty, pots...) were fetched, unzipped and cached again by a later caller, 3.1 MB of 20 MB in one session
  let p = modelInFlight.get(url);
  if (!p) {
    p = fetchModelOnce(url).then((b) => { keepDone(url, b); return b; }).finally(() => modelInFlight.delete(url));
    modelInFlight.set(url, p);
  }
  return (await p).slice(0);
}
// Finished model bytes stay for later callers: only files up to 1.2 MB, 12 MB in total (oldest dropped first), so memory cannot grow without a bound.
const modelDone = new Map(); let modelDoneBytes = 0;
const DONE_MAX_FILE = 1.2 * 1024 * 1024, DONE_MAX_TOTAL = 12 * 1024 * 1024;
function keepDone(url, buf) {
  if (!buf || buf.byteLength > DONE_MAX_FILE || modelDone.has(url)) return;
  modelDone.set(url, buf); modelDoneBytes += buf.byteLength;
  for (const [k, v] of modelDone) { if (modelDoneBytes <= DONE_MAX_TOTAL) break; modelDone.delete(k); modelDoneBytes -= v.byteLength; }
}
async function fetchModelOnce(url, init) {
  await gzReady;
  const target = modelFetchUrl(url);
  const buf = await fetchResumable(target, init);
  const out = target === url ? buf : await gunzip(buf);
  if (needsKTX2(out)) await ensureKTX2(); // 9 Dec: hero skins are KTX2; every parse path goes through here
  return out;
}
const held = (url) => { if (!holdKeep || exemptModelUrls.has(url)) return false; try { return !holdKeep(url); } catch (e) { return true; } };

export function getGLTFLoader() {
  if (!sharedLoader) {
    sharedLoader = new GLTFLoader();
    try { if (typeof Worker !== 'undefined') MeshoptDecoder.useWorkers(2); } catch (e) { /* main-thread decode fallback */ } // 9 Dec (Fable load plan #2): decode model geometry off the main thread, same result
    sharedLoader.setMeshoptDecoder(MeshoptDecoder);
    if (ktx2) sharedLoader.setKTX2Loader(ktx2);
    sharedLoader.register(sharedTexturePlugin); // older models ship without their library textures (tools/strip-textures.mjs --relink)
    const loadAsync = sharedLoader.loadAsync.bind(sharedLoader);
    const load = sharedLoader.load.bind(sharedLoader);
    sharedLoader.load = (url, onLoad, onProgress, onError) => {
      const done = (g) => { try { if (onLoad) onLoad(g); } finally { modelLoads.count++; } };
      const go = () => {
        gzReady.then(() => {
          if (modelFetchUrl(url) === url) { load(url, done, onProgress, onError); return; }
          // gzipped model: same loading-manager bookkeeping as GLTFLoader.load, so the title's progress and ready signal still count it
          const m = sharedLoader.manager; m.itemStart(url);
          const abs = new URL(url, document.baseURI).href;
          fetchModel(url).then((buf) => sharedLoader.parse(buf, abs.slice(0, abs.lastIndexOf('/') + 1), (g) => { done(g); m.itemEnd(url); }, (e) => { if (onError) onError(e); m.itemError(url); m.itemEnd(url); }))
            .catch((e) => { if (onError) onError(e); else console.error(e); m.itemError(url); m.itemEnd(url); });
        });
      };
      if (held(url)) heldLoads.push(go); else go();
    };
    // three's loadAsync calls this.load, so it is held by the same wrapper above
    sharedLoader.loadAsync = (...a) => loadAsync(...a).then((g) => { modelLoads.count++; return g; });
  }
  return sharedLoader;
}
