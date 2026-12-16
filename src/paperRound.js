/**
 * 14 Dec 2026 (her call: "one story, the newspaper person; let people explore the village while doing a task").
 * THE MORNING PAPER ROUND. The release story. The old eight errands stay in the code, hidden (?story=errands brings them back).
 * One route through every big place in the village. Two kinds of stop:
 *  - throw: a glowing ring on the ground at the place; get within THROW_RANGE m and press Q (or the on-screen button):
 *    the paper flies in an arc and lands. Inside HIT_M of the ring = delivered. Works on foot and on the cycle.
 *  - meet: ride or walk up to the person (MEET_M m) and a short talk starts by itself; some hand you something.
 * Papers never fly at people or animals: the aim point is always the ring on the ground. No stop at the four faith buildings.
 * State: quest.step = PAPER_ROUND, quest.paperNext = index of the current stop (saved with the roam snapshot).
 */
import * as THREE from 'three';
import { ANCHORS } from './anchors.js';
import { waterAt } from './waterZones.js';

export const THROW_RANGE = 16, HIT_M = 2.6, MEET_M = 5; // 16 Dec: 3.6 made players stop on the cycle beside the Chowkidar and nothing happened

const A = (k, dx = 0, dz = 0) => () => { const a = ANCHORS[k]; return a ? { x: a.x + dx, z: a.z + dz } : null; };

// 14 Dec: literal ring spots where the anchor's ring was under a roof, wall or crop. A map move needs these re-measured.
const XZ = (x, z) => () => ({ x, z });

