/**
 * 4 Dec: ?models=1 review page. EVERY 3D model file in public/assets (people, animals, vehicles incl. bus / coach, plants and trees, shop items, props, buildings) in one big grid on neutral
 * ground, each labelled with its file name, so the art director can look at any of them from all angles. Review only: dynamic import in src/main.js behind the flag, never in normal play
 * (the list, public/assets/review-models.json from tools/gen-review-manifest.mjs, is fetched only here). Own scene, takes over the render loop like src/peopleGallery.js.
 * Models load LAZILY: only the cells near the camera target are loaded (3 at a time), far ones are disposed again, so 490 files never sit in memory together.
 * Controls: drag = orbit, right-drag / shift-drag / WASD = pan, wheel = zoom, click a model = focus it (turntable spins it), arrows = previous / next, Esc = back to the grid, T = turntable, S = real size.
 * Models that the game builds in code (trees from src/trees*.js, capsule placeholders) have no file and are not here; see ?people=1 for the placeholder people.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { fetchModel, getGLTFLoader, assetUrl, exemptModelUrls } from './loaders.js';

export const CELL = 3.2, FIT = 2.4, LOAD_R = 22, DROP_R = 34, MAX_LIVE = 70, PARALLEL = 3;
export const GROUPS = [['all', 'All'], ['people', 'People'], ['animals', 'Animals'], ['vehicles', 'Vehicles'], ['plants', 'Plants and trees'], ['shop', 'Shop items'], ['props', 'Props'], ['places', 'Buildings']];
const css = `
#mg-root{position:fixed;inset:0;z-index:50;font:13px/1.35 system-ui,sans-serif;color:#eee;pointer-events:none}
#mg-root *{box-sizing:border-box}
#mg-stage{position:absolute;inset:0;pointer-events:auto;cursor:grab;touch-action:none}
.mg-panel{position:absolute;background:rgba(14,16,20,.88);border-radius:8px;padding:8px 10px;pointer-events:auto}
#mg-top{left:8px;right:8px;top:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#mg-info{right:8px;top:56px;width:290px;display:none}
#mg-bot{left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
#mg-root button{font:inherit;color:#eee;background:#2c3038;border:1px solid #444a55;border-radius:6px;padding:6px 10px;cursor:pointer}
#mg-root button.on{background:#3d6fb0;border-color:#6aa0e0}
#mg-info b{display:block;font-size:15px;margin-bottom:4px;word-break:break-all}
#mg-status{margin-left:auto;opacity:.8}
`;
const el = (tag, props = {}, kids = []) => { const e = document.createElement(tag); Object.assign(e, props); for (const k of [].concat(kids)) e.append(k); return e; };
const stem = (p) => p.split('/').pop().replace(/\.glb$/, '');
/** grid slots for n cells: columns = about sqrt(n) * 1.4, centred on the origin. Pure, also used by the self-check. */
export function gridSlots(n) {
  const cols = Math.max(1, Math.ceil(Math.sqrt(n) * 1.4)), rows = Math.ceil(n / cols), out = [];
  for (let i = 0; i < n; i++) out.push({ x: ((i % cols) - (cols - 1) / 2) * CELL, z: (Math.floor(i / cols) - (rows - 1) / 2) * CELL });
  return out;
}
function label(text, sub) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112; const g = c.getContext('2d');
  g.fillStyle = 'rgba(12,14,18,.82)'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#fff'; g.font = '700 38px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let t = text; while (g.measureText(t).width > 490 && t.length > 6) t = t.slice(0, -2); g.fillText(t === text ? t : t + '...', 256, 40);
  g.fillStyle = '#b8c0cc'; g.font = '400 26px system-ui'; g.fillText(sub || '', 256, 86);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}
