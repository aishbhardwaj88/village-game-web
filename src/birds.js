/**
 * Perched pigeons (4 Dec): 10..20 static pigeons sitting on flat house roofs, on the utility wires and on the tops of the low compound walls
 * of the faith buildings and the council office. ONE InstancedMesh of one 1800-triangle model (public/assets/models_nature/pigeon.glb,
 * "Pigeon" by kenchoo, CC BY 4.0, see docs/CREDITS.md) = +1 draw call. Per-instance yaw, scale and a slight grey tint; a tiny idle peck
 * (a quick forward tilt every few seconds) is done by re-writing the matrices of the visible few only. Never on a road: the roof, wall and
 * wire sites are all >= 1 m off every drawn carriageway except wire birds, which sit at wire height (6.7+ m) and cannot touch a road.
 * Placement is planBirds() (pure, checked by tools/road-sign-bird-check.mjs). Built lazily a few seconds after boot (main.js hook), model
 * fetched then, nothing here waits on a download. Not solid (noAutoCollider).
 */
import * as THREE from 'three';
import { drawnRoadClearance } from './mapRoads.js';
import { MAP_COMPOUND_WALLS } from './mapCompoundWalls.js';

export const BIRD_URL = 'assets/models_nature/pigeon.glb';
export const WALL_TOP = 1.15 + 0.02; // createBoundaryWall height H = 1.15
const ARM_Y = 8.05 + 0.26 + 0.014, SAG = 0.03; // utilityPoles.js: the centre arm wire hangs at ARM_Y + 0.26, sags 3 % of the span
const WALL_NAMES = ['Mosque', 'Jain temple', 'Sikh temple', 'Village council office', 'Creche and preschool (anganwadi)', 'Post office'];

/** Pure. houses: [{ x, z, ry, w, d, roofY, flat }]; wires: [{ a: [x,y,z], b: [x,y,z] }] (centre arm wire, pole to pole). Returns [{ x, y, z, ry, s, kind, ph }]. */
export function planBirds({ houses = [], wires = [], walls = MAP_COMPOUND_WALLS } = {}) {
  let seed = 77;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const out = [];
  const add = (x, y, z, ry, kind) => out.push({ x, y, z, ry, s: 0.34 + rnd() * 0.07, kind, ph: rnd() * 40 });
  // roofs: up to 4 flat-roofed houses spread through the list, 1..3 pigeons each along the front edge, never over the back-corner tank
  const flat = houses.filter((h) => h.flat && h.roofY > 2);
  const hs = Math.max(1, Math.floor(flat.length / 4));
  for (let i = 3, got = 0; i < flat.length && got < 4; i += hs) {
    const before = out.length;
    const h = flat[i], c = Math.cos(h.ry), s = Math.sin(h.ry), n = 1 + Math.floor(rnd() * 3);
    const lx0 = (rnd() - 0.5) * (h.w - 3);
    for (let k = 0; k < n; k++) {
      const lx = lx0 + k * (0.35 + rnd() * 0.25), lz = h.d / 2 - 1.2 + (rnd() - 0.5) * 0.3;
      const x = h.x + lx * c + lz * s, z = h.z - lx * s + lz * c;
      if (drawnRoadClearance(x, z) < 1.0) continue; // a roof edge hard against a lane: leave it empty
      add(x, h.roofY, z, rnd() * 6.283, 'roof');
    }
    if (out.length > before) got++;
  }
  // wires: up to 4 spans spread through the list, a pair side by side near the middle
  const ws = Math.max(1, Math.floor(wires.length / 4));
  for (let i = 1, got = 0; i < wires.length && got < 4; i += ws, got++) {
    const { a, b } = wires[i], len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (len < 12) continue;
    const dx = (b[0] - a[0]) / len, dz = (b[2] - a[2]) / len, u0 = 0.35 + rnd() * 0.3, yaw = Math.atan2(dx, dz) + Math.PI / 2;
    for (let k = 0; k < 2; k++) {
      const u = u0 + (k * 0.45) / len;
      add(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - len * SAG * 4 * u * (1 - u) + 0.01, a[2] + (b[2] - a[2]) * u, yaw + (rnd() < 0.5 ? 0 : Math.PI), 'wire');
    }
  }
  // wall tops: one or two on each of up to 5 compound walls (clear stretches only: >= 1 m from every drawn road)
  let wallsDone = 0;
  for (const name of WALL_NAMES) {
    const e = walls.find((w) => w.name === name);
    if (!e || wallsDone >= 5) continue;
    const segs = [];
    for (const line of e.lines) for (let i = 0; i + 1 < line.length; i++) segs.push([[line[i][0] + 600, line[i][1]], [line[i + 1][0] + 600, line[i + 1][1]]]);
    const ok = segs.filter(([p, q]) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 3);
    for (const [p, q] of ok) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), t = 0.35 + rnd() * 0.3, dx = (q[0] - p[0]) / len, dz = (q[1] - p[1]) / len;
      const x = p[0] + (q[0] - p[0]) * t, z = p[1] + (q[1] - p[1]) * t;
      if (drawnRoadClearance(x, z) < 1.0 || drawnRoadClearance(x + dx * 0.45, z + dz * 0.45) < 1.0) continue;
      const yaw = Math.atan2(dx, dz) + Math.PI / 2;
      add(x, WALL_TOP, z, yaw + (rnd() < 0.5 ? 0 : Math.PI), 'wall');
      if (rnd() < 0.6) add(x + dx * 0.45, WALL_TOP, z + dz * 0.45, yaw + (rnd() < 0.5 ? 0 : Math.PI), 'wall');
      wallsDone++;
      break;
    }
  }
  return out;
}

