/**
 * 8 Dec (bug bash row 34): THE CHOWKIDAR AT THE MAIN GATE. One watchman (public/assets/models/chowkidar.glb, the hero; never modified) sits on a Poly Haven
 * plastic monobloc chair (public/assets/props_ph, CC0) just outside the east / west pillar of the welcome gate, facing the incoming highway. Always there:
 * no routine, no walking, no day / night schedule, not in any crowd, walker or roaming list.
 *
 * Seated pose (no sit clip exists in his file; the rig is a standard Mixamo skeleton, so it is posed in code): the idle clip is kept for the torso (breathing,
 * sway), minus the leg / hip-position / arm tracks. Once, from the idle pose: both thighs are turned (world space, same method as src/staticPeople.js bakePoses)
 * level along his facing, both shins straight down, feet flat, upper arms down and forearms resting forward on the thighs; the body is lowered so the seat
 * surface (hip joint minus 9 cm) meets the chair seat. A head glance (random every 5-11 s, and towards the player inside 12 m) is added on top of the clip.
 * Greeting: gesture_wave (a raised-hand wave; his file has no namaste clip) plus a toast with the English line larger and the Hindi beneath (src/freeRoam.js),
 * once when the player (walking, cycling or on the tractor) is inside GREET_RADIUS of the chair and moving into the village; 20 s cooldown.
 * Collider: three world boxes (back / lap / knees) as one tagged invisible mesh (src/collision.js colliderBoxes); the lane between the pillars is untouched.
 * Cost: nothing is updated beyond 60 m, hidden beyond 160 m; one skinned mesh + one chair mesh.
 */
import * as THREE from 'three';
import { getGLTFLoader } from './loaders.js';
import { applyCharLight, flatFaceLight } from './characterLight.js';
import { chowkidarSpot, chowkidarBoxes, CHAIR_FILE, CHAIR_DIR, CHAR_FILE, SEAT_TOP, GREET_RADIUS, GREET_COOLDOWN, GREETING } from './chowkidarSpot.js';

export const CHOWKIDAR = { id: 'chowkidar', seated: true, schedule: null, walks: false }; // read by tools/chowkidar-check.mjs
const HEIGHT = 1.7; // metres (src/peopleGallery.js)
const STRIP_COMMON = /(UpLeg|Leg|Foot|ToeBase|Toe_End)\.|Hips\.position/;
const STRIP_IDLE = new RegExp(STRIP_COMMON.source + '|(Arm|ForeArm|Hand\\w*)\\.');
const STRIP_WAVE = new RegExp(STRIP_COMMON.source + '|LeftArm\\.|LeftForeArm\\.|LeftHand\\w*\\.'); // the right arm keeps the wave
let made = false;

const sub = (clip, re, name) => { const c = clip.clone(); c.name = name; c.tracks = c.tracks.filter((t) => !re.test(t.name)); c.resetDuration(); return c; };

