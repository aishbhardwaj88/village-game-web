import { stepGait } from './livestockGait.js';
import { buzz } from './groundFeel.js';
import * as THREE from 'three';
import { batchLiveMesh } from './placeBatch.js';
import { DOG_FOOTPRINT_RADIUS } from './animals.js';
import { realAnimalMesh } from './realAnimals.js';
import { createDogFollow, dogPose, putDog, DOG } from './dogFollow.js'; // 5 Dec (Q10): follow logic + gaits, run by tools/dog-follow-sim.mjs
import { getTiledMaterial } from './materials.js';
import { mapRoadLines } from './mapRoads.js';
import { batchLateGroup } from './placeBatch.js';
import { settlingReleased, lazyDue } from './standOn.js';
import { resolveMove } from './movement.js';

/**
 * More things that happen to the cyclist (docs/VILLAGE_VOCABULARY.md section 8):
 *   speed breakers - unmarked-ish raised concrete strips across the main road; riding over one gives the bicycle a small
 *                    jolt (the bike and rider hop and settle). On foot you step over them. Pure visual, no collider.
 *   dog            - a pariah dog loafing by the council lane. Ride past it twice (come within 6 m, go beyond 14 m, twice)
 *                    and it gets up and trots after you, keeping a few metres behind, until you leave it more than 70 m
 *                    behind or it has followed for 45 s, then it trots home and lies down again. Moves through
 *                    src/movement.js's resolveMove() like every other moving body in the game (CLAUDE.md / BACKLOG.md
 *                    A0: "no routine sets position directly without a collision check") — it used to write dog.x/dog.z
 *                    straight from its target-seeking velocity with no wall check at all, so it could trot straight
 *                    through a building wall on its way to or from the player.
 *
 * Sites hang off the real road centrelines (src/mapRoads.js) by road name + segment + fraction, so a map change moves them.
 * Draw calls (2): one concrete strip merge (library 'concrete', vertex colour bands) + one dog InstancedMesh (shared
 * animals.js hide material). Driven from the scene's render callback, chained, so main.js needs only the one call.
 */

const BREAKERS = [
  { road: 'main_road', seg: 1, t: 0.4 },
  { road: 'main_road', seg: 5, t: 0.6 },
  { road: 'highway', seg: 2, t: 0.5 },
];
const DOG_HOME = { road: 'Council lane', seg: 0, t: 0.5, lat: 2.4 };

function roadFrame(name, seg, t) {
  const line = mapRoadLines().find((l) => l.id === name || l.id.endsWith(`_${name}`));
  if (!line) return null;
  const s = Math.min(seg, line.pts.length - 2);
  const [ax, az] = line.pts[s], [bx, bz] = line.pts[s + 1];
  const L = Math.hypot(bx - ax, bz - az) || 1;
  const dx = (bx - ax) / L, dz = (bz - az) / L;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx, dz, nx: -dz, nz: dx, hw: line.w / 2 };
}

function paint(geo, color) {
  const col = new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

/** a low rounded hump across the road: 0.45 m wide, 8 cm high, faded black and white bands along its length */
function breakerGeometry(site, hw, index) {
  const len = hw * 2 - 0.4, bands = Math.max(6, Math.round(len / 0.5));
  const parts = [];
  for (let i = 0; i < bands; i++) {
    const w = len / bands;
    const g = new THREE.CylinderGeometry(0.2, 0.26, 0.085, 8, 1, false, 0, Math.PI * 2).toNonIndexed();
    g.scale(1, 1, 1);
    // flatten the round cylinder into a hump 0.5 wide by band width: scale x/z, cylinder axis up
    g.scale(0.9, 1, w / 0.45);
    g.translate(0, 0.042, -len / 2 + w * (i + 0.5));
    const wear = 0.9 + 0.1 * Math.sin(index * 5.1 + i * 2.3);
    paint(g, new THREE.Color(i % 2 ? 0x8a8780 : 0x24231f).multiplyScalar(wear));
    parts.push(g);
  }
  let pos = 0;
  for (const g of parts) pos += g.attributes.position.count;
  const merged = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'color']) {
    const arr = new Float32Array(pos * (k === 'uv' ? 2 : 3));
    let o = 0;
    for (const g of parts) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    merged.setAttribute(k, new THREE.BufferAttribute(arr, k === 'uv' ? 2 : 3));
  }
  // rotate so the strip runs across the road: local z is the strip's length; the road normal is (nx, nz)
  merged.rotateY(Math.atan2(site.nx, site.nz));
  merged.translate(site.x, 0, site.z);
  return merged;
}