function disposeTree(o) { o.traverse((n) => { if (n.geometry) n.geometry.dispose(); for (const m of [].concat(n.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } }); }

export async function setupModelGallery({ camera, renderer }) {
  const list = (await (await fetch(assetUrl('assets/review-models.json'))).json()).models;
  const style = el('style', { textContent: `#app>*:not(#scene){display:none !important}body>*:not(#app):not(#mg-root):not(script):not(style){display:none !important}${css}` }); document.head.append(style);
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0xcdd0d4);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.9;
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9890, 0.7)); const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(30, 60, 40); scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-30, 20, -40); scene.add(fill);
  const world = new THREE.Group(); scene.add(world);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb4b2ab, roughness: 1 })); world.add(ground);
  const tileGeo = new THREE.PlaneGeometry(CELL - 0.12, CELL - 0.12).rotateX(-Math.PI / 2), tileMat = new THREE.MeshStandardMaterial({ color: 0xc4c2bb, roughness: 1 }), tileSel = new THREE.MeshStandardMaterial({ color: 0xe6d9a8, roughness: 1 });

  // ---- UI
  const root = el('div', { id: 'mg-root' }), stageEl = el('div', { id: 'mg-stage' }); document.body.append(root); root.append(stageEl);
  const top = el('div', { id: 'mg-top', className: 'mg-panel' }), info = el('div', { id: 'mg-info', className: 'mg-panel' }), bot = el('div', { id: 'mg-bot', className: 'mg-panel' }), status = el('span', { id: 'mg-status' });
  root.append(top, info, bot); const tabs = new Map();
  let group = 'all', cells = [], cur = -1, turn = true, real = false, live = 0, loading = 0;
  const orb = { az: 0.6, el: 0.75, dist: 30, want: 30, target: new THREE.Vector3(), tw: new THREE.Vector3() };
  camera.fov = 40; camera.near = 0.05; camera.far = 600; camera.up.set(0, 1, 0);

  function rebuild() {
    for (const c of cells) { if (c.obj) { world.remove(c.obj); disposeTree(c.obj); } world.remove(c.tile); if (c.sprite) { world.remove(c.sprite); c.sprite.material.map.dispose(); c.sprite.material.dispose(); } }
    const items = list.filter((m) => group === 'all' || m.g === group), slots = gridSlots(items.length); live = 0; cur = -1; info.style.display = 'none';
    cells = items.map((m, i) => { const tile = new THREE.Mesh(tileGeo, tileMat); tile.position.set(slots[i].x, 0.01, slots[i].z); tile.userData.cell = i; world.add(tile); return { m, i, x: slots[i].x, z: slots[i].z, tile, obj: null, state: 'idle', sprite: null, tris: 0, size: null, anim: null }; });
    const ext = Math.max(...slots.map((s) => Math.max(Math.abs(s.x), Math.abs(s.z))), 2) + CELL * 2; ground.scale.set(ext * 2, 1, ext * 2);
    orb.tw.set(0, 0, 0); orb.target.copy(orb.tw); orb.want = Math.max(12, ext * 1.15); orb.dist = orb.want; orb.el = 0.8;
    tabs.forEach((b, k) => b.classList.toggle('on', k === group)); status.textContent = `${cells.length} models`;
  }
  for (const [k, en] of GROUPS) { const n = list.filter((m) => k === 'all' || m.g === k).length; if (!n) continue; const b = el('button', { textContent: `${en} (${n})` }); b.onclick = () => { group = k; rebuild(); }; tabs.set(k, b); top.append(b); }
  top.append(status);
  const bPrev = el('button', { textContent: 'Previous' }), bNext = el('button', { textContent: 'Next' }), bGrid = el('button', { textContent: 'Back to grid' }), bTurn = el('button', { textContent: 'Turntable', className: 'on' }), bReal = el('button', { textContent: 'Real size' });
  bot.append(bPrev, bNext, bGrid, bTurn, bReal);
  bPrev.onclick = () => focus(cur - 1); bNext.onclick = () => focus(cur + 1); bGrid.onclick = () => unfocus();
  bTurn.onclick = () => { turn = !turn; bTurn.classList.toggle('on', turn); }; bReal.onclick = () => { real = !real; bReal.classList.toggle('on', real); for (const c of cells) if (c.obj) fit(c); if (cur >= 0) aim(cells[cur]); };

  // ---- loading
  async function load(c) {
    c.state = 'loading'; loading++; live++;
    try {
      const url = assetUrl('assets/' + c.m.p); exemptModelUrls.add(url);
      const g = await getGLTFLoader().parseAsync(await fetchModel(url), url.slice(0, url.lastIndexOf('/') + 1));
      if (c.state !== 'loading' || !cells.includes(c)) { disposeTree(g.scene); return; }
      const wrap = new THREE.Group(); wrap.add(g.scene); let tris = 0; g.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; const gg = o.geometry; tris += (gg.index ? gg.index.count : gg.attributes.position.count) / 3; } });
      c.obj = wrap; c.tris = tris; c.raw = g; world.add(wrap); fit(c);
      if (g.animations && g.animations.length) { c.anim = new THREE.AnimationMixer(g.scene); const clip = g.animations.find((a) => /idle/i.test(a.name)) || g.animations[0]; c.anim.clipAction(clip).play(); c.anim.update(0); c.animOn = false; }
      c.state = 'ready'; if (c.sprite) { c.sprite.material.map.dispose(); c.sprite.material.map = label(stem(c.m.p), subOf(c)); }
    } catch (e) { console.warn('[models]', c.m.p, e); c.state = 'failed'; if (c.sprite) { c.sprite.material.map.dispose(); c.sprite.material.map = label(stem(c.m.p), 'could not load'); } live--; }
    finally { loading--; }
  }
  const subOf = (c) => `${c.m.g}  ${c.size ? c.size.map((v) => v.toFixed(2)).join(' x ') + ' m' : ''}  ${c.tris ? Math.round(c.tris).toLocaleString() + ' tris' : ''}`.trim();
  const box = new THREE.Box3(), v3 = new THREE.Vector3();
  function fit(c) { // normalise the model to the cell (or real size), feet on the ground, centred; the wrapper holds the transform, the model keeps its own
    const w = c.obj; w.scale.setScalar(1); w.position.set(0, 0, 0); w.updateMatrixWorld(true); box.setFromObject(w, true); if (box.isEmpty()) return;
    box.getSize(v3); c.size = v3.toArray(); const mx = Math.max(v3.x, v3.y, v3.z, 1e-4), s = real ? 1 : FIT / mx; w.scale.setScalar(s); w.updateMatrixWorld(true); box.setFromObject(w, true);
    w.position.set(c.x - (box.min.x + box.max.x) / 2, -box.min.y, c.z - (box.min.z + box.max.z) / 2); w.updateMatrixWorld(true); c.h = (box.max.y - box.min.y); c.ext = Math.max(box.max.x - box.min.x, c.h, box.max.z - box.min.z);
  }
  function unload(c) { if (!c.obj) { if (c.state === 'loading') { c.state = 'idle'; } return; } world.remove(c.obj); disposeTree(c.obj); c.obj = null; c.anim = null; c.state = 'idle'; live--; }
  function ensureSprite(c) { if (c.sprite) return; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: label(stem(c.m.p), subOf(c)), transparent: true })); sp.scale.set(2.8, 0.61, 1); sp.position.set(c.x, 0.4, c.z + CELL * 0.42); c.sprite = sp; world.add(sp); }

  // ---- focus
  function aim(c) { orb.tw.set(c.x, Math.max(0.4, (c.h || 1) / 2), c.z); orb.want = Math.max(3.2, (c.ext || FIT) * 2.1); }
  function focus(i) {
    if (!cells.length) return; i = (i + cells.length) % cells.length; cur = i; const c = cells[i];
    cells.forEach((k) => { k.tile.material = k === c ? tileSel : tileMat; }); aim(c); orb.el = 0.25; if (c.anim) c.animOn = true;
    info.style.display = 'block'; info.innerHTML = ''; info.append(el('b', { textContent: stem(c.m.p) }), el('div', { textContent: `public/assets/${c.m.p}` }), el('div', { textContent: `Group: ${c.m.g}   File: ${c.m.kb} KB` }));
    info.append(el('div', { id: 'mg-dyn' })); dyn(c); if (c.state === 'idle') { /* the update loop loads it first */ }
  }
  function dyn(c) { const d = document.getElementById('mg-dyn'); if (d) d.textContent = c.state === 'failed' ? 'Could not load this file' : c.state !== 'ready' ? 'Loading...' : `Real size ${c.size.map((v) => v.toFixed(2)).join(' x ')} m   ${Math.round(c.tris).toLocaleString()} triangles${c.anim ? '   animated' : ''}`; }
  function unfocus() { cur = -1; cells.forEach((k) => { k.tile.material = tileMat; k.animOn = false; }); info.style.display = 'none'; orb.tw.set(0, 0, 0); orb.want = Math.max(12, ground.scale.x * 0.55); orb.el = 0.8; }

  // ---- pointer / keys
  const ptrs = new Map(); let moved = 0, downAt = [0, 0], pan = false; const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  stageEl.addEventListener('pointerdown', (e) => { stageEl.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; downAt = [e.clientX, e.clientY]; pan = e.button === 2 || e.shiftKey; e.preventDefault(); });
  stageEl.addEventListener('contextmenu', (e) => e.preventDefault());
  stageEl.addEventListener('pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; moved += Math.abs(dx) + Math.abs(dy);
    if (ptrs.size === 2) { const o = [...ptrs.entries()].find(([id]) => id !== e.pointerId)[1], d = Math.hypot(e.clientX - o[0], e.clientY - o[1]), d0 = Math.hypot(p[0] - o[0], p[1] - o[1]); if (d0 > 0 && d > 0) orb.want = Math.min(300, Math.max(1.5, orb.want * d0 / d)); }
    else if (pan) { const k = orb.dist * 0.0016; orb.tw.x -= (dx * Math.cos(orb.az) + dy * Math.sin(orb.az) * 1) * k; orb.tw.z -= (-dx * Math.sin(orb.az) + dy * Math.cos(orb.az)) * k; orb.target.copy(orb.tw); }
    else { orb.az -= dx * 0.008; orb.el = Math.min(1.5, Math.max(0.02, orb.el + dy * 0.006)); }
    p[0] = e.clientX; p[1] = e.clientY;
  });
  stageEl.addEventListener('pointerup', (e) => {
    ptrs.delete(e.pointerId);
    if (moved < 6) { ndc.set((downAt[0] / innerWidth) * 2 - 1, -(downAt[1] / innerHeight) * 2 + 1); ray.setFromCamera(ndc, camera); let best = -1, bd = 1e9; const hit = ray.intersectObjects(cells.map((c) => c.tile), false); if (hit.length) { best = hit[0].object.userData.cell; bd = hit[0].distance; }
      for (const c of cells) if (c.obj) { const h = ray.intersectObject(c.obj, true); if (h.length && h[0].distance < bd + 3) { best = c.i; bd = h[0].distance; } } if (best >= 0) focus(best); else unfocus(); }
  });
  stageEl.addEventListener('pointercancel', (e) => ptrs.delete(e.pointerId));
  stageEl.addEventListener('wheel', (e) => { e.preventDefault(); orb.want = Math.min(300, Math.max(1.5, orb.want * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  const held = new Set();
  window.addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); if (k === 'arrowright') { e.preventDefault(); e.stopImmediatePropagation(); focus(cur + 1); } else if (k === 'arrowleft') { e.preventDefault(); e.stopImmediatePropagation(); focus(cur - 1); } else if (k === 'escape') unfocus(); else if (k === 't') bTurn.onclick(); else if (k === 'r') bReal.onclick(); else if ('wasd'.includes(k) && k.length === 1) { held.add(k); e.stopImmediatePropagation(); } }, true);
  window.addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()), true);

  rebuild();
  const tmp = new THREE.Vector3(), near = [];
  window.__models = { list, get cells() { return cells; }, focus, get live() { return live; } };
  let acc = 0;
  return function update(dt) {
    orb.dist += (orb.want - orb.dist) * Math.min(1, dt * 8); orb.target.lerp(orb.tw, Math.min(1, dt * 8));
    if (held.size) { const k = orb.dist * dt * 0.9; if (held.has('w')) { orb.tw.x -= Math.sin(orb.az) * k; orb.tw.z -= Math.cos(orb.az) * k; } if (held.has('s')) { orb.tw.x += Math.sin(orb.az) * k; orb.tw.z += Math.cos(orb.az) * k; } if (held.has('a')) { orb.tw.x -= Math.cos(orb.az) * k; orb.tw.z += Math.sin(orb.az) * k; } if (held.has('d')) { orb.tw.x += Math.cos(orb.az) * k; orb.tw.z -= Math.sin(orb.az) * k; } }
    if (cur >= 0 && turn && !ptrs.size) orb.az += dt * 0.6;
    acc += dt; if (acc > 0.15) { // lazy load / drop, ~7 times a second
      acc = 0; near.length = 0; const tx = orb.tw.x, tz = orb.tw.z;
      for (const c of cells) { const d = Math.hypot(c.x - tx, c.z - tz); c.d = d; if (d < LOAD_R + (cur >= 0 ? 0 : orb.dist * 0.25)) { ensureSprite(c); if (c.state === 'idle') near.push(c); } }
      if (cur >= 0 && cells[cur].state === 'idle') near.unshift(cells[cur]);
      near.sort((a, b) => (a === cells[cur] ? -1 : b === cells[cur] ? 1 : a.d - b.d));
      for (const c of near) { if (loading >= PARALLEL || live >= MAX_LIVE) break; load(c); }
      if (live > MAX_LIVE - 6) { const far = cells.filter((c) => c.obj && c.i !== cur).sort((a, b) => b.d - a.d); for (const c of far) { if (live <= MAX_LIVE - 12 && c.d < DROP_R) break; unload(c); } }
      for (const c of cells) if (c.obj && c.d > DROP_R * 1.5 && c.i !== cur) unload(c);
      if (cur >= 0) dyn(cells[cur]); status.textContent = `${cells.length} models, ${live} loaded${loading ? ', loading ' + loading : ''}`;
    }
    for (const c of cells) if (c.anim && c.animOn && c.i === cur) c.anim.update(dt);
    const W = innerWidth, H = innerHeight; camera.aspect = W / H; camera.clearViewOffset();
    const ce = Math.cos(orb.el); tmp.set(Math.sin(orb.az) * ce, Math.sin(orb.el), Math.cos(orb.az) * ce).multiplyScalar(orb.dist).add(orb.target);
    camera.position.copy(tmp); camera.lookAt(orb.target); camera.updateProjectionMatrix(); renderer.render(scene, camera);
  };
}
