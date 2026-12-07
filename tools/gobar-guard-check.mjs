// Gobar guard (BUG_BASH row 18): fails any dung cake that floats, sits off a wall, or is oversize. Usage: node tools/gobar-guard-check.mjs
// Checks: (1) layout numbers in src/gobarLayout.js; (2) the wall-patch extents against the real .glb files; (3) every 'cakes' placement rests on
// the ground; (4) wall patches are only used by src/rideNooks.js and fit inside that wall for the smallest wall it can build; (5) every hand-made
// cylinder cake in the frontage kits is flat, realistic size and rests on y = layer * thickness + thickness / 2.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CAKE, WALL_PATCH, cakeGrid, cakeY, wallPatchFits } from '../src/gobarLayout.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => fs.readFileSync(path.join(root, 'src', f), 'utf8');
const fails = [];
const fail = (m) => fails.push(m);
const near = (a, b, t) => Math.abs(a - b) <= t;

// (1) layout numbers
if (CAKE.r * 2 > 0.28 || CAKE.r * 2 < 0.14) fail(`cake diameter ${CAKE.r * 2} m outside 0.14-0.28 m`);
if (CAKE.thick > CAKE.maxThick) fail(`cake thickness ${CAKE.thick} too thick`);
for (const seed of [1, 2, 3, 7, 11]) {
  const cakes = cakeGrid(6, 4, seed);
  const base = cakes.filter((c) => c.layer === 0);
  for (const c of cakes) {
    if (c.r * 2 * Math.max(c.sx, 1 / c.sx) > 0.3) fail(`seed ${seed}: cake ${(c.r * 2).toFixed(2)} m across is oversize`);
    if (c.layer === 0 && !near(cakeY(0) - CAKE.thick / 2, 0, 1e-9)) fail('layer 0 cake does not rest on the ground');
    if (c.layer === 1) {
      if (!near(cakeY(1) - CAKE.thick / 2, CAKE.thick, 1e-9)) fail('layer 1 cake is not exactly one cake above the ground');
      if (!base.some((b) => Math.hypot(b.x - c.x, b.z - c.z) < b.r * 0.6)) fail(`seed ${seed}: a layer-1 cake has no cake under it (floating)`);
    }
  }
}

// (2) wall patch extents versus the real models (positions are int16-normalised, node scale and translation dequantise)
for (const [type, file] of [['wall', 'gobar_wall_v2.glb'], ['wall_b', 'gobar_wall_v2_b.glb']]) {
  const buf = fs.readFileSync(path.join(root, 'public/assets/models', file));
  const j = JSON.parse(buf.slice(20, 20 + buf.readUInt32LE(12)).toString());
  const node = j.nodes[0], a = j.accessors[j.meshes[node.mesh].primitives[0].attributes.POSITION];
  const sc = node.scale[0], mx = a.max[0] / 32767 * sc, y0 = node.translation[1] - a.max[1] / 32767 * sc, y1 = node.translation[1] + a.max[1] / 32767 * sc;
  const w = WALL_PATCH[type];
  if (!near(mx, w.halfW, 0.03) || !near(y0, w.y0, 0.03) || !near(y1, w.y1, 0.03)) fail(`${type}: gobarLayout WALL_PATCH ${JSON.stringify(w)} does not match the model (halfW ${mx.toFixed(2)}, y ${y0.toFixed(2)}-${y1.toFixed(2)})`);
}

// (3)/(4) every addGobar caller
for (const f of fs.readdirSync(path.join(root, 'src'), { recursive: true }).filter((x) => x.endsWith('.js') && !x.includes('gobar'))) {
  const t = src(f);
  if (!/addGobar\(/.test(t)) continue;
  for (const m of t.matchAll(/type:\s*'cakes'[^}]*/g)) {
    const y = /\by:\s*([-\d.]+)/.exec(m[0]);
    if (y && Number(y[1]) !== 0) fail(`${f}: a 'cakes' patch has y = ${y[1]} (must be the ground, 0)`);
    const cols = /cols:\s*(\d+)/.exec(m[0]), rows = /rows:\s*(\d+)/.exec(m[0]);
    if ((cols && cols[1] > 8) || (rows && rows[1] > 6)) fail(`${f}: a 'cakes' patch is bigger than 8 x 6`);
  }
  const gobarCalls = [...t.replace(/\/\/.*$/gm, '').matchAll(/addGobar\((?:[^;]|\n)*?;/g)].map((m) => m[0]).join('\n');
  if (/'wall_b'|'wall'/.test(gobarCalls) || (f === 'rideNooks.js' && /onWall\(/.test(t))) {
    if (f !== 'rideNooks.js') { fail(`${f}: wall patches float unless they hang on a real wall; only rideNooks.js builds one`); continue; }
    const m = /const wl = ([\d.]+) \+ ([\d.]+) \* rnd\(v, 1\), wh = ([\d.]+)/.exec(t);
    if (!m) { fail('rideNooks.js: cannot find the dung wall size'); continue; }
    const wl = Number(m[1]), wh = Number(m[3]);
    for (const um of t.matchAll(/onWall\(\s*(-?[\d.]+) \* flip,[^,]+,\s*([\d.]+),/g)) {
      for (const type of ['wall', 'wall_b']) if (!wallPatchFits(type, Number(um[2]), Number(um[1]), wl, wh)) fail(`rideNooks.js: ${type} patch at ${um[1]} m, scale ${um[2]} does not fit the smallest wall (${wl} x ${wh} m)`);
    }
    if (!/onWall\(/.test(t)) fail('rideNooks.js: wall patches are not placed through onWall()');
  }
}

// (5) hand-made cylinder cakes in the frontage kits
for (const f of ['armFrontage.js', 'mainRoadFrontage.js']) {
  const t = src(f), i = t.indexOf('gobar() {');
  if (i < 0) { fail(`${f}: gobar() not found`); continue; }
  const body = t.slice(i, t.indexOf('washing()', i));
  const cyls = [...body.matchAll(/place\(prep\(new THREE\.CylinderGeometry\(([\d.]+), ([\d.]+), ([\d.]+), \d+\)\), [^,]+, ([\d.]+), /g)];
  if (!cyls.length) fail(`${f}: no cake cylinders found in gobar()`);
  for (const [, rt, rb, h, y] of cyls) {
    if (Number(rt) * 2 > 0.28 || Number(rb) * 2 > 0.28) fail(`${f}: cake ${Number(rt) * 2} m across is oversize (max 0.28)`);
    if (Number(h) > CAKE.maxThick) fail(`${f}: cake ${h} m thick`);
    const layer = (Number(y) - Number(h) / 2) / Number(h);
    if (layer < -1e-6 || !near(layer, Math.round(layer), 1e-6) || layer > 1.001) fail(`${f}: cake at y ${y} (thickness ${h}) floats: not resting on the ground or one cake`);
  }
  if (/CylinderGeometry\(0\.17, 0\.17, 0\.05/.test(body)) fail(`${f}: the old 34 cm floating cakes are back`);
}

if (fails.length) { console.error('gobar-guard FAIL\n - ' + fails.join('\n - ')); process.exit(1); }
console.log('gobar-guard OK: cakes lie on the ground or hang on a wall that holds them, and none is oversize');
