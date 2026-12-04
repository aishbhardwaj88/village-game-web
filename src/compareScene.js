/**
 * 25 Nov: ?compare=tvuncle review scene. TV Uncle on the highway beside the Welcome gate, 2 m apart in
 * parallel lanes, both in idle until a button on the bottom bar picks a clip (played on BOTH at once, looping).
 * Walk and Swagger really walk a 4 m path back and forth (speed per clip = its measured stance-foot speed, 0.90-0.93 m/s, so the feet do not slide; ~0.4 s eased turns at the ends).
 * The player starts on foot ~5 m away, slightly to the side; the player body is hidden and the camera may come in to 1 m.
 * 25 Nov: Parlour Didi (public/assets/models/parlour_didi.glb, loaded only here) stands 2 m left of HD in the two-shot, idle only, with a Face Didi button.
 * 25 Nov: Gossip Aunty (tvaunty.glb, loaded only here) stands 2 m left of Didi: idle / walk (in place) / call / laugh / greet / Look, Face Aunty button; the All two-shot frames all four.
 * 26 Nov: Milkman (milkman.glb, loaded only here) stands 2 m right of TV Uncle: idle / walk (in place) / run / laugh / wave / jump, Face Milkman button.
 * 26 Nov: Cyber boy (cyberboy.glb, loaded only here, round wire glasses on his Head bone) stands 2 m right of Milkman: same clips, Face Cyber boy button. Wave = standing wave (the raw Tripo clip is a squat).
 * 26 Nov: Kirana (shopkeeper, kirana.glb, 1.65 m) stands 2 m right of the Halwai: same clips, Face Kirana button.
 * 26 Nov: Halwai (sweet maker, halwai.glb, 1.6 m, very fat) stands 2 m right of the Darzi: same clips, Face Halwai button.
 * 26 Nov: Darzi (tailor, darzi.glb, loaded only here; glasses, tape measure and wrist cord added after Tripo) stands 2 m right of Cyber boy: same clips, Face Darzi button.
 * 26 Nov: Pehelwan (wrestler, pehelwan.glb, 1.88 m = 6 ft 2, the tallest man in the village) stands 2 m right of the Kirana, then Kulfiwala (kulfiwala.glb, 1.70 m): same clips, Face Pehelwan / Face Kulfiwala buttons.
 * 26 Nov: Sabziwala (vegetable seller, sabziwala.glb, 1.70 m) and Nai (barber, nai.glb, 1.72 m) stand 2 m right of the Kulfiwala: same clips, Face Sabziwala / Face Nai buttons. The 13-actor row is centred on order 6.
 * 26 Nov: Rascal (thief.glb, 1.68 m, jute sack on the right shoulder; the label never says thief) stands 2 m right of Nai: same clips, Face Rascal button. The 14-actor row is centred on order 7.5 (Rascal stood against the Gupta store at 6.5).
 * 2 Dec: second row = the VARIANTS of the two base characters (driverbase.glb, riderbase.glb, src/charVariants.js): 7 drivers + 5 riders in one row 4 m nearer the viewer.
 *   Buttons Drivers / Riders show only that group (row 1 hidden) and frame it; Sit/Drive cycles sit, drive (hands on a handlebar), pedal. All = the original 16, unchanged.
 * Labels hide when the camera is within 2 m. Face Uncle button: eye-level face view (A/D orbit, W/S zoom, Esc leaves). Review only: nothing here runs in normal play.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { reviewPlay, reviewPlayOne, reviewUnpin, setPostAnim } from './characterAnim.js';
import { createVehicles, updateVehicles, seatActor, fitRider, measureContact, bakeRider, attachBaked, VEHICLES, placePedals as placePedalsH } from './compareVehicles.js';
import { applyVariant, DRIVER_VARIANTS, RIDER_VARIANTS, SEAT_VARIANTS } from './charVariants.js';
import { applyWoman, womanSpec, WOMAN_FILES } from './womenBystanders.js';
import { applyKid, kidSpec, KID_FILES } from './kidsBystanders.js';
import { applyMan, manSpec, MAN_FILES } from './menBystanders.js';
import { createHeroes, updateHeroes, createSeatTest, seatPose, bonesOf as heroBones, HERO_DEFS } from './compareHeroes.js';
// 3 Dec: 'Heroes & pets' (man, woman, thief, dog, cat, cow at real size, walking in place) and 'Hero seat' (hero man / woman posed on the bicycle and the motorbike) views: src/compareHeroes.js
// 3 Dec: Men button: the two men bystander bases in 6 looks (pool slots 0-5: m35, m55 alternating)
const MEN_VARIANTS = Array.from({ length: 6 }, (_, i) => { const base = i % 2 ? 'm55' : 'm35'; return { id: `m${i}`, label: `MAN ${base === 'm55' ? '55' : '35'} #${i}`, file: MAN_FILES[base].file, h: MAN_FILES[base].h, man: manSpec(i, base) }; });
// 3 Dec: Kids button: the two child bystander bases in 6 looks (pool slots 0-5: girl, boy alternating)
const KIDS_VARIANTS = Array.from({ length: 6 }, (_, i) => { const kind = i % 2 ? 'boy' : 'girl'; return { id: `k${i}`, label: `${kind === 'boy' ? 'BOY 10' : 'GIRL 8'} #${i}`, file: KID_FILES[kind].file, h: KID_FILES[kind].h, kid: kidSpec(i, kind) }; });
// 2 Dec: Women button: the two women bystander bases (bys_w35 / bys_w50) in 8 looks, the same looks the village pool uses (pool slots 0-7)
const WOMEN_VARIANTS = Array.from({ length: 8 }, (_, i) => { const base = i % 2 ? 'w50' : 'w35'; return { id: `w${i}`, label: `WOMAN ${base === 'w50' ? '50' : '35'} #${i}`, file: WOMAN_FILES[base].file, h: WOMAN_FILES[base].h, woman: womanSpec(i, base) }; });

const LANE_X = [606, 610], LANE_Z = { sm: -125.5, didi: -121.5, aunty: -119.5, daughter: -117.5, milkman: -115.5, cyber: -113.5, darzi: -111.5, halwai: -109.5, kirana: -107.5, pehelwan: -105.5, kulfiwala: -103.5, sabziwala: -101.5, nai: -99.5, rascal: -97.5, bystander: -95.5, chowkidar: -93.5 }, CENTRE = { x: 608, z: -124.5 }; // 4 m path along the highway, lanes 2 m apart
const VIEWER = { x: 604.2, z: -120.6 }; // ~5.4 m from the middle, to the side
// 25 Nov: ground speed that makes each clip's planted foot stand still on the ground (no sliding), MEASURED from the clips (tools: foot bone
// speed relative to the hips while the foot is within 4 cm of its lowest point, at the in-game model scale; both clips are in-place).
// Same idea as walkRef in src/characterAnim.js. Review clips play at 1x, so speed = stride length / cycle time.
const STRIDE = { aunty: { walk: 0.546, walk_plain: 0.546 }, sm: { walk: 0.914, gesture_swagger: 0.934 } }; // m/s
const TURN_K = 9; // yaw closes ~96% of a half turn in 0.35 s (smooth ease-out, about 0.4 s for 180 degrees)
const CLIPS = [['Idle', 'idle'], ['Walk', 'walk'], ['Walk plain', 'walk_plain'], ['Swagger', 'gesture_swagger'], ['Laugh', 'gesture_laugh'], ['Wave', 'gesture_wave'], ['Call', 'gesture_call'], ['Greet', 'gesture_greet'], ['Run', 'run'], ['Cheer', 'gesture_cheer'], ['Jump', 'gesture_jump'], ['Look', 'gesture_lookaround'], ['All', 'both'], ['Face Daughter', 'face_daughter'], ['Face Aunty', 'face_aunty'], ['Face Didi', 'face_didi'], ['Face Uncle', 'face_sm'], ['Face Milkman', 'face_milkman'], ['Face Cyber boy', 'face_cyber'], ['Face Darzi', 'face_darzi'], ['Face Halwai', 'face_halwai'], ['Face Kirana', 'face_kirana'], ['Face Pehelwan', 'face_pehelwan'], ['Face Kulfiwala', 'face_kulfiwala'], ['Face Sabziwala', 'face_sabziwala'], ['Face Nai', 'face_nai'], ['Face Rascal', 'face_rascal'], ['Face Bystander', 'face_bystander'], ['Face Chowkidar', 'face_chowkidar'], ['Drivers', 'view_drivers'], ['Heroes & pets', 'view_heroes'], ['Hero seat', 'view_heroseat'], ['Women', 'view_women'], ['Kids', 'view_kids'], ['Men', 'view_men'], ['Riders', 'view_riders'], ['Sit/Drive', 'sitdrive'], ['Vehicles', 'view_vehicles'], ['Baked riders', 'view_baked'], ['Face Auto', 'face_veh_auto'], ['Face Tractor', 'face_veh_tractor'], ['Face Bike', 'face_veh_bike'], ['Face Cycle', 'face_veh_cycle'], ['Face Cart', 'face_veh_cart'], ['Studio light', 'studio']];
// face view: camera at eye level on his face; A/D or arrows orbit, W/S zoom, Escape (or any other button) leaves
const BOTH_ORBIT = -0.2; // 26 Nov: the straight-on two-shot of the 13-actor row puts the camera against the Gupta store wall (half the frame black); 0.2 rad round to the other side shows the whole row, Nai beside the store
const ROW_SHIFT = 6; // 26 Nov: 16-actor row (Bystander, Chowkidar added 27 Nov) slid 6 m toward TV Aunty so Nai and Rascal stand clear of the Gupta store stall (camera aims at the mean head position, so it follows)
const VALL_HALF = 17.3, VALL_SHIFT = 1.1, VALL_DIST = 15, VFACE_START = 3.2, VRANGE = [1.2, 60], VEH_DEPTH = -6; // 2 Dec: vehicles view
const FACE_DIST = [0.5, 2], FACE_START = 0.9, BOTH_DIST = 7.2, BOTH_GAP = 2, BOTH_RANGE = [0.6, 45], ORBIT_RATE = 0.6, ZOOM_RATE = 0.8;

function label(text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = 'rgba(0,0,0,.65)'; g.fillRect(0, 0, 512, 128);
  g.fillStyle = '#fff'; g.font = '700 64px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; const tw = g.measureText(text).width; if (tw > 480) g.font = `700 ${Math.floor(64 * 480 / tw)}px system-ui`; g.fillText(text, 256, 66);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }));
  sp.scale.set(1.0, 0.25, 1); sp.position.y = 2.1; sp.renderOrder = 999;
  return sp;
}

function bar(onPick) {
  const ui = document.createElement('div');
  ui.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:99999;display:flex;gap:7px;align-items:center;flex-wrap:wrap;justify-content:center;max-width:96vw;font:600 15px system-ui;background:rgba(0,0,0,.6);color:#fff;padding:10px 14px;border-radius:12px';
  const buttons = [];
  const mark = (id) => buttons.forEach(([b, i]) => { if (i !== 'studio') b.style.background = i === id ? '#f5c542' : '#fff'; });
  for (const [text, id] of CLIPS) {
    const b = document.createElement('button'); b.textContent = text;
    b.style.cssText = 'font:600 15px system-ui;padding:7px 11px;border-radius:8px;border:0;cursor:pointer';
    for (const ev of ['pointerdown', 'mousedown', 'click']) b.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'click') { const r = onPick(id); if (id === 'studio') b.style.background = r ? '#7ad7f0' : '#fff'; else { if (id === 'sitdrive' && r) b.textContent = r; mark(id); } } });
    buttons.push([b, id]); ui.appendChild(b);
  }
  document.body.appendChild(ui); mark('idle');
  return mark;
}

export function setupCompare({ scene, camera, camRig, player, renderer, assetSlots, groundAt }) {
  // player on foot, body hidden, camera free to come in to 1 m, looking at the pair
  player.position.set(VIEWER.x, groundAt(VIEWER.x, VIEWER.z, 0), VIEWER.z);
  player.visible = false;
  camRig.minDistance = 1; camRig.distance = 1.2;
  camRig.yaw = Math.atan2(-(CENTRE.x - VIEWER.x), -(CENTRE.z - VIEWER.z));

  const actors = [];
  const ORDER = [['daughter', "AUNTY'S DAUGHTER", 'tvdaughter', 1.33], ['aunty', 'TV AUNTY', 'tvaunty', 1.6], ['didi', 'PARLOUR DIDI', 'parlour_didi', 1.7], ['sm', 'TV UNCLE', 'tvuncle_sm', 1.72], ['milkman', 'MILKMAN', 'milkman', 1.65], ['cyber', 'CYBER BOY', 'cyberboy', 1.7], ['darzi', 'DARZI', 'darzi', 1.6], ['halwai', 'HALWAI', 'halwai', 1.6], ['kirana', 'KIRANA', 'kirana', 1.65], ['pehelwan', 'PEHELWAN', 'pehelwan', 1.88], ['kulfiwala', 'KULFIWALA', 'kulfiwala', 1.7], ['sabziwala', 'SABZIWALA', 'sabziwala', 1.7], ['nai', 'NAI', 'nai', 1.72], ['rascal', 'RASCAL', 'thief', 1.68], ['bystander', 'BYSTANDER', 'bystander', 1.7], ['chowkidar', 'CHOWKIDAR', 'chowkidar', 1.7]]; // left to right in the line-up; Didi 2 m to the left of HD (idle only)
  for (const [key, side, file, hh] of ORDER) {
    const g = new THREE.Group();
    g.name = `gather_tvuncle_${key}`;
    const lbl = label(side); lbl.visible = false; scene.add(lbl);
    scene.add(g);
    assetSlots.register(`gather_tvuncle_${key}`, { file, dimensions: { w: 2.4, h: hh, d: 2.4 }, placements: [{ container: g, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }] });
    assetSlots.resolveOne(`gather_tvuncle_${key}`).catch(() => {});
    actors.push({ g, lbl, key, order: ORDER.findIndex((o) => o[0] === key), lane: LANE_Z[key], x: CENTRE.x, dir: 1, yaw: null, head: null });
  }
  // 2 Dec: variants row (loaded one after another so only one 4K texture is decoded at a time; every copy then shares the first one)
  const VROW = [...DRIVER_VARIANTS.map((v) => ['driver', v]), ...RIDER_VARIANTS.map((v) => ['rider', v]), ...SEAT_VARIANTS.map((v) => ['seat', v]), ...WOMEN_VARIANTS.map((v) => ['woman', v]), ...KIDS_VARIANTS.map((v) => ['kid', v]), ...MEN_VARIANTS.map((v) => ['man', v])], VGAP = 2.1, VDEPTH = 4;
  VROW.forEach(([kind, spec], i) => {
    const key = `${kind === 'driver' ? 'drv' : kind === 'seat' ? 'seat' : kind === 'woman' ? 'wom' : kind === 'kid' ? 'kid' : kind === 'man' ? 'man' : 'rdr'}_${spec.id}`, slot = `gather_tvuncle_${key}`, g = new THREE.Group(); g.name = slot; g.visible = false;
    const lbl = label(spec.label); lbl.visible = false; scene.add(lbl); scene.add(g);
    assetSlots.register(slot, { file: spec.file || (kind === 'seat' ? 'seatrider' : `${kind}base`), dimensions: { w: 2.4, h: spec.h || (kind === 'driver' ? 1.7 : 1.75), d: 2.4 }, placements: [{ container: g, position: new THREE.Vector3(0, 0, 0), rotationY: 0 }] });
    const a = { g, lbl, key, order: 100 + i, lane: CENTRE.z, x: CENTRE.x, dir: 1, yaw: null, head: null, row2: true, kind, vi: kind === 'man' ? i - (VROW.length - MEN_VARIANTS.length) : kind === 'kid' ? i - (VROW.length - KIDS_VARIANTS.length - MEN_VARIANTS.length) : kind === 'woman' ? i - (VROW.length - WOMEN_VARIANTS.length - KIDS_VARIANTS.length - MEN_VARIANTS.length) : i, vn: kind === 'man' ? MEN_VARIANTS.length : kind === 'kid' ? KIDS_VARIANTS.length : kind === 'woman' ? WOMEN_VARIANTS.length : VROW.length - SEAT_VARIANTS.length - WOMEN_VARIANTS.length - KIDS_VARIANTS.length - MEN_VARIANTS.length };
    actors.push(a);
    assetSlots.resolveOne(slot).catch(() => {}); a.spec = spec; a.slot = slot; // the model is picked up by the poll in update() as soon as it exists (the resolve promise is not relied on)
  });
  window.__compare = { heroApi: { get items() { return heroes; }, focus(id, y) { hFocus = id; hFocusY = y == null ? null : y; }, orbit(a) { orbit = a; }, dist(d) { dist = d; }, swap(b) { hSwap = !!b; }, speed(id, v) { const h = (heroes || []).find((q) => q.def.id === id); if (h) h.speed = v; }, get seat() { return seatTest; } }, get uncles() { return actors.map((a) => a.g); }, get vehicles() { return vitems; }, get vActors() { return actors.filter((a) => a.row2); },
    bakeVehicle(id) { const it = (vitems || []).find((q) => q.def.id === id), a = it && actors.find((q) => q.key === it.def.who); return it && a && a.vHips ? bakeRider(it.root, a.g) : null; }, // 3 Dec: traffic task 5 (tools/vehicle-bake.mjs)
    bakeActor(key) { const a = actors.find((q) => q.key === key); return a && a.acc ? bakeRider(a.g, a.g) : null; },
    freezeCrank(id, ang) { const it = (vitems || []).find((q) => q.def.id === id); if (it) it.freezeCrank = ang; },
    actorKeys() { return actors.map((a) => [a.key, !!a.acc, a.g.visible]); },
    contact() { return (vitems || []).map((it) => { const a = actors.find((q) => q.key === it.def.who); return a && a.g.visible ? measureContact(it, a.g) : { id: it.def.id, missing: true }; }); } }; // 2 Dec: contact-rule measurement (cm), read-only // read-only debug handle (compare mode only): uncle.getObjectByName(...).userData.charLOD.mixer
  let heroes = null, seatTest = null, hFocus = null, hFocusY = null, hSwap = false, vitems = null, baked = false, vFace = null, fitted = false, fitN = 0, clip = 'idle', face = 'both', orbit = BOTH_ORBIT, dist = BOTH_DIST; // starts in the eye-level two-shot
  setPostAnim(() => { // 2 Dec: after the mixers: IK hands onto the grips, feet onto the footrests / pedals
    if (view !== 'vehicles' || !vitems || baked) return;
    for (const it of vitems) { const a = actors.find((q) => q.key === it.def.who); if (a && a.vHips && a.g.visible) { try { fitRider(it, a.g); } catch (e) { console.warn('[fitRider]', e); } } }
  });
  const keys = new Set();
  const origUpdate = camRig.update.bind(camRig);
  camRig.update = () => {}; // the two-shot / face views place the camera themselves
  const U = Math.hypot(VIEWER.x - CENTRE.x, VIEWER.z - CENTRE.z), ux = (VIEWER.x - CENTRE.x) / U, uz = (VIEWER.z - CENTRE.z) / U; // from the pair toward the viewer
  let view = 'all'; // 2 Dec: 'all' = the original 16 (row 1), 'drivers' / 'riders' = that group of variants only (row 2)
  const VEH_WHO = new Set(VEHICLES.map((v) => v.who));
  const shown = (a) => (view === 'vehicles' ? (!baked && VEH_WHO.has(a.key)) : a.row2 ? (view === 'drivers' ? a.kind === 'driver' : view === 'riders' ? a.kind === 'rider' : view === 'women' ? a.kind === 'woman' : view === 'kids' ? a.kind === 'kid' : view === 'men' ? a.kind === 'man' : false) : view === 'all');
  const vallDist = () => { // 2 Dec: fit all 5 vehicles (row spans about -16 m .. +18 m along travel incl. roll and the bullocks), same idea as fitDist
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);
    return Math.min(VRANGE[1], Math.max(VALL_DIST, (VALL_HALF * 1.12 + 1.8) / Math.tan(hf / 2)));
  };
  const resetLanes = () => { for (const a of actors) { if (a.row2) continue; a.x = CENTRE.x; a.lane = LANE_Z[a.key]; } };
  const leaveFace = () => { if (!face) return; face = null; keys.clear(); camRig.update = origUpdate; resetLanes(); camRig.update(); };
  let lineup = true; // 25 Nov: actors stand in the line-up until a move button; move buttons never touch the camera
  const fitDist = () => { // 27 Nov: frame the REAL row (head positions), not (n-1)*gap: 16 actors no longer fit the old estimate (left side and Chowkidar were cut off)
    const hf = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect);
    const list = actors.filter(shown).filter((a) => a.head || !a.row2);
    let half = (list.length - 1) * BOTH_GAP / 2;
    if (list.every((a) => a.head)) { const m = new THREE.Vector3(), p = new THREE.Vector3(); list.forEach((a) => { a.head.getWorldPosition(p); m.add(p); }); m.multiplyScalar(1 / list.length); half = Math.max(...list.map((a) => { a.head.getWorldPosition(p); return Math.hypot(p.x - m.x, p.z - m.z); })); }
    return Math.min(BOTH_RANGE[1], Math.max(BOTH_DIST, (half * 1.12 + 1.8) / Math.tan(hf / 2)));
  };
  // Studio light (review only): neutral room environment + a soft fill light from the camera, like a model viewer
  let studio = null, studioOn = false, origEnv = null, origInt = 1;
  const toggleStudio = () => {
    if (!studio) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const fill = new THREE.DirectionalLight(0xffffff, 1.0); fill.visible = false;
      scene.add(fill, fill.target);
      studio = { env: pmrem.fromScene(new RoomEnvironment(), 0.04).texture, fill, d: new THREE.Vector3() };
    }
    studioOn = !studioOn;
    if (studioOn) { origEnv = scene.environment; origInt = scene.environmentIntensity; scene.environment = studio.env; scene.environmentIntensity = 1; }
    else { scene.environment = origEnv; scene.environmentIntensity = origInt; }
    studio.fill.visible = studioOn;
    return studioOn;
  };
  const SD = [['sit', 'Sit'], ['drive', 'Drive']]; // 2 Dec: Pedal clip hidden from the cycle (kept in the GLB) let sdI = -1;
  let mark = () => {};
  // 4 Dec: close-up row for the Heroes & pets view (owner could not see each one close). Top of screen, one button per character + "Hide buttons" for the big bar.
  // Humans: face close-up (head height, 1.1 m away). Animals: whole body, a few body-heights away. A/D still orbits, W/S still zooms.
  let closeBar = null;
  const CLOSE = [['All', null], ['Man face', 'man'], ['Woman face', 'woman'], ['Thief face', 'thief'], ['Man body', 'man!'], ['Woman body', 'woman!'], ['Thief body', 'thief!'], ['Dog', 'dog'], ['Cat', 'cat'], ['Cat face', 'cat^'], ['Cow', 'cow']];
  function closeUp(key) {
    if (view !== 'heroes') { onPickRef('view_heroes'); }
    if (!key) { hFocus = null; orbit = 0; dist = 11; return; }
    const id = key.replace(/[!^]$/, ''), d = HERO_DEFS.find((q) => q.id === id); if (!d) return;
    const human = d.kind === 'human', body = key.endsWith('!'), catFace = key.endsWith('^');
    hFocus = id; orbit = 0;
    if (human && !body) { hFocusY = d.h * 0.93; dist = 1.1; }
    else if (human) { hFocusY = d.h * 0.55; dist = 3.2; }
    else if (catFace) { hFocusY = d.h * 0.85; dist = 0.55; }
    else { hFocusY = d.h * 0.55; dist = Math.max(1.0, d.h * 4.2); }
  }
  function showCloseBar() {
    if (closeBar) { closeBar.style.display = 'flex'; return; }
    closeBar = document.createElement('div');
    closeBar.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:100000;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;max-width:96vw;font:600 14px system-ui;background:rgba(0,0,0,.6);padding:8px 10px;border-radius:10px';
    const mk = (text, fn) => { const b = document.createElement('button'); b.textContent = text; b.style.cssText = 'font:600 14px system-ui;padding:6px 10px;border-radius:8px;border:0;cursor:pointer;background:#fff'; for (const ev of ['pointerdown', 'mousedown', 'click']) b.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'click') fn(b); }); closeBar.appendChild(b); return b; };
    for (const [text, key] of CLOSE) mk(text, () => closeUp(key));
    mk('Hide buttons', (b) => { const big = [...document.querySelectorAll('div')].find((q) => q.style.zIndex === '99999'); if (!big) return; const hide = big.style.display !== 'none'; big.style.display = hide ? 'none' : 'flex'; b.textContent = hide ? 'Show buttons' : 'Hide buttons'; });
    document.body.appendChild(closeBar);
  }
  let onPickRef = () => {};
  mark = bar(onPickRef = (id) => {
    if (id === 'studio') return toggleStudio();
    if (id !== 'sitdrive' && !id.startsWith('face_veh_') && id !== 'view_vehicles' && id !== 'view_baked') reviewUnpin();
    if (id === 'view_vehicles' || id === 'view_baked' || id.startsWith('face_veh_')) { // 2 Dec: vehicles view: seated drivers / riders on their vehicles, own camera
      if (!vitems) vitems = createVehicles(scene);
      view = 'vehicles'; clip = 'idle'; lineup = false; keys.clear(); camRig.update = () => {}; orbit = 0; baked = id === 'view_baked';
      if (baked) vitems.forEach((x) => attachBaked(x));
      if (id === 'view_vehicles' || baked) { face = 'vall'; dist = vallDist(); vFace = null; } else { face = 'veh'; vFace = vitems.find((x) => `face_veh_${x.def.id}` === id); dist = VFACE_START; }
      mark(id); return;
    }
    if (id === 'view_heroes' || id === 'view_heroseat') { // 3 Dec: heroes & pets row / hero seat test, own camera (A/D orbit, W/S zoom)
      if (!heroes) heroes = createHeroes(scene);
      if (id === 'view_heroseat' && !seatTest) seatTest = createSeatTest(scene);
      view = id === 'view_heroes' ? 'heroes' : 'heroseat'; clip = 'idle'; lineup = false; keys.clear(); camRig.update = () => {}; face = 'heroes'; orbit = 0; hFocus = null; dist = id === 'view_heroes' ? 11 : 5.5; mark(id); showCloseBar(); return;
    }
    if (id.startsWith('face_')) {
      view = 'all'; clip = 'idle'; reviewPlay('idle'); // everybody stands still
      face = actors.find((a) => `face_${a.key}` === id); orbit = 0; dist = FACE_START;
      camRig.update = () => {}; // we place the camera ourselves while in face view
      mark(id);
    } else if (id === 'view_drivers' || id === 'view_riders' || id === 'view_women' || id === 'view_kids' || id === 'view_men') { // 2 Dec: only that group of variants, framed by the two-shot camera
      view = id === 'view_drivers' ? 'drivers' : id === 'view_women' ? 'women' : id === 'view_kids' ? 'kids' : id === 'view_men' ? 'men' : 'riders'; clip = 'idle'; reviewPlay('idle'); face = 'both'; lineup = true; orbit = BOTH_ORBIT; fitted = false; fitN = 0; dist = fitDist(); camRig.update = () => {}; mark(id);
    } else if (id === 'sitdrive') { // cycles sit -> drive (hands on a handlebar) -> pedal; shows the drivers first if the original row is on screen
      sdI = (sdI + 1) % SD.length; if (view === 'all') { view = 'drivers'; face = 'both'; orbit = BOTH_ORBIT; fitted = false; dist = fitDist(); camRig.update = () => {}; } lineup = true; clip = SD[sdI][0]; reviewPlay(clip); mark(id); return SD[sdI][1];
    } else if (id === 'both') {
      view = 'all'; clip = 'idle'; reviewPlay('idle'); face = 'both'; lineup = true; orbit = BOTH_ORBIT; dist = fitDist(); camRig.update = () => {}; mark(id);
    } else { if (view === 'vehicles') view = 'all'; lineup = false; clip = id; reviewPlay(id); mark(id); } // animation only: camera untouched
  });
  mark('both');
  const faceKey = (e) => ['a', 'd', 'w', 's', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  window.addEventListener('keydown', (e) => {
    if (!face) return;
    if (e.key === 'Escape' && face === 'both') { leaveFace(); mark(clip); return; } // 25 Nov: Escape returns to normal walking; W/S dolly and A/D orbit now work in the two-shot too (below)
    if (e.key === 'Escape') { leaveFace(); mark(clip); e.stopImmediatePropagation(); return; }
    if (faceKey(e)) { keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key); e.stopImmediatePropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (face && faceKey(e)) { keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key); e.stopImmediatePropagation(); } }, true);
  const tmpV = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const turn = (a, want, dt) => { // exponential ease: fast at first, settles smoothly (no snap, no overshoot)
    const d = Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw));
    a.yaw += d * (1 - Math.exp(-TURN_K * dt));
    return Math.abs(d);
  };
  return function update(dt) {
    if (!(dt > 0)) return;
    const walking = clip === 'walk' || clip === 'walk_plain' || clip === 'gesture_swagger';
    if (face) {
      const k = (n) => keys.has(n);
      const range = face === 'both' ? BOTH_RANGE : face === 'heroes' ? [0.25, 60] : (face === 'veh' || face === 'vall') ? VRANGE : FACE_DIST;
      orbit += ((k('d') || k('ArrowRight') ? 1 : 0) - (k('a') || k('ArrowLeft') ? 1 : 0)) * ORBIT_RATE * dt;
      if (face === 'both' && !fitted) { const sh = actors.filter(shown); dist = fitDist(); if (sh.every((a) => a.head) && ++fitN > 4) fitted = true; } // refit while the variants are still loading
      dist = Math.min(range[1], Math.max(range[0], dist + ((k('s') || k('ArrowDown') ? 1 : 0) - (k('w') || k('ArrowUp') ? 1 : 0)) * ZOOM_RATE * dt));
    }
    const headOf = (a) => { if (!a.head) a.g.traverse((b) => { if (!a.head && b.isBone && /(^|rig|:)head$/i.test(b.name)) a.head = b; }); return a.head; };
    const inV = view === 'vehicles' && vitems; // 2 Dec: vehicles view
    let vbase = null;
    if (inV) {
      vbase = { x: CENTRE.x + ux * VEH_DEPTH, z: CENTRE.z + uz * VEH_DEPTH }; // row centre: VEH_DEPTH m toward the viewer; travel is across the viewing axis
      const T = { x: uz, z: -ux }; updateVehicles(vitems, dt, vbase, T, groundAt, true);
      const sbk = scene.userData.sbk || (scene.userData.sbk = scene.getObjectByName('speed_breakers')); if (sbk) sbk.visible = false; // 2 Dec (e): the dark flat shapes on the road behind the bike were the village road's speed bumps (cyclist_events 'speed_breakers' mesh), not part of the bike
      for (const it of vitems) {
        const a = actors.find((q) => q.key === it.def.who); if (!a) continue;
        if (baked) { if (!it.lbl) { it.lbl = label(it.def.label); it.lbl.visible = false; scene.add(it.lbl); } it.lbl.position.set(it.root.position.x, it.root.position.y + 2.7, it.root.position.z); const dl = camera.position.distanceTo(it.lbl.position); it.lbl.scale.set(dl * 0.12, dl * 0.03, 1); it.lbl.visible = face === 'vall'; continue; }
        if (!it.lbl) { it.lbl = label(it.def.label); it.lbl.visible = false; scene.add(it.lbl); }
        if (!a.head) { a.g.position.copy(it.root.position); a.g.visible = true; } // 2 Dec: slots load by distance, so park the character at its vehicle until the model is in
        if (!headOf(a) || !it.model) { it.lbl.visible = false; continue; }
        a.g.visible = true; a.lbl.visible = false;
        if (!a.vHips) a.g.traverse((b) => { if (!a.vHips && b.isBone && /(^|rig|:)hips$/i.test(b.name)) a.vHips = b; });
        const act = reviewPlayOne(a.g, it.def.clip);
        seatActor(it, a.g, a.vHips, act ? act.time : 0, act && act.getClip ? act.getClip().duration : 0);
        a.g.updateMatrixWorld(true);
        try { fitRider(it, a.g); } catch (e) { /* bones not in yet */ } // 2 Dec: re-fit after the rider + pedals moved this frame (fitRider is idempotent), so the feet never lag the cranks
        it.lbl.position.set(it.root.position.x, it.root.position.y + 2.7, it.root.position.z);
        const dl = camera.position.distanceTo(it.lbl.position); it.lbl.scale.set(dl * 0.12, dl * 0.03, 1); it.lbl.visible = face === 'vall';
      }
      if (face === 'vall') {
        const c = new THREE.Vector3(vbase.x, groundAt(vbase.x, vbase.z, 0) + 1.2, vbase.z), ang = Math.atan2(ux, uz) + orbit;
        c.x += T.x * VALL_SHIFT; c.z += T.z * VALL_SHIFT; camera.position.set(c.x + Math.sin(ang) * dist, c.y + 1.0 + dist * 0.12, c.z + Math.cos(ang) * dist); camera.lookAt(c);
      } else if (face === 'veh' && vFace && vFace.model) {
        const sw = vFace.root.localToWorld(new THREE.Vector3(vFace.def.seat.x, vFace.def.seat.y, vFace.def.seat.z)), ang = Math.atan2(ux, uz) + orbit;
        camera.position.set(sw.x + Math.sin(ang) * dist, sw.y + 0.25, sw.z + Math.cos(ang) * dist); camera.lookAt(sw.x, sw.y + 0.1, sw.z);
      }
    } else if (vitems) updateVehicles(vitems, dt, { x: 0, z: 0 }, { x: 0, z: 1 }, groundAt, false);
    if (heroes && (view === 'heroes' || view === 'heroseat')) { // 3 Dec: heroes & pets row / seat test
      const hb = { x: CENTRE.x + ux * VEH_DEPTH, z: CENTRE.z + uz * VEH_DEPTH }, HT = { x: uz, z: -ux }, fy = Math.atan2(ux, uz);
      if (view === 'heroes') { for (const h of heroes) { if (h.pose) { h.pose = false; if (h.walk && h.idle) { h.idle.stop(); h.walk.play(); } } } updateHeroes(heroes, dt, hb, HT, groundAt, fy); if (seatTest) seatTest.veh.forEach((v) => { v.root.visible = false; }); }
      else if (seatTest) {
        const [cyc, bik] = ['cycle', 'bike'].map((id) => seatTest.veh.find((v) => v.def.id === id)), man = heroes.find((h) => h.def.id === 'man'), wom = heroes.find((h) => h.def.id === 'woman');
        for (const h of heroes) h.root.visible = false;
        [[cyc, -1.6], [bik, 1.6]].forEach(([v, along]) => { if (!v || !v.model) return; /* the loader snaps the model in WORLD coordinates: the root must stay at the origin until it has loaded */ const x = hb.x + HT.x * along, z = hb.z + HT.z * along; v.root.position.set(x, groundAt(x, z, 0), z); v.root.rotation.y = Math.atan2(HT.x, HT.z); v.root.visible = !!v.model; v.crankA = 0; v.root.updateMatrixWorld(true); placePedalsH(v); });
        [[hSwap ? wom : man, cyc], [hSwap ? man : wom, bik]].forEach(([h, v]) => {
          if (!h || !h.model || !v || !v.model) return;
          if (!h.pose) { h.pose = true; h.root.userData.seatBase = null; if (h.walk) h.walk.stop(); if (h.idle) h.idle.play(); h.idle && (h.idle.paused = true, h.idle.time = 0); }
          h.root.visible = true; h.pivot.position.y = 0; h.root.position.copy(v.root.position); const B = heroBones(h.model); if (B) try { seatPose(v, h.root, h.model, h.mixer, B); } catch (e) { console.warn('[seatPose]', e); }
        });
      }
    }
    const two = face === 'both' && lineup;
    for (const a of actors) { // 2 Dec: apply each variant once its model is in (one per frame)
      if (!a.row2 || a.acc) continue;
      const root = a.g.getObjectByName(`${a.slot}_model`); let sk = false; if (root) root.traverse((o) => { if (o.isSkinnedMesh) sk = true; });
      if (sk) { if (a.spec.man) { try { a.acc = applyMan(root, a.spec.man); } catch (e) { a.acc = []; console.error('man', a.key, e); } break; } if (a.spec.kid) { try { a.acc = applyKid(root, a.spec.kid); } catch (e) { a.acc = []; console.error('kid', a.key, e); } break; } if (a.spec.woman) { try { a.acc = applyWoman(root, a.spec.woman); } catch (e) { a.acc = []; console.error('woman', a.key, e); } break; } if (a.spec.native) { a.acc = []; continue; } try { a.acc = applyVariant(root, a.kind, a.spec); } catch (e) { a.acc = []; console.error('variant', a.key, e); } break; }
    }
    for (const a of actors) {
      const vis = shown(a); a.g.visible = vis; // 2 Dec: row 1 or one group of row 2 variants at a time
      if (!vis) { a.lbl.visible = false; headOf(a); continue; }
      if (inV) continue; // seated on a vehicle: placed by seatActor above
      if (a.yaw === null) a.yaw = Math.atan2(VIEWER.x - a.x, VIEWER.z - a.lane);
      if (two) { // side by side, 2 m apart, facing the camera
        const side = (a.row2 ? (a.vi - (a.vn - 1) / 2) * VGAP : (a.order - 7.5) * BOTH_GAP) - ROW_SHIFT; // 7 in a row now: Cyber boy 2 m right of Milkman; // 4 in a row (TV Uncle keeps his spot: +1 m), left to right, 2 m apart (HD and Smart Mesh keep their spots, Didi is 2 m left of HD, Aunty 2 m left of Didi)
        a.x = CENTRE.x + uz * side + (a.row2 ? ux * VDEPTH : 0); a.lane = CENTRE.z - ux * side + (a.row2 ? uz * VDEPTH : 0); // row 2 stands VDEPTH m nearer the viewer
        turn(a, Math.atan2(ux, uz), dt);
      } else if (walking && !a.row2 && a.key !== 'didi' && a.key !== 'daughter' && a.key !== 'milkman' && a.key !== 'cyber' && a.key !== 'darzi' && a.key !== 'halwai' && a.key !== 'kirana' && a.key !== 'pehelwan' && a.key !== 'kulfiwala' && a.key !== 'sabziwala' && a.key !== 'nai' && a.key !== 'rascal' && a.key !== 'bystander' && a.key !== 'chowkidar' && (a.key !== 'aunty' || clip.startsWith('walk'))) {
        const want = a.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
        const err = turn(a, want, dt);
        const k = Math.max(0, Math.min(1, 1 - err / 1.2)); // walk speed ramps in as the body comes round (0 at 180 degrees, full under ~0 degrees)
        const go = k * k * (3 - 2 * k) * ((STRIDE[a.key] || {})[clip] || 0.9);
        if (go > 0) {
          a.x += a.dir * go * dt;
          if (a.x >= LANE_X[1]) { a.x = LANE_X[1]; a.dir = -1; } else if (a.x <= LANE_X[0]) { a.x = LANE_X[0]; a.dir = 1; }
        }
      } else if (a !== face) {
        turn(a, Math.atan2(player.position.x - a.x, player.position.z - a.lane), dt); // face the player
      }
      a.g.position.set(a.x, groundAt(a.x, a.lane, 0), a.lane);
      a.g.rotation.y = a.yaw;
      const h = headOf(a);
      if (!h) { a.lbl.visible = false; continue; }
      a.g.updateMatrixWorld(true);
      h.getWorldPosition(tmpV); tmpV.y += 0.3; // label sits just above the head
      a.lbl.position.copy(tmpV);
      const dl = camera.position.distanceTo(tmpV);
      const dBody = Math.hypot(camera.position.x - a.x, camera.position.z - a.lane);
      a.lbl.visible = !face || (face === 'both' && dBody > 1.2); // hidden within 3 m of the Uncle in normal view, and in the close-ups
      if (!face && dBody <= 3) a.lbl.visible = false;
      a.lbl.scale.set(dl * 0.12, dl * 0.03, 1); // fixed small size on screen, whatever the distance
    }
    if (inV) { /* camera set above */ } else if (face === 'heroes') { // 3 Dec: side-on camera, eye level; hFocus = one hero (e.g. a pet) close up
      const hb = { x: CENTRE.x + ux * VEH_DEPTH, z: CENTRE.z + uz * VEH_DEPTH }, HT = { x: uz, z: -ux };
      const f = hFocus && heroes && heroes.find((h) => h.def.id === hFocus);
      if (f) { f.root.getWorldPosition(tmpV); tmpV.y += (hFocusY != null ? hFocusY : f.def.h * 0.6); } else { tmpV.set(hb.x + HT.x * (view === 'heroseat' ? 0 : -0.4), groundAt(hb.x, hb.z, 0) + (view === 'heroseat' ? 0.9 : 0.85), hb.z + HT.z * (view === 'heroseat' ? 0 : -0.4)); }
      const ang = Math.atan2(ux, uz) + orbit; camera.position.set(tmpV.x + Math.sin(ang) * dist, tmpV.y + (f ? 0 : 0.5 + dist * 0.05), tmpV.z + Math.cos(ang) * dist); camera.lookAt(tmpV);
    } else if (face === 'both') { // 25 Nov: locked eye-level two-shot from the first frame, pitch 0 (never looks down); the normal follow camera is a no-op (camRig.update replaced)
      const hs = actors.filter(shown).map(headOf);
      {
        if (hs.every(Boolean)) { tmpV.set(0, 0, 0); for (const h of hs) { h.getWorldPosition(tmp2); tmpV.add(tmp2); } tmpV.multiplyScalar(1 / hs.length); tmpV.y += 0.1; } // eye level, between the two faces
        else tmpV.set(CENTRE.x, groundAt(CENTRE.x, CENTRE.z, 0) + 1.65, CENTRE.z); // models still loading: same height, same spot
        const ang = Math.atan2(ux, uz) + orbit;
        camera.position.set(tmpV.x + Math.sin(ang) * dist, tmpV.y, tmpV.z + Math.cos(ang) * dist);
        camera.lookAt(tmpV);
      }
    } else if (face) { // eye level on the head bone, looking straight at the face
      const h = headOf(face);
      if (h) {
        h.getWorldPosition(tmpV); tmpV.y += ['daughter', 'milkman'].includes(face.key) ? 0.075 : face.key === 'cyber' ? 0.06 : face.key === 'darzi' ? 0.08 : face.key === 'halwai' ? 0.03 : face.key === 'kirana' ? 0.08 : face.key === 'pehelwan' ? 0.07 : face.key === 'kulfiwala' ? 0.07 : face.key === 'sabziwala' ? 0.07 : face.key === 'nai' ? 0.06 : face.key === 'rascal' ? 0.07 : face.key === 'bystander' || face.key === 'chowkidar' ? 0.07 : 0.1; // head bone sits at the neck top; eyes are ~10 cm above (7.5 cm on the 1.33 m child)
        const ang = face.yaw + orbit;
        camera.position.set(tmpV.x + Math.sin(ang) * dist, tmpV.y, tmpV.z + Math.cos(ang) * dist);
        camera.lookAt(tmpV);
      }
    }
    if (studioOn) { // soft fill from the camera's side, aimed where the camera looks
      studio.fill.position.copy(camera.position).add(tmp2.set(0, 0.3, 0));
      camera.getWorldDirection(studio.d); studio.fill.target.position.copy(camera.position).addScaledVector(studio.d, 3);
    }
  };
}