export async function createBirds(scene) {
  if (typeof window === 'undefined') return null;
  await new Promise((r) => setTimeout(r, 4000)); // after boot: nothing here is in the opening frame
  const { mipBiasMaterial } = await import('./characterLight.js');
  const [{ getGLTFLoader }, H, P] = await Promise.all([import('./loaders.js'), import('./kit/houses.js'), import('./utilityPoles.js')]);
  const gltf = await getGLTFLoader().loadAsync(BIRD_URL);
  gltf.scene.updateWorldMatrix(true, true);
  let geo = null, mat = null;
  gltf.scene.traverse((o) => { if (o.isMesh && !geo) { geo = o.geometry.clone().applyMatrix4(o.matrixWorld); mat = o.material; } });
  if (!geo) return null;
  geo.morphAttributes = {}; geo.morphTargetsRelative = false; // 5 Dec: the stripped rig left morph targets; an InstancedMesh without morphTargetInfluences made the renderer throw every frame (black screen)
  mipBiasMaterial(mat);
  const MAX = 24;
  const mesh = new THREE.InstancedMesh(geo, mat, MAX);
  mesh.name = 'perched_pigeons'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; mesh.userData.noAutoCollider = true;
  mesh.visible = false; mesh.count = 0;
  scene.add(mesh);
  let sits = [], wired = false, planned = false, check = 0, last = 0, t = 0, player = null;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), qp = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
  const X = new THREE.Vector3(1, 0, 0);
  const plan = () => {
    const houses = H.NEW_HOUSES.map((h) => ({ x: h.x, z: h.z, ry: h.ry, w: h.w, d: h.d, roofY: h.roofY, flat: h.flat }));
    const wires = P.WIRE_SPANS;
    sits = planBirds({ houses, wires }).slice(0, MAX);
    mesh.count = sits.length;
    sits.forEach((s, i) => { const g = 0.82 + ((i * 37) % 11) / 11 * 0.18; mesh.setColorAt(i, col.setRGB(g, g, g)); });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    planned = H.NEW_HOUSES.length > 0; wired = wires.length > 0;
    write(0);
  };
  const write = (now) => {
    sits.forEach((s, i) => {
      const k = ((now + s.ph) % 7) / 7, peck = k < 0.06 ? Math.sin((k / 0.06) * Math.PI) * 0.35 : 0; // a quick peck every 7 s, out of step
      q.setFromEuler(e.set(0, s.ry, 0)); qp.setFromAxisAngle(X, peck); q.multiply(qp);
      m.compose(p.set(s.x, s.y, s.z), q, sc.set(s.s, s.s, s.s)); mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    if (prev) prev.apply(this, args);
    const now = performance.now() / 1000, dt = Math.min(0.1, last ? now - last : 0); last = now; t += dt; check -= dt;
    if (check > 0) { if (mesh.visible) write(t); return; }
    check = 0.5;
    player = player || scene.getObjectByName('player');
    if (!player) return;
    if (!planned || (!wired && P.WIRE_SPANS.length)) plan(); // houses/poles stream in after boot: re-plan once each shows up
    mesh.visible = sits.some((s) => Math.hypot(s.x - player.position.x, s.z - player.position.z) < 90);
    if (mesh.visible) write(t);
  };
  return { mesh };
}