export function createChowkidarGate(scene, { getPlayerPos, groundAt = () => 0, toast = () => {}, canGreet = () => true, onBuilt = () => {} } = {}) {
  if (made) return null; // single instance
  const spot = chowkidarSpot();
  if (!spot) return null;
  made = true;
  const group = new THREE.Group(); group.name = 'chowkidar_gate';
  const gy = groundAt(spot.x, spot.z, 0) || 0;
  group.position.set(spot.x, gy, spot.z); group.rotation.y = spot.yaw;
  group.userData = { chowkidar: true, seated: true, noAutoCollider: true };
  group.visible = false; // until the models are in
  scene.add(group);

  // collision: three world boxes on one tagged invisible mesh (no auto collider on the visuals, so nothing is counted twice)
  const colMesh = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), new THREE.MeshBasicMaterial({ visible: false }));
  colMesh.name = 'chowkidar_collider'; colMesh.userData.colliderBoxes = chowkidarBoxes(spot); colMesh.userData.noAutoCollider = true; colMesh.position.set(spot.x, gy, spot.z);
  scene.add(colMesh);

  const S = { mixer: null, wave: null, idle: null, head: null, headBase: null, headAnimated: false, glance: 0, glanceTo: 0, glanceCur: 0, nextGlance: 4, cool: 0, prev: null, hasRig: false, near: false };
  const out = { group, spot, state: S, update, dispose: () => {} };
  const loader = getGLTFLoader();

  Promise.all([loader.loadAsync(`assets/models/${CHAR_FILE}.glb`), loader.loadAsync(`${CHAIR_DIR}${CHAIR_FILE}.glb`).catch(() => null)]).then(([gm, gc]) => {
    // chair: faces +z (backrest at -z), seat top SEAT_TOP, centred on the group origin
    if (gc) {
      const chair = gc.scene; chair.name = 'chowkidar_chair';
      chair.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.noAutoCollider = true; } });
      group.add(chair);
    }
    const model = gm.scene; model.name = 'chowkidar_model';
    model.traverse((o) => { if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; o.userData.noAutoCollider = true; } if (o.isMesh && o.material) [].concat(o.material).forEach(applyCharLight); });
    flatFaceLight(model, `${CHAR_FILE}.glb`);
    const holder = new THREE.Group(); holder.add(model); group.add(holder); // holder carries the seat drop, model carries the height scale
    model.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(model), k = HEIGHT / Math.max(0.5, bb.max.y - bb.min.y); model.scale.setScalar(k); model.position.y -= (bb.min.y - gy) * k;
    group.updateMatrixWorld(true);

    const bone = (n) => { let b = null; model.traverse((o) => { if (!b && o.isBone && o.name.endsWith(n)) b = o; }); return b; };
    const idleSrc = gm.animations.find((c) => /idle/i.test(c.name)), waveSrc = gm.animations.find((c) => /wave/i.test(c.name));
    S.mixer = new THREE.AnimationMixer(model);
    if (idleSrc) { const ic = sub(idleSrc, STRIP_IDLE, 'idle_seated'); S.idle = S.mixer.clipAction(ic); S.idle.play(); S.idle.time = 0; S.headAnimated = ic.tracks.some((t) => /Head\.|Neck\./.test(t.name)); }
    S.mixer.update(0); group.updateMatrixWorld(true);

    // ---- seated pose (world-space turns, from the idle pose) ----
    const hips = bone('Hips'), lf = bone('LeftFoot'), lt = bone('LeftToeBase');
    if (hips && lf && lt) {
      const wp = (b) => b.getWorldPosition(new THREE.Vector3());
      const upY = new THREE.Vector3(0, 1, 0), gz = new THREE.Vector3(0, 0, 1).applyAxisAngle(upY, group.rotation.y); // the chair's facing in the world
      let fwd = wp(lt).sub(wp(lf)); fwd.y = 0; fwd.normalize();
      if (fwd.dot(gz) < 0) { model.rotation.y += Math.PI; group.updateMatrixWorld(true); fwd = wp(lt).sub(wp(lf)); fwd.y = 0; fwd.normalize(); } // a rest pose facing the other way is turned to face the chair's front
      const left = new THREE.Vector3().crossVectors(upY, fwd); // his left (world)
      const turn = (b, child, target) => {
        const dir = wp(child).sub(wp(b)).normalize(), dq = new THREE.Quaternion().setFromUnitVectors(dir, target.clone().normalize());
        const wq = b.getWorldQuaternion(new THREE.Quaternion()).premultiply(dq), pq = b.parent.getWorldQuaternion(new THREE.Quaternion());
        b.quaternion.copy(pq.invert().multiply(wq)); group.updateMatrixWorld(true);
      };
      const down = new THREE.Vector3(0, -1, 0), toeDir = fwd.clone().multiplyScalar(0.94).add(new THREE.Vector3(0, -0.34, 0));
      for (const side of ['Left', 'Right']) {
        const up = bone(`${side}UpLeg`), leg = bone(`${side}Leg`), foot = bone(`${side}Foot`), toe = bone(`${side}ToeBase`);
        if (up && leg && foot) { turn(up, leg, fwd); turn(leg, foot, down); if (toe) turn(foot, toe, toeDir); }
        const arm = bone(`${side}Arm`), fore = bone(`${side}ForeArm`), hand = bone(`${side}Hand`);
        if (arm && fore && hand) { const inward = left.clone().multiplyScalar(side === 'Left' ? -1 : 1); turn(arm, fore, new THREE.Vector3(0, -1, 0).addScaledVector(inward, 0.12).addScaledVector(fwd, 0.18)); turn(fore, hand, fwd.clone().addScaledVector(inward, 0.12).add(new THREE.Vector3(0, -0.2, 0))); }
      }
      const seat = wp(hips).y - gy - 0.09; // seat surface under the pelvis, in group space (group y = ground)
      holder.position.y = SEAT_TOP - seat; holder.position.z = 0.03; group.updateMatrixWorld(true);
      S.hasRig = true;
    }
    S.head = bone('Head'); if (S.head) S.headBase = S.head.quaternion.clone();
    if (waveSrc) { // after the pose is set: the right arm's saved original state is the seated arm
      S.wave = S.mixer.clipAction(sub(waveSrc, STRIP_WAVE, 'wave_seated')); S.wave.setLoop(THREE.LoopOnce, 1); S.wave.clampWhenFinished = true; S.wave.setEffectiveWeight(0);
      S.mixer.addEventListener('finished', (e) => { if (e.action === S.wave) S.wave.fadeOut(0.5); });
    }
    group.userData.seatedPose = S.hasRig; group.userData.hasWave = !!S.wave;
    group.visible = true; made = true;
    onBuilt(group); // main: requestColliderRebuild + compileLate
  }).catch((e) => { console.warn('chowkidar did not build', e); });

  const q = new THREE.Quaternion(), ax = new THREE.Vector3(0, 1, 0);
  function update(dt) {
    const p = getPlayerPos ? getPlayerPos() : null; if (!p) return;
    const dx = p.x - spot.x, dz = p.z - spot.z, d = Math.hypot(dx, dz);
    group.visible = d < 160;
    S.cool = Math.max(0, S.cool - dt);
    // heading into the village: moving along the village direction (away from the highway)
    let into = false;
    if (S.prev && dt > 0) {
      const vx = (p.x - S.prev.x) / dt, vz = (p.z - S.prev.z) / dt, sp = Math.hypot(vx, vz);
      into = sp > 0.3 && sp < 40 && (vx * spot.village[0] + vz * spot.village[1]) / sp > 0.3;
    }
    S.prev = { x: p.x, z: p.z };
    if (d > 60 || !group.visible || !S.mixer) return;
    if (into && d <= GREET_RADIUS && S.cool <= 0 && S.wave && canGreet()) {
      S.cool = GREET_COOLDOWN;
      S.wave.reset(); S.wave.setEffectiveTimeScale(1); S.wave.setLoop(THREE.LoopOnce, 1); S.wave.clampWhenFinished = true; S.wave.fadeIn(0.3).play();
      toast(GREETING.en, GREETING.hi, 4200);
      S.glanceTo = 0; S.nextGlance = 6;
    }
    S.mixer.update(dt);
    if (S.head && S.hasRig) { // head glance on top of the clip
      S.nextGlance -= dt;
      if (d < 12) { // look at the player (yaw relative to his facing, clamped)
        const rel = Math.atan2(dx, dz) - group.rotation.y, a = Math.atan2(Math.sin(rel), Math.cos(rel)); S.glanceTo = THREE.MathUtils.clamp(a, -1.0, 1.0) * 0.6;
      } else if (S.nextGlance <= 0) { S.glanceTo = S.glanceTo === 0 ? (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.4) : 0; S.nextGlance = S.glanceTo === 0 ? 5 + Math.random() * 6 : 1.4 + Math.random() * 1.4; }
      S.glanceCur += (S.glanceTo - S.glanceCur) * (1 - Math.exp(-3 * dt));
      if (!S.headAnimated) S.head.quaternion.copy(S.headBase);
      q.setFromAxisAngle(ax, S.glanceCur); S.head.quaternion.multiply(q);
    }
  }
  return out;
}