export function createCyclistEvents(scene, { getPlayer, isOnCycle }) {
  const group = new THREE.Group(); group.name = 'cyclist_events';
  scene.add(group);
  batchLateGroup(group, group.name); // code-built tiled meshes join the shared per-material batches (src/placeBatch.js)
  const info = { breakers: 0, jolts: 0, dogState: 'sleep', passes: 0 };
  if (typeof window !== 'undefined') window.__cyclistEvents = info;

  let built = false, frames = 0, last = 0, elapsed = 0;
  const sites = [];
  let dogMesh = null, holder = null, follower = null, ox = NaN, oz = NaN, ohx = 0, ohz = 1, ospd = 0;
  const owner = { x: 0, z: 0, hx: 0, hz: 1, speed: 0 }, pose = {};
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
  const dog = { x: 0, z: 0, hx: 0, hz: 0, yaw: 0, state: 'sleep', near: false, passes: 0, followT: 0 };
  let jolt = { t: 99, amp: 0 };

  function build() {
    const geos = [];
    BREAKERS.forEach((b, i) => {
      const f = roadFrame(b.road, b.seg, b.t);
      if (!f) return;
      geos.push(breakerGeometry(f, f.hw, i));
      sites.push({ x: f.x, z: f.z, dx: f.dx, dz: f.dz, nx: f.nx, nz: f.nz, hw: f.hw, prev: null });
    });
    info.breakers = sites.length; info.sites = sites; // sites/dog/mainPts: read by headless ride checks
    info.mainPts = (mapRoadLines().find((l) => l.id === 'main_road') || {}).pts;
    if (geos.length) {
      let total = 0;
      for (const g of geos) total += g.attributes.position.count;
      const merged = new THREE.BufferGeometry();
      for (const k of ['position', 'normal', 'uv', 'color']) {
        const arr = new Float32Array(total * (k === 'uv' ? 2 : 3));
        let o = 0;
        for (const g of geos) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
        merged.setAttribute(k, new THREE.BufferAttribute(arr, k === 'uv' ? 2 : 3));
      }
      const mesh = new THREE.Mesh(merged, getTiledMaterial('concrete', { repeatX: 1, repeatY: 1, roughness: 1, vertexColors: true }));
      mesh.name = 'speed_breakers'; mesh.receiveShadow = true; mesh.castShadow = false;
      group.add(mesh);
    }
    const hf = roadFrame(DOG_HOME.road, DOG_HOME.seg, DOG_HOME.t);
    if (hf) {
      dog.hx = dog.x = hf.x + hf.nx * DOG_HOME.lat; dog.hz = dog.z = hf.z + hf.nz * DOG_HOME.lat;
      dog.yaw = Math.atan2(hf.dx, hf.dz);
      dogMesh = realAnimalMesh('dog', 1, { name: 'cyclist_events_dog', tintBlend: 0.5, gait: true }); // row 61: legs step // 5 Dec: the real dog scan
      dogMesh.name = 'cyclist_events_dog';
      dogMesh.setColorAt(0, _c.setHex(0xb08a5c));
      dogMesh.frustumCulled = false;
      group.add(dogMesh); batchLiveMesh(dogMesh);
      follower = createDogFollow({ pos: dog, yaw: dog.yaw, rear: DOG.REAR, scale: 2, move: (p, dx, dz) => resolveMove(p, dx, dz, DOG_FOOTPRINT_RADIUS) });
    }
  }

  function stepJolt(dt, player) {
    if (!holder) holder = player.getObjectByName('player_cycle');
    if (!holder) return;
    jolt.t += dt;
    holder.position.y = jolt.t < 1.2 ? jolt.amp * Math.abs(Math.sin(jolt.t * 15)) * Math.exp(-jolt.t * 4.5) : 0;
  }

  function animate(dt) {
    elapsed += dt;
    const player = getPlayer();
    if (!player) return;
    const px = player.position.x, pz = player.position.z, riding = isOnCycle();
    stepJolt(dt, player);
    if (riding) {
      for (const s of sites) {
        const rx = px - s.x, rz = pz - s.z;
        const along = rx * s.dx + rz * s.dz, lat = rx * s.nx + rz * s.nz;
        if (Math.abs(lat) < s.hw && Math.abs(along) < 4) {
          if (s.prev !== null && Math.sign(s.prev) !== Math.sign(along) && Math.abs(along) < 1.5) {
            jolt = { t: 0, amp: 0.1 }; info.jolts++; buzz(25); // 7 Dec: short phone buzz over the breaker (src/groundFeel.js: touch only, not when muted)
          }
          s.prev = along;
        } else s.prev = null;
      }
    }

    if (!dogMesh) return;
    // the owner as the follower sees it: heading from where the cycle really goes, planar speed (smoothed)
    if (dt > 0) {
      const vx = Number.isFinite(ox) ? (px - ox) / dt : 0, vz = Number.isFinite(oz) ? (pz - oz) / dt : 0, sp = Math.hypot(vx, vz);
      if (sp > 1.0) { const k = 1 - Math.exp(-10 * dt); ohx += (vx / sp - ohx) * k; ohz += (vz / sp - ohz) * k; const n = Math.hypot(ohx, ohz) || 1; ohx /= n; ohz /= n; }
      ospd += (Math.min(sp, 14) - ospd) * (1 - Math.exp(-12 * dt)); ox = px; oz = pz;
    }
    owner.x = px; owner.z = pz; owner.hx = ohx; owner.hz = ohz; owner.speed = ospd < 0.05 ? 0 : ospd;
    const dHome = Math.hypot(px - dog.hx, pz - dog.hz), dPlayer = Math.hypot(px - dog.x, pz - dog.z);
    if (dog.state === 'sleep') {
      if (riding) {
        if (dHome < 6 && !dog.near) { dog.near = true; }
        else if (dHome > 14 && dog.near) { dog.near = false; dog.passes++; info.passes = dog.passes; if (dog.passes >= 2) { dog.state = 'follow'; dog.followT = 0; follower.speed = 0; follower.sit = 0; follower.pant = 0; } }
      }
    } else if (dog.state === 'follow') {
      dog.followT += dt;
      if (dPlayer > 70 || dog.followT > 45) { dog.state = 'home'; }
      else { follower.step(dt, owner); dog.yaw = follower.yaw; }
    } else if (dog.state === 'home') {
      if (follower.goTo(dt, dog.hx, dog.hz, 3.5)) { dog.state = 'sleep'; dog.passes = 0; dog.near = false; follower.speed = 0; follower.sit = 0; follower.pant = 0; }
      dog.yaw = follower.yaw;
    }
    putDog('dog:chase', 'animal', follower, 0.8, dog.state === 'follow'); // r 0.4: the real body is ~0.5 m wide x 1.1 m long; the hero's guard skips it while it follows, every other vehicle yields
    info.dogState = dog.state; info.dog = dog; info.follower = follower;
    if (dog.state === 'sleep') Object.assign(pose, { bob: 0, pitch: 0, roll: 0, sit: 0, pantAmp: 0 });
    else dogPose(follower, elapsed, pose);
    // the scan is one rigid mesh: the gait shows as body bob, pitch rock and lean (leg articulation needs a skinned dog; not done)
    const S = DOG.SCALE, lie = dog.state === 'sleep' ? 0.62 : 1, sit = pose.sit || 0;
    _e.set(pose.pitch * 1.0 - 0.5 * sit, dog.yaw, pose.roll || 0); _q.setFromEuler(_e);
    _p.set(dog.x, (pose.bob || 0) * 2.2 * S * 2 - 0.1 * sit * S * 2, dog.z);
    _s.set(S, S * (lie + 0.025 * (pose.pantAmp || 0)), S);
    dogMesh.setMatrixAt(0, _m.compose(_p, _q, _s));
    dogMesh.instanceMatrix.needsUpdate = true;
    // row 61 (8 Dec): the legs step with the distance the dog really covers (and when it turns); asleep = still
    const dg = dog.gait || (dog.gait = { gp: 0, ga: 0, px: dog.x, pz: dog.z, pr: dog.yaw });
    const dd = Math.hypot(dog.x - dg.px, dog.z - dg.pz), tr = Math.atan2(Math.sin(dog.yaw - dg.pr), Math.cos(dog.yaw - dg.pr)); dg.px = dog.x; dg.pz = dog.z; dg.pr = dog.yaw;
    const awake = dog.state !== 'sleep' && dd < 3; // a teleport is not a stride
    stepGait(dg, awake ? dd : 0, awake && dd > 1e-5, dt, S, dogMesh.userData.gait.legLen, awake ? tr : 0);
    dogMesh.userData.gait.attr.array[0] = dg.gp; dogMesh.userData.gait.attr.array[1] = dg.ga; dogMesh.userData.gait.attr.needsUpdate = true;
  }

  const prev = scene.onBeforeRender;
  scene.onBeforeRender = function (...args) {
    if (prev) prev.apply(this, args);
    if (settlingReleased()) frames++; // load time: lazy builds wait for the opening view (docs/perf-2026-11-08.md)
    if (!built && lazyDue(frames, 40)) { built = true; build(); }
    const now = performance.now() / 1000;
    const dt = Math.min(0.1, last ? now - last : 0); last = now;
    if (built) animate(dt);
  };
  return { group };
}