/** the route, in order. at(): {x,z} (may be live, e.g. the postman on his round). */
export function paperStops(get) {
  return [
    { kind: 'meet', id: 'gate', en: 'Chowkidar at the main gate', hi: 'मुख्य द्वार पर चौकीदार', at: get.chowkidar,
      lines: [
        { en: 'Chowkidar: The papers came on the early bus. Here is your bundle.', hi: 'चौकीदार: अख़बार सुबह की बस से आ गए। ये लो तुम्हारा बंडल।' },
        { en: 'Chowkidar: Every big place in the village gets one. Ride carefully!', hi: 'चौकीदार: गाँव की हर बड़ी जगह पर एक जाएगा। ध्यान से चलाना!' },
        { en: 'Press C to get on your cycle. Follow the arrow; near a glowing ring, press Q (or tap Throw).', hi: 'C दबाकर साइकिल पर बैठो। तीर के पीछे चलो; चमकते घेरे के पास Q दबाओ (या फेंको बटन)।' },
      ] },
    { kind: 'throw', id: 'bazaar', en: 'the bazaar', hi: 'बाज़ार', at: XZ(595.2, -96.1) },
    { kind: 'throw', id: 'kanta', en: 'the dharam kanta', hi: 'धर्म कांटा', at: A('yard_dharam_kanta') },
    { kind: 'throw', id: 'bhatta', en: 'the bhatta', hi: 'भट्टा', at: XZ(667.5, -147.8) },
    { kind: 'throw', id: 'fields', en: "the farmer's hut in the fields", hi: 'खेत में किसान की झोंपड़ी', at: XZ(607, -215.5) },
    { kind: 'throw', id: 'khalihan', en: 'the khalihan', hi: 'खलिहान', at: XZ(551.1, -147.3) },
    { kind: 'throw', id: 'mandi', en: 'the mandi', hi: 'मंडी', at: XZ(538, -171.9) },
    { kind: 'throw', id: 'busadda', en: 'the bus adda', hi: 'बस अड्डा', at: XZ(519.1, -96.3) },
    { kind: 'throw', id: 'petrol', en: 'the petrol pump', hi: 'पेट्रोल पंप', at: A('yard_petrol') },
    { kind: 'throw', id: 'station', en: 'the railway station', hi: 'रेलवे स्टेशन', at: XZ(401, -104) },
    { kind: 'throw', id: 'cane', en: 'the farmhouse by the cane field', hi: 'गन्ने के खेत वाला घर', at: XZ(410, 8.5) },
    { kind: 'meet', id: 'dairy', en: 'Doodhwala at the dairy', hi: 'डेयरी पर दूधवाला', at: get.hero('milkman', 'yard_dairy'),
      lines: [
        { en: "Doodhwala: Today's news, already? Take a glass of fresh milk for the road.", hi: 'दूधवाला: आज की ख़बर, इतनी जल्दी? रास्ते के लिए एक गिलास ताज़ा दूध लो।' },
      ] },
    { kind: 'throw', id: 'gaushala', en: 'the gaushala', hi: 'गौशाला', at: XZ(469.3, -36.6) },
    { kind: 'throw', id: 'pond', en: 'the pond ghat', hi: 'तालाब का घाट', at: A('pond') },
    { kind: 'meet', id: 'panchayat', en: 'Sarpanch at the panchayat', hi: 'पंचायत पर सरपंच', at: get.hero('sarpanch', 'yard_panchayat'),
      lines: [
        { en: 'Sarpanch: Good, my paper. Will you take this notice to the postman?', hi: 'सरपंच: बढ़िया, मेरा अख़बार। ये सूचना डाकिये तक पहुँचा दोगे?' },
      ] },
    { kind: 'meet', id: 'postman', r: 7, en: 'the postman at the dak ghar', hi: 'डाक घर पर डाकिया', at: get.postman,
      lines: [
        { en: "Postman: The Sarpanch's notice, thank you. And this letter is for your family. Take it home.", hi: 'डाकिया: सरपंच की सूचना, शुक्रिया। और ये चिट्ठी तुम्हारे घर की है। घर ले जाना।' },
      ] },
    { kind: 'throw', id: 'health', en: 'the health centre', hi: 'स्वास्थ्य केंद्र', at: XZ(585.5, 52) },
    { kind: 'meet', id: 'school', en: 'the teacher at the school', hi: 'स्कूल में मास्टर जी', at: get.teacher,
      lines: [
        { en: 'Teacher: Perfect, the children will read the news in class today.', hi: 'मास्टर जी: बढ़िया, आज बच्चे कक्षा में अख़बार पढ़ेंगे।' },
      ] },
    { kind: 'throw', id: 'anganwadi', en: 'the anganwadi', hi: 'आंगनवाड़ी', at: A('anganwadi') },
    { kind: 'throw', id: 'gurukul', en: 'the gurukul', hi: 'गुरुकुल', at: XZ(644.4, 132.4) },
    { kind: 'throw', id: 'maidan', en: 'the maidan', hi: 'मैदान', at: A('maidan') },
    { kind: 'meet', id: 'akhada', en: 'Pehelwan at the akhada', hi: 'अखाड़े पर पहलवान', at: get.hero('pehelwan', 'yard_akhada'),
      lines: [
        { en: 'Pehelwan: Caught it! I read the sports page first, always.', hi: 'पहलवान: पकड़ लिया! मैं हमेशा पहले खेल का पन्ना पढ़ता हूँ।' },
      ] },
    { kind: 'throw', id: 'baagh', en: 'the mango baagh', hi: 'आम का बाग़', at: A('baagh') },
    { kind: 'throw', id: 'canal', en: 'the canal', hi: 'नहर', at: A('canal') },
    { kind: 'throw', id: 'tubewell', en: 'the tubewell', hi: 'ट्यूबवेल', at: XZ(711.2, 15.2) },
    { kind: 'throw', id: 'haveli', en: 'the haveli', hi: 'हवेली', at: XZ(670.4, -36.8) },
    { kind: 'throw', id: 'chai', en: 'the chai stall', hi: 'चाय की दुकान', at: XZ(596.6, 11.5) },
    { kind: 'meet', id: 'home', en: 'Maa at home, with the letter', hi: 'घर पर माँ, चिट्ठी लेकर', at: get.maa,
      lines: [
        { en: 'Maa: A letter from Bua! And every paper delivered? Well done, beta.', hi: 'माँ: बुआ की चिट्ठी! और सारे अख़बार पहुँच गए? शाबाश, बेटा।' },
        { en: 'Maa: Go on, the village is yours for the afternoon.', hi: 'माँ: जाओ, दोपहर भर गाँव तुम्हारा है।' },
      ] },
  ];
}

function paperTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#e9e2cf'; g.fillRect(0, 0, 128, 96);
  g.fillStyle = '#3a3530'; g.fillRect(8, 8, 112, 12); // masthead block (no real paper name)
  g.fillStyle = '#7d766a';
  for (let y = 28; y < 90; y += 6) { g.fillRect(8, y, 52, 2); g.fillRect(68, y, 52, 2); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/**
 * opts: scene, quest, getPlayerPos(): Vector3-like, groundAt(x,z), dialogue (src/dialogue.js), inBuilding(x,z),
 * get: { chowkidar(), hero(key, fallbackAnchor)() , postman(), teacher(), maa() } (each returns {x,z} or null),
 * onChange() (objective changed, save), onFinish(), canAct() (false while paused / a dialogue is open).
 */
export function createPaperRound(opts) {
  const { scene, quest, getPlayerPos, groundAt = () => 0, dialogue, audio = null, inBuilding = () => false, get, onChange = () => {}, onFinish = () => {}, canAct = () => true } = opts;
  const stops = paperStops(get);
  const total = stops.filter((s) => s.kind === 'throw').length;
  const fixed = new Map(); // throw targets nudged out of buildings once
  const spot = (s) => {
    if (s.kind === 'throw' && fixed.has(s.id)) return fixed.get(s.id);
    const p = s.at(); if (!p) return null;
    if (s.kind !== 'throw') return p;
    let best = p;
    const bad = (x, z) => inBuilding(x, z, 1) || !!waterAt(x, z, 1.5); // never inside a building or in the water
    if (bad(p.x, p.z)) {
      search: for (let r = 1; r <= 40; r++) for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
        if (!bad(x, z)) { best = { x, z }; break search; }
      }
    }
    fixed.set(s.id, best); return best;
  };
  const cur = () => stops[quest.paperNext | 0] || null;
  const delivered = () => stops.slice(0, quest.paperNext | 0).filter((s) => s.kind === 'throw').length;

  // ring on the ground at the current throw stop
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, HIT_M, 40), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.renderOrder = 2; ring.visible = false; ring.name = 'paper_ring'; scene.add(ring);
  const paperGeo = new THREE.BoxGeometry(0.34, 0.06, 0.24), paperMat = new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: 0.9 });
  const flying = [], landed = [], bursts = [];
  const sfx = (fn) => { try { if (audio) fn(audio); } catch (e) { /* sound is optional */ } };
  // 16 Dec (sprint: feedback on every action): a soft ring that widens and fades where a delivered paper lands
  const burstGeo = new THREE.RingGeometry(0.5, 0.75, 32);
  function burst(x, y, z) {
    const m = new THREE.Mesh(burstGeo, new THREE.MeshBasicMaterial({ color: 0xfff0c0, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 3; m.position.set(x, y + 0.06, z); scene.add(m); bursts.push({ m, t: 0 });
  }

  // on-screen throw button (always shown during the round; tap or click)
  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'paper-throw-btn';
  btn.innerHTML = '<span style="display:block;font-size:15px;font-weight:700">Throw</span><span style="display:block;font-size:13px">फेंको</span><span class="paper-left" style="display:block;font-size:12px;opacity:.9"></span>';
  const leftEl = btn.querySelector('.paper-left');
  // 16 Dec: on a phone the default spot covered the minimap and the cycle button; sit left of the minimap, level with its bottom
  function placeBtn() {
    const mm = document.getElementById('minimap-wrap'), r = mm && mm.getBoundingClientRect();
    if (!r || !r.width || r.bottom < window.innerHeight - 260) return; // desktop: the minimap is at the top, the default spot is clear
    Object.assign(btn.style, { right: `${Math.round(window.innerWidth - r.left + 12)}px`, bottom: `${Math.round(window.innerHeight - r.bottom)}px` });
  }
  Object.assign(btn.style, { position: 'fixed', right: '22px', bottom: '120px', width: '84px', height: '84px', borderRadius: '50%', border: '2px solid rgba(255,255,255,.7)', background: 'rgba(196,97,42,.88)', color: '#fff', zIndex: 40, display: 'none', cursor: 'pointer', touchAction: 'manipulation', fontFamily: 'inherit' });
  document.body.appendChild(btn);
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); throwPaper(); });
  window.addEventListener('keydown', (e) => { if (e.code === 'KeyQ' && !e.repeat && active()) throwPaper(); });

  let toastFn = () => {};
  const active = () => quest.step === 'paper_round';
  let talking = false;

  function throwPaper() {
    if (!active() || talking || !canAct()) return;
    const s = cur(); const p = getPlayerPos();
    let tx, tz, hit = false;
    const t = s && s.kind === 'throw' ? spot(s) : null;
    if (t && Math.hypot(t.x - p.x, t.z - p.z) <= THROW_RANGE) {
      const d = Math.hypot(t.x - p.x, t.z - p.z), err = Math.min(1.2, d * 0.06), a = Math.random() * Math.PI * 2;
      tx = t.x + Math.cos(a) * err * Math.random(); tz = t.z + Math.sin(a) * err * Math.random(); hit = true;
    } else {
      const yaw = opts.getYaw ? opts.getYaw() : 0; tx = p.x + Math.sin(yaw) * 8; tz = p.z + Math.cos(yaw) * 8;
      toastFn(t ? 'Get closer to the glowing ring.' : 'No paper due here. Follow the arrow.', t ? 'चमकते घेरे के और पास जाओ।' : 'यहाँ अख़बार नहीं देना। तीर के पीछे चलो।');
    }
    const m = new THREE.Mesh(paperGeo, paperMat); m.castShadow = true;
    const y0 = (p.y || groundAt(p.x, p.z)) + 1.4; m.position.set(p.x, y0, p.z); scene.add(m);
    const dist = Math.hypot(tx - p.x, tz - p.z), dur = 0.45 + dist * 0.035;
    sfx((a) => a.playBlip(420, 0.09, 0.35, 'triangle')); // the flick of the throw
    flying.push({ m, x0: p.x, z0: p.z, y0, tx, tz, ty: groundAt(tx, tz) + 0.04, t: 0, dur, hit, s });
  }

  function landedPaper(f) {
    landed.push(f.m); if (landed.length > 40) scene.remove(landed.shift());
    sfx((a) => a.playThump(0.5, 110)); // the paper slaps the ground
    if (!f.hit || cur() !== f.s) return;
    burst(f.tx, f.ty, f.tz); sfx((a) => a.playBlip(990, 0.18, 0.5));
    btn.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 260 }); // the count pops
    quest.paperNext = (quest.paperNext | 0) + 1;
    toastFn(`Delivered at ${f.s.en}! (${delivered()} / ${total})`, `${f.s.hi} पर अख़बार पहुँचा! (${delivered()} / ${total})`);
    onChange();
  }

  function meet(s) {
    talking = true;
    sfx((a) => { a.playBlip(660, 0.2, 0.45); setTimeout(() => a.playBlip(990, 0.28, 0.45), 130); }); // a small two-note chime
    dialogue.say(s.lines, () => {
      talking = false;
      quest.paperNext = (quest.paperNext | 0) + 1;
      if (quest.paperNext >= stops.length) { onFinish(); return; }
      if (s.id === 'gate') toastFn(`You have ${total} papers. Ride to the glowing ring and press Q (or tap Throw).`, `तुम्हारे पास ${total} अख़बार हैं। चमकते घेरे तक जाओ और Q दबाओ (या फेंको)।`); // 16 Dec: the hand-over was dialogue only, easy to miss
      onChange();
    });
  }

  return {
    stops, total,
    /** true until the player has met the postman: main.js keeps him at the dak ghar door meanwhile */
    postmanWaiting() { return active() && (quest.paperNext | 0) <= stops.findIndex((s) => s.id === 'postman'); },
    debugSpots() { return stops.map((s) => ({ id: s.id, kind: s.kind, raw: s.at(), spot: spot(s) })); },
    setToast(fn) { toastFn = fn; },
    start() { quest.step = 'paper_round'; quest.paperNext = 0; onChange(); },
    target() { const s = cur(); const p = s && spot(s); return p ? new THREE.Vector3(p.x, groundAt(p.x, p.z), p.z) : null; },
    objective() {
      const s = cur(); if (!s) return { en: 'All papers delivered', hi: 'सारे अख़बार पहुँच गए' };
      const n = ` (${delivered()} / ${total})`;
      if (s.kind === 'throw') return { en: `Deliver a paper at ${s.en}${n}`, hi: `${s.hi} पर अख़बार पहुँचाओ${n}` };
      return { en: `Meet ${s.en}${n}`, hi: `${s.hi} से मिलो${n}` };
    },
    update(dt) {
      const on = active();
      const sNow = on ? cur() : null, throwing = !!(sNow && sNow.kind === 'throw');
      if (throwing && btn.style.display !== 'block') placeBtn();
      btn.style.display = throwing ? 'block' : 'none'; // 16 Dec: only when a paper is due; before the Chowkidar it said "no paper due here"
      if (throwing) { const left = `${total - delivered()} left`; if (leftEl.textContent !== left) leftEl.textContent = left; }
      for (let i = bursts.length - 1; i >= 0; i--) {
        const b = bursts[i]; b.t += dt; const k = b.t / 0.6;
        if (k >= 1) { scene.remove(b.m); b.m.material.dispose(); bursts.splice(i, 1); continue; }
        b.m.scale.setScalar(1 + k * 4); b.m.material.opacity = 0.9 * (1 - k);
      }
      for (let i = flying.length - 1; i >= 0; i--) {
        const f = flying[i]; f.t += dt; const k = Math.min(1, f.t / f.dur);
        f.m.position.set(f.x0 + (f.tx - f.x0) * k, f.y0 + (f.ty - f.y0) * k + Math.sin(k * Math.PI) * (1.2 + f.dur), f.z0 + (f.tz - f.z0) * k);
        f.m.rotation.y += dt * 9; f.m.rotation.x = k < 1 ? f.m.rotation.x + dt * 4 : 0;
        if (k >= 1) { f.m.rotation.x = 0; flying.splice(i, 1); landedPaper(f); }
      }
      if (!on) { ring.visible = false; return; }
      const s = cur(); if (!s) { ring.visible = false; return; }
      const p = spot(s);
      if (s.kind === 'throw' && p) {
        ring.visible = true; ring.position.set(p.x, groundAt(p.x, p.z) + 0.12, p.z); // above road/lane surfaces, which stand up to 8 cm proud
        ring.material.opacity = 0.4 + 0.25 * Math.sin(performance.now() / 300);
      } else ring.visible = false;
      if (s.kind === 'meet' && p && !talking && canAct()) {
        const pp = getPlayerPos();
        if (Math.hypot(pp.x - p.x, pp.z - p.z) < (s.r || MEET_M)) meet(s);
      }
    },
  };
}
