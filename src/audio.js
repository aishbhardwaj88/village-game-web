/**
 * Sound: CC0 recordings in public/assets/audio (loaded after Play, see SAMPLE_FILES) with the
 * Web Audio synthesised sounds below as the fallback for anything without a file. It
 * aims to already have the right rhythm per vehicle. Everything starts only after
 * AudioEngine.start(), which must be called from the tap-to-start gesture (browsers
 * block audio before a user interaction).
 */

function createNoiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// Item 8 (queue) — the pre-mix-pass level; the pause menu's master volume slider and
// the dialogue-open duck both multiply this, they don't replace it, so a user who
// never touches the slider hears exactly what every earlier item already tuned.
const BASE_MASTER_GAIN = 0.42; // was 0.55 (9 Nov playtest: the mix was in her ear, not in the background)
const MUTE_KEY = 'dopahar_muted';
// Sound is OFF for the whole game until the final polish (her call, 21 Nov). Add ?sound=1 to the address to hear it.
const SOUND_ENABLED = (() => { try { return new URLSearchParams(location.search).has('sound'); } catch (e) { return false; } })();
import { loadSavedVolume, saveVolume } from './quality.js';
import { ver } from './assetUrl.js';

// Real recordings (CC0, see docs/CREDITS.md). Fetched only after start() (the Play tap), never before.
// Every use falls back to the old synthesised sound if a file is missing or fails to decode.
const SAMPLE_FILES = {
  village: 'bed_village', wind: 'bed_wind', water: 'bed_water', bazaar: 'bed_bazaar', children: 'bed_children',
  birds1: 'shot_birds1', birds2: 'shot_birds2', birds3: 'shot_birds3', crow: 'shot_crow',
  bell: 'cycle_bell', spokes: 'cycle_spokes',
  // A-gaps (10 Nov): cattle + cowbells bed, moos, koel, pressure-cooker whistle, cycle chain / freewheel / tyre crunch.
  cattle: 'bed_cattle', moo1: 'shot_moo1', moo2: 'shot_moo2', koel: 'shot_koel', cooker: 'shot_cooker',
  chain: 'cycle_chain', freewheel: 'cycle_freewheel', crunch: 'cycle_crunch',
};
// Place kinds where a pressure cooker can be heard whistling from a nearby house (not out in the khet or by the water).
const COOKER_KINDS = new Set(['house', 'lane', 'shop', 'bazaar', 'tree', 'school', 'temple']);

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.started = false;

    this._enginePhase = 0;
    this._footstepPhase = 0;
    this._creakGain = null;
    this._nextBellAt = 0;
    this._bellTimer = 0;

    this.walking = false;
    this.walkSpeedRatio = 0;
    this.surface = 'dirt'; // 'dirt' | 'cement' | 'soil' — see src/surfaces.js
    this.vehicleKind = null;
    this.vehicleSpeedRatio = 0;

    this._nextDogAt = 10 + Math.random() * 20; // first bark after a while, not immediately
    this._dogTimer = 0;

    this._masterVolume = 1; // pause menu slider, 0-1 (item 8)
    this._muted = false; // M key and the top-right button
    try { this._muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* private mode */ }
    // Test and review pages (lineup, face close-ups, automated runs) always start silent, without changing her saved setting.
    try {
      const q = new URLSearchParams(location.search);
      if (q.has('mute') || q.has('gather') || q.has('face') || q.has('lineup') || (typeof navigator !== 'undefined' && navigator.webdriver)) this._muted = true;
    } catch (e) { /* no location */ }
    try { window.__dopaharMuted = this._muted; } catch (e) { /* no window */ }
    this._vehicleStamp = -1;
    this._samples = {};
    this._sampGain = {};
    this._wireMuteButton();
    this._duckFactor = 1; // ducked while the dialogue panel is open (item 8)

    this._cattleNear = 0; // 0..1, from setListenerDistanceToCattle
    this._mooTimer = 0;
    this._nextMooAt = 4 + Math.random() * 8;
    this._placeKind = null; // last kind passed to setPlaceAmbience
    this._cookerTimer = 0;
    this._nextCookerAt = 45 + Math.random() * 60; // rare: first one after a while, then 60-150 s apart
    this._loopSrc = {};
  }

  start() {
    if (this.started) return;
    if (!SOUND_ENABLED) { try { window.__dopaharMuted = true; } catch (e) { /* no window */ } return; }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = BASE_MASTER_GAIN * this._masterVolume * this._duckFactor * (this._muted ? 0 : 1);
    this.master.connect(this.ctx.destination);
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.started = true;
    this._startAmbience();
    this._loadSamplesLater();
  }

  /** The recordings start fetching 5 s after the world reveal (never in the first seconds after Play: those bytes belong to the village). */
  _loadSamplesLater() {
    const t0 = performance.now();
    const tick = () => {
      const revealed = !!(window.__loadMarks && window.__loadMarks.deferredEnd);
      if ((revealed && performance.now() - t0 >= 5000) || performance.now() - t0 >= 20000) this._loadSamples();
      else setTimeout(tick, 500);
    };
    setTimeout(tick, 5000);
  }

  /** Fetch + decode the recordings after Play; beds start the moment their file is ready. */
  _loadSamples() {
    const base = 'assets/audio/';
    for (const [key, file] of Object.entries(SAMPLE_FILES)) {
      fetch(ver(base + file + '.m4a')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((ab) => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej)))
        .then((buf) => { this._samples[key] = buf; this._onSample(key); })
        .catch(() => { /* synth stays as the fallback for this sound */ });
    }
  }

  _startLoop(key, gainValue = 0) {
    const src = this.ctx.createBufferSource();
    src.buffer = this._samples[key];
    src.loop = true;
    const g = this.ctx.createGain();
    g.gain.value = gainValue;
    src.connect(g).connect(this.master);
    src.start(0, Math.random() * this._samples[key].duration * 0.9);
    this._sampGain[key] = g;
    return src;
  }

  _onSample(key) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    if (key === 'village') {
      this._startLoop('village', 0);
      this._sampGain.village.gain.setTargetAtTime(1.0, t, 2);
      this._windMul = 0; if (this._windGain) this._windGain.gain.setTargetAtTime(0, t, 1.5); // the recorded bed replaces the synth wind
    } else if (key === 'wind' || key === 'water' || key === 'bazaar' || key === 'children') {
      this._startLoop(key, 0);
    } else if (key === 'cattle' || key === 'chain' || key === 'freewheel' || key === 'crunch') {
      this._loopSrc[key] = this._startLoop(key, 0); // silent until setListenerDistanceToCattle / setCycleRide raise it
    } else if (key === 'spokes') {
      this._spokesSrc = this._startLoop('spokes', 0);
    }
  }

  _sampleGain(key, target, tc = 0.8) {
    const g = this._sampGain[key];
    if (g) g.gain.setTargetAtTime(target, this.ctx.currentTime, tc);
    return !!g;
  }

  /** One recording through the master, quiet one-shot style. */
  _playSample(key, vol = 1, rate = 1, pan = 0) {
    const buf = this._samples[key];
    if (!buf || !this.started) return false;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    let node = g;
    if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); node = p; }
    src.connect(g);
    node.connect(this.master);
    src.start();
    return true;
  }

  /** Cycle wheel/chain bed, called each frame while riding. onCycle false fades it out. */
  setCycleRide(onCycle, speed, pedalling, rough) { // rough 0..1 (src/cycleRoughness.js): tyre crunch follows it; undefined = the old dirt / soil rule
    if (!this.started) return;
    const sp = Math.max(0, Math.min(1.3, speed / 7.5));
    const t = this.ctx.currentTime;
    const moving = onCycle && speed > 0.4;
    // Real recordings (A-gaps): soft chain whirr while pedalling, freewheel ticks while coasting, tyre crunch on dirt.
    if (this._sampGain.chain || this._sampGain.freewheel) {
      const rate = (k, r) => { const s = this._loopSrc[k]; if (s) s.playbackRate.setTargetAtTime(r, t, 0.2); };
      if (this._sampGain.chain) {
        this._sampGain.chain.gain.setTargetAtTime(moving && pedalling ? 0.85 * Math.min(1, 0.35 + sp * 0.8) : 0, t, 0.12);
        rate('chain', 0.75 + Math.min(1.1, sp) * 0.45); // stroke rhythm follows cadence
      }
      if (this._sampGain.freewheel) {
        this._sampGain.freewheel.gain.setTargetAtTime(moving && !pedalling ? 1.5 * Math.min(1, 0.25 + sp * 1.2) : 0, t, 0.1);
        rate('freewheel', Math.min(2.2, 0.7 + sp * 1.3)); // ticks speed up with the wheel
      }
      if (this._sampGain.crunch) {
        const soft = this.surface === 'dirt' || this.surface === 'soil';
        const level = typeof rough === 'number' ? (rough > 0.12 ? 0.1 + 0.85 * (rough - 0.12) / 0.88 : 0.04) : (soft ? 0.95 : 0.12); // 4 Dec: scaled by the surface's roughness, near silent on tarmac
        this._sampGain.crunch.gain.setTargetAtTime(moving ? level * Math.pow(Math.min(1, sp), 1.2) : 0, t, 0.15);
        rate('crunch', 0.8 + Math.min(1.2, sp) * 0.4);
      }
      if (this._sampGain.spokes) this._sampGain.spokes.gain.setTargetAtTime(0, t, 0.15); // the old spokes loop stands down
      return;
    }
    if (!this._sampGain.spokes) return;
    const target = onCycle && speed > 0.4 ? (pedalling ? 0.25 : 0.55) * Math.min(1, sp * 1.3) : 0;
    this._sampGain.spokes.gain.setTargetAtTime(target, this.ctx.currentTime, 0.15);
    const src = this._spokesSrc;
    if (src) src.playbackRate.setTargetAtTime(0.7 + sp * 0.9, this.ctx.currentTime, 0.2);
  }

  /** The handlebar bell as a real recording; returns false if it is not loaded (caller falls back to synth). */
  playCycleBell() {
    return this._playSample('bell', 1, 0.97 + Math.random() * 0.06);
  }

  _applyMasterGain() {
    if (!this.started) return;
    this.master.gain.setTargetAtTime(BASE_MASTER_GAIN * this._masterVolume * this._duckFactor * (this._muted ? 0 : 1), this.ctx.currentTime, 0.25);
  }

  /** Pause menu master volume slider (item 8) — 0-1, multiplies every sound at once
   * since everything in this file already routes through `this.master`. */
  setMasterVolume(v) {
    this._masterVolume = Math.max(0, Math.min(1, v));
    this._applyMasterGain();
  }

  /** M key: silences everything without touching the saved slider volume. Returns the new state. */
  toggleMute() { return this.setMuted(!this._muted); }

  isMuted() { return this._muted; }

  /** Sets, saves and shows the mute state (button + M key share this). Returns the new state. */
  setMuted(m) {
    this._muted = !!m;
    try { window.__dopaharMuted = this._muted; } catch (e) { /* no window */ }
    try { localStorage.setItem(MUTE_KEY, this._muted ? '1' : '0'); } catch (e) { /* private mode */ }
    this._applyMasterGain();
    this._syncMuteButton();
    return this._muted;
  }

  _syncMuteButton() {
    const b = typeof document !== 'undefined' && document.getElementById('mute-btn');
    if (!b) return;
    b.classList.toggle('muted', this._muted);
    b.setAttribute('aria-pressed', this._muted ? 'true' : 'false');
    b.setAttribute('aria-label', this._muted ? 'Sound off, tap to turn on' : 'Sound on, tap to mute');
  }

  _wireMuteButton() {
    if (typeof document === 'undefined') return;
    const wire = () => {
      const b = document.getElementById('mute-btn');
      if (!b || b._wired) return;
      b._wired = true;
      b.addEventListener('click', (e) => { e.stopPropagation(); this.toggleMute(); });
      b.addEventListener('pointerdown', (e) => e.stopPropagation()); // never also steers or fires a world tap
      this._syncMuteButton();
      this._addVolumeSlider(b);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire();
  }

  /** Small volume slider beside the mute button; shares the saved 'dopahar_volume' with the pause menu. */
  _addVolumeSlider(btn) {
    if (document.getElementById('volume-mini') || !btn.parentNode) return;
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;justify-content:flex-end;gap:6px;pointer-events:auto;';
    const sl = document.createElement('input');
    sl.type = 'range'; sl.id = 'volume-mini'; sl.min = '0'; sl.max = '1'; sl.step = '0.05';
    sl.value = String(loadSavedVolume(1));
    sl.setAttribute('aria-label', 'Volume');
    sl.style.cssText = 'width:64px;height:16px;margin:0;opacity:0.8;accent-color:#f8ead0;touch-action:none;';
    const stop = (e) => e.stopPropagation();
    sl.addEventListener('pointerdown', stop); sl.addEventListener('click', stop); sl.addEventListener('keydown', stop);
    sl.addEventListener('input', () => {
      const v = parseFloat(sl.value);
      this.setMasterVolume(v); saveVolume(v);
      const menu = document.querySelector('#volume-row input, #settings-volume-row input');
      if (menu) menu.value = String(v);
    });
    btn.parentNode.insertBefore(row, btn);
    row.appendChild(sl); row.appendChild(btn);
    this.setMasterVolume(loadSavedVolume(1));
  }

  /** "Sits under dialogue" (item 8) — the whole mix ducks a bit while the dialogue
   * panel is open, same one master gain, so nothing needs per-sound ducking logic.
   * Safe to call every frame with the same value; setTargetAtTime is a no-op ramp to
   * an unchanged target. */
  setDialogueOpen(isOpen) {
    const factor = isOpen ? 0.55 : 1;
    if (factor === this._duckFactor) return;
    this._duckFactor = factor;
    this._applyMasterGain();
  }

  setWalking(isWalking, speedRatio = 1) {
    this.walking = isWalking;
    this.walkSpeedRatio = speedRatio;
  }

  /** Footstep tone changes with what's underfoot (item 7) — lane dirt, a courtyard's
   * cement, or the field's soil. See src/surfaces.js surfaceAt(). */
  setSurface(surface) {
    this.surface = surface;
  }

  /** Distance (metres) from the player/camera to the halwai — drives the distant
   * radio's fade (item 7). Called once per frame; harmless before start() (no-op). */
  setListenerDistanceToRadio(distanceMetres) {
    if (!this.started || !this._radioGain || !Number.isFinite(distanceMetres)) return;
    // Audible within ~18m, inaudible by ~35m — a soft-knee fade, not a hard cutoff.
    const t = 1 - Math.min(1, Math.max(0, (distanceMetres - 18) / 17));
    this._radioGain.gain.setTargetAtTime(t * 0.05, this.ctx.currentTime, 0.8);
  }

  /** Distance (metres) from the player to the canal channel — drives a soft water
   * murmur that is audible within ~14 m and gone by ~30 m. Harmless before start(). */
  setListenerDistanceToWater(distanceMetres) {
    if (!this.started || !this._waterGain || !Number.isFinite(distanceMetres)) return;
    const t = 1 - Math.min(1, Math.max(0, (distanceMetres - 4) / 26));
    if (this._sampGain.water) { this._sampleGain('water', t * t * 1.3, 0.6); this._waterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.6); return; }
    this._waterGain.gain.setTargetAtTime(t * t * 0.07, this.ctx.currentTime, 0.6);
  }

  /** Distance (metres) to the nearest cattle (gaushala; the dairy is passed in a little farther
   * so it is quieter): the cowbell bed fades in from ~50 m, and moos come at random 9-28 s gaps
   * while it is audible (see update()). Harmless before start() or before the files load. */
  setListenerDistanceToCattle(distanceMetres) {
    if (!this.started || !Number.isFinite(distanceMetres)) return;
    const c = 1 - Math.min(1, Math.max(0, (distanceMetres - 8) / 42));
    this._cattleNear = c;
    this._sampleGain('cattle', c * c * 1.15, 0.8);
  }

  /** Per-place ambience: a single noise bed whose tone and level follow the kind of
   * place the listener is inside (`closeness` 0 at the rim of its radius, 1 at the
   * centre). Bazaar kinds get a low crowd murmur, schools a brighter chatter, fields a
   * touch more wind; anything else fades to silence. Harmless before start(). */
  setPlaceAmbience(kind, closeness) {
    if (!this.started || !this._placeGain) return;
    this._placeKind = kind;
    const profile = { bazaar: [450, 0.03], shop: [560, 0.014], school: [1200, 0.027], field: [300, 0.02] }[kind]; // 9 Nov: ~2/3 of before, duller
    const c = Math.max(0, Math.min(1, closeness));
    const t = this.ctx.currentTime;
    // Recorded place beds, when loaded, take over from the synth noise bed of the same kind.
    const real = { bazaar: ['bazaar', 1.3], shop: ['bazaar', 0.7], school: ['children', 1.3], field: ['wind', 1.1] }[kind];
    let synthOk = true;
    for (const k of ['bazaar', 'children', 'wind']) {
      const on = real && real[0] === k && this._sampGain[k];
      if (this._sampGain[k]) this._sampleGain(k, on ? real[1] * Math.sqrt(c) : 0);
      if (on) synthOk = false;
    }
    if (!synthOk) { this._placeGain.gain.setTargetAtTime(0, t, 0.8); return; }
    if (profile) this._placeFilter.frequency.setTargetAtTime(profile[0], t, 0.8);
    this._placeGain.gain.setTargetAtTime(profile ? profile[1] * Math.sqrt(c) : 0, t, 0.8);
  }

  setVehicle(kind, speedRatio, load = 0) { // load 0..1 (7 Dec, src/groundFeel.js): rough ground under throttle, the engine labours
    this.vehicleKind = kind;
    this.vehicleLoad = load;
    this._vehicleStamp = this.ctx ? this.ctx.currentTime : 0;
    this.vehicleSpeedRatio = kind ? Math.abs(speedRatio) : 0;
    if (!kind && this._creakGain) this._creakGain.gain.value = 0;
  }

  /** Advances the per-frame trigger clocks for discrete sounds. Call once per frame. */
  update(dt) {
    if (!this.started) return;
    const t = this.ctx.currentTime;

    // setVehicle() is called every frame while a vehicle is driven. If it has not been for a moment (the player stepped off,
    // or took the cycle, without the stop call reaching us) the engine must not keep chugging: 9 Nov, tractor sound on the cycle.
    if (this.vehicleKind && t - this._vehicleStamp > 0.25) { this.vehicleKind = null; this.vehicleSpeedRatio = 0; }

    if (this.walking && !this.vehicleKind) {
      const rate = 1.6 + this.walkSpeedRatio * 1.2; // steps/sec
      this._footstepPhase += rate * dt;
      if (this._footstepPhase >= 1) {
        this._footstepPhase -= 1;
        this._playFootstep(t, this.surface);
      }
    }

    // A far-off dog, once in a while (item 7) — rare and quiet enough to read as
    // distant, not next to the player.
    this._dogTimer += dt;
    if (this._dogTimer >= this._nextDogAt) {
      this._dogTimer = 0;
      this._nextDogAt = 18 + Math.random() * 30;
      this._playDistantDog(t);
    }

    // Cattle: a moo now and then while the gaushala / dairy bed is audible, louder the nearer you are.
    this._mooTimer += dt;
    if (this._mooTimer >= this._nextMooAt) {
      this._mooTimer = 0;
      this._nextMooAt = 9 + Math.random() * 19;
      if (this._cattleNear > 0.08) {
        const v = 0.25 + 0.75 * this._cattleNear;
        this._playSample(Math.random() < 0.5 ? 'moo1' : 'moo2', v, 0.9 + Math.random() * 0.18, (Math.random() * 2 - 1) * 0.6);
      }
    }

    // Pressure-cooker whistle from somebody's kitchen: rare (60-150 s), only among houses and shops, always a little distant.
    this._cookerTimer += dt;
    if (this._cookerTimer >= this._nextCookerAt) {
      this._cookerTimer = 0;
      this._nextCookerAt = 60 + Math.random() * 90;
      if (COOKER_KINDS.has(this._placeKind) && !this.vehicleKind) {
        this._playSample('cooker', 0.35 + Math.random() * 0.35, 0.96 + Math.random() * 0.08, (Math.random() * 2 - 1) * 0.85);
      }
    }

    if (this.vehicleKind === 'tractor') {
      const idle = 2.2;
      const max = 7.5;
      const rate = idle + this.vehicleSpeedRatio * (max - idle);
      this._enginePhase += rate * dt;
      if (this._enginePhase >= 1) {
        this._enginePhase -= 1;
        this._playChug(t, Math.min(1, this.vehicleSpeedRatio + 0.35 * (this.vehicleLoad || 0)));
      }
    } else if (this.vehicleKind === 'bike') {
      const rate = 3.5 + this.vehicleSpeedRatio * 6;
      this._enginePhase += rate * dt;
      if (this._enginePhase >= 1) {
        this._enginePhase -= 1;
        this._playThump(t, this.vehicleSpeedRatio);
      }
    } else if (this.vehicleKind === 'cart') {
      if (this._creakGain) {
        const target = this.vehicleSpeedRatio > 0.05 ? 0.06 + this.vehicleSpeedRatio * 0.05 : 0;
        this._creakGain.gain.setTargetAtTime(target, t, 0.3);
      }
      this._bellTimer += dt;
      if (this.vehicleSpeedRatio > 0.1 && this._bellTimer >= this._nextBellAt) {
        this._bellTimer = 0;
        this._nextBellAt = 2.5 + Math.random() * 2.5;
        this._playBell(t);
      }
    }
  }

  // --- one-shot sounds -----------------------------------------------------

  /** Surface changes the footstep's filter/decay (item 7): cement is a brighter, drier
   * tap with a quick decay; soft field soil is duller/lower with a slightly longer,
   * more diffuse decay; lane dirt (the default) sits between the two. */
  _playFootstep(t, surface = 'dirt') {
    // Item 8 mix pass: footsteps fire on almost every step, more often than any other
    // sound in the game, so even a moderate peak reads as loud in practice — trimmed
    // from 0.22-0.25 so they sit under the vehicle/interaction one-shots instead of
    // washing them out.
    const profile =
      surface === 'cement'
        ? { freq: 650, q: 1.4, gain: 0.16, decay: 0.06 }
        : surface === 'tarmac'
          ? { freq: 520, q: 1.1, gain: 0.15, decay: 0.07 }
          : surface === 'soil'
            ? { freq: 140, q: 0.6, gain: 0.16, decay: 0.13 }
            : { freq: 220, q: 0.9, gain: 0.18, decay: 0.09 };

    const noise = this.ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(this.ctx, 0.16);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = profile.freq;
    filter.Q.value = profile.q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(profile.gain, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + profile.decay);
    noise.connect(filter).connect(gain).connect(this.master);
    noise.start(t);
    noise.stop(t + profile.decay + 0.02);
  }

  /** A far-off dog bark (item 7) — heavily low-passed and quiet so it reads as
   * distant, not standing next to the player; 2-4 short barks per occurrence. */
  _playDistantDog(t) {
    const barks = 2 + Math.floor(Math.random() * 3);
    for (let i = 0; i < barks; i++) {
      const bt = t + i * (0.16 + Math.random() * 0.06);
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const baseFreq = 260 + Math.random() * 40;
      osc.frequency.setValueAtTime(baseFreq, bt);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, bt + 0.09);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900; // distant — no bright bite
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, bt);
      gain.gain.exponentialRampToValueAtTime(0.045, bt + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, bt + 0.12);
      osc.connect(filter).connect(gain).connect(this.master);
      osc.start(bt);
      osc.stop(bt + 0.14);
    }
  }

  _playChug(t, speedRatio) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 45 + speedRatio * 40;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 300;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    // Item 8 mix pass: was 0.5, the loudest one-shot in the whole file by a wide
    // margin (footsteps peak ~0.18, everything else under 0.2) — the tractor engine
    // firing every ~0.13-0.45s at that level dominated any other sound near it.
    gain.gain.exponentialRampToValueAtTime(0.28, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    osc.connect(filter).connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  _playThump(t, speedRatio) {
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = 90 + speedRatio * 30;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    // Item 8 mix pass: was 0.35, same reasoning as the tractor chug above.
    gain.gain.exponentialRampToValueAtTime(0.22, t + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  _playBell(t) {
    if (this._playSample('bell', 0.7, 1.3)) return; // school / cart bell: the recorded bell, pitched up and softer
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 1600;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.18, t + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.55);
  }

  /** Public wrapper for the school bell interaction point (item 5) — reuses the same
   * bell strike as the cart's rhythm bell. */
  ringBell() {
    if (!this.started) return;
    this._playBell(this.ctx.currentTime);
  }

  /** "camera settles, ambience rises" while sitting (item 5) — a slow, smooth swell
   * of the wind bed rather than a new sound, so it stays subtle. */
  /** Dusk crickets: a high pulsing noise bed that fades in as the day progresses (0..1). */
  setDayProgress(p) {
    if (!this.started || !this._cricketGain) return;
    const g = Math.max(Math.max(0, Math.min(1, (p - 0.6) / 0.4)) * 0.022, (this._night || 0) * 0.045);
    this._cricketGain.gain.setTargetAtTime(g, this.ctx.currentTime, 1.5);
  }

  /** Night bed (0..1): crickets come right up, wind drops. Read by setDayProgress each frame. */
  setNight(m) {
    this._night = m;
    if (!this.started || !this._windGain) return;
    this._windGain.gain.setTargetAtTime(0.024 * (1 - 0.5 * m) * (this._windMul ?? 1), this.ctx.currentTime, 0.8);
  }

  setSitting(sitting) {
    if (!this.started || !this._windGain) return;
    this._windGain.gain.setTargetAtTime((sitting ? 0.045 : 0.024) * (this._windMul ?? 1), this.ctx.currentTime, 0.6);
  }

  /** A sizzling-oil bed for the halwai's short "packing the jalebi" wait (item 3) —
   * filtered noise, ramped in/out over `duration` seconds so it doesn't click. */
  playFrying(duration = 1.8) {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(this.ctx, duration);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 3200;
    filter.Q.value = 0.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.12, t + 0.15);
    gain.gain.setValueAtTime(0.12, t + Math.max(0.15, duration - 0.3));
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    noise.connect(filter).connect(gain).connect(this.master);
    noise.start(t);
    noise.stop(t + duration + 0.05);
  }

  /** A short pump-handle creak followed by a splash, for the hand pump interaction
   * (item 5 of the current queue) — same filtered-noise-burst technique as
   * playFrying above, just shaped differently (rising bandpass, then a lowpassed
   * splash right after). */
  playPump() {
    if (!this.started) return;
    const t = this.ctx.currentTime;

    const creak = this.ctx.createBufferSource();
    creak.buffer = createNoiseBuffer(this.ctx, 0.4);
    const creakFilter = this.ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.setValueAtTime(500, t);
    creakFilter.frequency.exponentialRampToValueAtTime(1400, t + 0.3);
    creakFilter.Q.value = 4;
    const creakGain = this.ctx.createGain();
    creakGain.gain.setValueAtTime(0.0001, t);
    creakGain.gain.exponentialRampToValueAtTime(0.1, t + 0.08);
    creakGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    creak.connect(creakFilter).connect(creakGain).connect(this.master);
    creak.start(t);
    creak.stop(t + 0.4);

    const splash = this.ctx.createBufferSource();
    splash.buffer = createNoiseBuffer(this.ctx, 0.5);
    const splashFilter = this.ctx.createBiquadFilter();
    splashFilter.type = 'lowpass';
    splashFilter.frequency.value = 2200;
    const splashGain = this.ctx.createGain();
    splashGain.gain.setValueAtTime(0.0001, t + 0.3);
    splashGain.gain.exponentialRampToValueAtTime(0.14, t + 0.38);
    splashGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.75);
    splash.connect(splashFilter).connect(splashGain).connect(this.master);
    splash.start(t + 0.3);
    splash.stop(t + 0.8);
  }

  // --- Side-job sound helpers (docs/MISSIONS_PLAN.md). `vol` 0-1 scales a sound for the sound-radar fade with distance. ---
  /** A short pitched blip: a tone with a fast attack/exponential decay. */
  playBlip(freq = 660, duration = 0.14, vol = 1, type = 'sine') {
    if (!this.started || vol <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.16 * vol, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + duration + 0.05);
  }

  /** The kulfiwala's handbell: two quick bright dings. */
  playCartBell(vol = 1) {
    if (!this.started) return;
    this.playBlip(2300, 0.35, vol, 'triangle');
    setTimeout(() => this.playBlip(3100, 0.4, vol, 'triangle'), 140);
  }

  /** A soft dull thump (the chakki's motor, a thrown gilli landing). */
  playThump(vol = 1, freq = 70) {
    if (!this.started || vol <= 0.01) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.6, t);
    osc.frequency.exponentialRampToValueAtTime(freq, t + 0.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.28 * vol, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  /** A bright glassy click (marbles knocking). */
  playClack(vol = 1) {
    this.playBlip(1800 + Math.random() * 500, 0.06, vol * 0.8, 'square');
  }

  /** Kids cheering / shouting in the distance: a band-passed noise swell. */
  playCheer(vol = 1, duration = 0.9) {
    if (!this.started || vol <= 0.01) return;
    const t = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = createNoiseBuffer(this.ctx, duration);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.linearRampToValueAtTime(1700, t + duration * 0.5);
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.1 * vol, t + duration * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    noise.connect(filter).connect(gain).connect(this.master);
    noise.start(t);
    noise.stop(t + duration + 0.05);
  }

  /** Sabzi shop's pan-balance weighing (shop interactions task) — a short metallic
   * creak as the beam tips, then a soft settling thud. Same filtered-noise-burst
   * technique as playPump above. */
  playWeighingScale() {
    if (!this.started) return;
    const t = this.ctx.currentTime;

    const creak = this.ctx.createBufferSource();
    creak.buffer = createNoiseBuffer(this.ctx, 0.3);
    const creakFilter = this.ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.setValueAtTime(900, t);
    creakFilter.frequency.exponentialRampToValueAtTime(500, t + 0.25);
    creakFilter.Q.value = 6;
    const creakGain = this.ctx.createGain();
    creakGain.gain.setValueAtTime(0.0001, t);
    creakGain.gain.exponentialRampToValueAtTime(0.09, t + 0.05);
    creakGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    creak.connect(creakFilter).connect(creakGain).connect(this.master);
    creak.start(t);
    creak.stop(t + 0.32);

    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(180, t + 0.28);
    thud.frequency.exponentialRampToValueAtTime(90, t + 0.42);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, t + 0.28);
    thudGain.gain.exponentialRampToValueAtTime(0.15, t + 0.31);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    thud.connect(thudGain).connect(this.master);
    thud.start(t + 0.28);
    thud.stop(t + 0.52);
  }

  /** Bangle shop's signature interaction — a bright cluster of short glass-like
   * chimes (a handful of high sine tones, staggered), same oscillator technique as
   * _playBell above. */
  playBangleJingle() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const freqs = [2400, 2800, 3100, 2600, 3400];
    freqs.forEach((freq, i) => {
      const start = t + i * 0.045;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.06, start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain).connect(this.master);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  }

  /** M7's "knock mangoes down" interaction — a short, soft, low thud (a branch
   * shake, not an impact), same low-sine-drop technique as playWeighingScale's
   * own thud above. */
  playMangoThud() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    const thud = this.ctx.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(140, t);
    thud.frequency.exponentialRampToValueAtTime(70, t + 0.16);
    const thudGain = this.ctx.createGain();
    thudGain.gain.setValueAtTime(0.0001, t);
    thudGain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    thud.connect(thudGain).connect(this.master);
    thud.start(t);
    thud.stop(t + 0.24);

    const rustle = this.ctx.createBufferSource();
    rustle.buffer = createNoiseBuffer(this.ctx, 0.3);
    const rustleFilter = this.ctx.createBiquadFilter();
    rustleFilter.type = 'highpass';
    rustleFilter.frequency.value = 1800;
    const rustleGain = this.ctx.createGain();
    rustleGain.gain.setValueAtTime(0.0001, t);
    rustleGain.gain.exponentialRampToValueAtTime(0.04, t + 0.03);
    rustleGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    rustle.connect(rustleFilter).connect(rustleGain).connect(this.master);
    rustle.start(t);
    rustle.stop(t + 0.32);
  }

  _playBirdChirp() {
    if (!this.started) return;
    const t = this.ctx.currentTime;
    // Mostly sparrow chirps, now and then a koel's rising two-note whistle or a distant
    // crow's caw, so the afternoon bed does not repeat one identical call.
    // Distance: every call is far or very far (soft and dulled), never in the ear. Own gain + lowpass per call, panned off-centre.
    if (!this._birdOut) {
      this._birdLp = this.ctx.createBiquadFilter(); this._birdLp.type = 'lowpass';
      this._birdOut = this.ctx.createGain();
      this._birdPan = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
      this._birdLp.connect(this._birdOut);
      if (this._birdPan) { this._birdOut.connect(this._birdPan); this._birdPan.connect(this.master); } else this._birdOut.connect(this.master);
    }
    const dist = 0.3 + Math.random() * 0.7; // 0.3 near .. 1 far
    this._birdOut.gain.value = 0.55 * (1.15 - dist);
    this._birdLp.frequency.value = 5200 - dist * 3200;
    if (this._birdPan) this._birdPan.pan.value = (Math.random() * 2 - 1) * 0.8;
    const r = Math.random();
    // Koel (real recording, low-passed at 7 kHz): ~1 call in 6, and often answered by a second "ku-oo" a few seconds later.
    if (r >= 0.7 && r < 0.88 && this._samples.koel) {
      const kv = 0.6 * (1.15 - dist), kp = (Math.random() * 2 - 1) * 0.8;
      this._playSample('koel', kv, 0.97 + Math.random() * 0.06, kp);
      if (Math.random() < 0.45) setTimeout(() => this._playSample('koel', kv * 0.9, 1.0 + Math.random() * 0.05, kp), 4000 + Math.random() * 3000);
      setTimeout(() => this._playBirdChirp(), 20000 + Math.random() * 70000);
      return;
    }
    // Real recordings first (low-passed at 7 kHz when made); synth calls below are the fallback.
    if (r < 0.7 && (this._samples.birds1 || this._samples.birds2 || this._samples.birds3)) {
      const keys = ['birds1', 'birds2', 'birds3'].filter((k) => this._samples[k]);
      const vol = 0.55 * (1.15 - dist);
      this._playSample(keys[Math.floor(Math.random() * keys.length)], vol, 0.95 + Math.random() * 0.1, (Math.random() * 2 - 1) * 0.8);
      setTimeout(() => this._playBirdChirp(), 20000 + Math.random() * 70000); // rare: 20-90 s
      return;
    }
    if (r > 0.9 && this._samples.crow) {
      this._playSample('crow', 0.5 * (1.15 - dist), 0.9 + Math.random() * 0.2, (Math.random() * 2 - 1) * 0.8);
      setTimeout(() => this._playBirdChirp(), 20000 + Math.random() * 70000);
      return;
    }
    if (r < 0.3) this._playChirpNote(t, 1900 + Math.random() * 900); // sparrow, one note
    else if (r < 0.5) { // bulbul: three uneven notes
      const f = 1500 + Math.random() * 500;
      this._playChirpNote(t, f);
      this._playChirpNote(t + 0.17 + Math.random() * 0.1, f * 1.12);
      this._playChirpNote(t + 0.42 + Math.random() * 0.2, f * 0.95);
    } else if (r < 0.65) { // myna / babbler: a rough run of low chirps
      const n = 3 + Math.floor(Math.random() * 3), f = 1100 + Math.random() * 400;
      for (let i = 0; i < n; i++) this._playChirpNote(t + i * (0.11 + Math.random() * 0.08), f * (0.9 + Math.random() * 0.25));
    } else if (r < 0.82) this._playKoel(t);
    else if (r < 0.92) this._playCaw(t);
    else this._playChirpNote(t, 2600 + Math.random() * 700); // a lone high call

    setTimeout(() => this._playBirdChirp(), 8000 + Math.random() * 32000); // 8-40 s apart, never on a beat
  }

  _playChirpNote(t, startFreq) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 1.4, t + 0.06);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.9, t + 0.14);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.045, t + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(this._birdLp || this.master);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  /** Koel: "ku-OO", a low soft note then a longer higher one gliding up. */
  _playKoel(t) {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(900, t);
    osc.frequency.setValueAtTime(900, t + 0.22);
    osc.frequency.exponentialRampToValueAtTime(1500, t + 0.62);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.035, t + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.012, t + 0.2);
    gain.gain.exponentialRampToValueAtTime(0.04, t + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
    osc.connect(gain).connect(this._birdLp || this.master);
    osc.start(t);
    osc.stop(t + 0.75);
  }

  /** Far crow: two short nasal caws, band-passed sawtooth. */
  _playCaw(t) {
    for (let i = 0; i < 2; i++) {
      const s = t + i * 0.32;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, s);
      osc.frequency.exponentialRampToValueAtTime(300, s + 0.2);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1100;
      filter.Q.value = 1.2;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.exponentialRampToValueAtTime(0.03, s + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.22);
      osc.connect(filter).connect(gain).connect(this._birdLp || this.master);
      osc.start(s);
      osc.stop(s + 0.25);
    }
  }

  // --- ambience --------------------------------------------------------------

  _startAmbience() {
    // Wind bed: looping filtered noise, very low and steady.
    const wind = this.ctx.createBufferSource();
    wind.buffer = createNoiseBuffer(this.ctx, 4);
    wind.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 380; // duller = further away
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.024;
    wind.connect(windFilter).connect(windGain).connect(this.master);
    wind.start();
    this._windGain = windGain; // adjustable target for setSitting()

    // Cart creak: a second, quieter noise bed, filtered narrower and gated to 0 until
    // a cart is being driven (see update()).
    const creak = this.ctx.createBufferSource();
    creak.buffer = createNoiseBuffer(this.ctx, 3);
    creak.loop = true;
    const creakFilter = this.ctx.createBiquadFilter();
    creakFilter.type = 'bandpass';
    creakFilter.frequency.value = 700;
    creakFilter.Q.value = 1.5;
    this._creakGain = this.ctx.createGain();
    this._creakGain.gain.value = 0;
    creak.connect(creakFilter).connect(this._creakGain).connect(this.master);
    creak.start();

    setTimeout(() => this._playBirdChirp(), 8000 + Math.random() * 12000);

    // Crickets: band-passed noise gated by a ~14 Hz square LFO; silent until dusk.
    const cr = this.ctx.createBufferSource();
    cr.buffer = createNoiseBuffer(this.ctx, 3);
    cr.loop = true;
    const crFilter = this.ctx.createBiquadFilter();
    crFilter.type = 'bandpass';
    crFilter.frequency.value = 4600;
    crFilter.Q.value = 14;
    const crPulse = this.ctx.createGain();
    crPulse.gain.value = 0.5;
    const lfo = this.ctx.createOscillator();
    lfo.type = 'square';
    lfo.frequency.value = 14;
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.value = 0.5;
    lfo.connect(lfoDepth).connect(crPulse.gain);
    this._cricketGain = this.ctx.createGain();
    this._cricketGain.gain.value = 0;
    cr.connect(crFilter).connect(crPulse).connect(this._cricketGain).connect(this.master);
    cr.start();
    lfo.start();

    // Faint distant radio near the halwai (item 7): narrow-band noise (a muffled,
    // AM-ish tone) with a slow amplitude wobble so it reads as indistinct chatter/
    // music rather than pure noise. Always playing, gain-only fade driven by listener
    // distance (setListenerDistanceToRadio, called from main.js each frame) — a
    // continuously-running loop is simpler and click-free than starting/stopping it
    // as the player wanders in and out of range.
    const radio = this.ctx.createBufferSource();
    radio.buffer = createNoiseBuffer(this.ctx, 5);
    radio.loop = true;
    const radioFilter = this.ctx.createBiquadFilter();
    radioFilter.type = 'bandpass';
    radioFilter.frequency.value = 1100;
    radioFilter.Q.value = 3;
    const radioWobble = this.ctx.createOscillator();
    radioWobble.type = 'sine';
    radioWobble.frequency.value = 4.2;
    const radioWobbleGain = this.ctx.createGain();
    radioWobbleGain.gain.value = 0.4;
    const radioWobbleBase = this.ctx.createConstantSource();
    radioWobbleBase.offset.value = 0.6;
    const radioAmpGain = this.ctx.createGain();
    radioWobble.connect(radioWobbleGain).connect(radioAmpGain.gain);
    radioWobbleBase.connect(radioAmpGain.gain);
    this._radioGain = this.ctx.createGain();
    this._radioGain.gain.value = 0; // starts silent; setListenerDistanceToRadio ramps it
    radio.connect(radioFilter).connect(radioAmpGain).connect(this._radioGain).connect(this.master);
    radio.start();
    radioWobble.start();
    radioWobbleBase.start();

    // Place bed: tone and level set by setPlaceAmbience(); a slow swell keeps it from
    // reading as steady hiss.
    const place = this.ctx.createBufferSource();
    place.buffer = createNoiseBuffer(this.ctx, 5);
    place.loop = true;
    this._placeFilter = this.ctx.createBiquadFilter();
    this._placeFilter.type = 'bandpass';
    this._placeFilter.Q.value = 0.9;
    const placeSwell = this.ctx.createOscillator();
    placeSwell.frequency.value = 0.21;
    const placeSwellGain = this.ctx.createGain();
    placeSwellGain.gain.value = 0.3;
    const placeBase = this.ctx.createConstantSource();
    placeBase.offset.value = 0.7;
    const placeAmp = this.ctx.createGain();
    placeAmp.gain.value = 0;
    placeSwell.connect(placeSwellGain).connect(placeAmp.gain);
    placeBase.connect(placeAmp.gain);
    this._placeGain = this.ctx.createGain();
    this._placeGain.gain.value = 0;
    place.connect(this._placeFilter).connect(placeAmp).connect(this._placeGain).connect(this.master);
    place.start();
    placeSwell.start();
    placeBase.start();

    // Canal water: band-passed noise with a slow swell, silent until the player is near
    // the channel (setListenerDistanceToWater, called each frame from main.js).
    const water = this.ctx.createBufferSource();
    water.buffer = createNoiseBuffer(this.ctx, 4);
    water.loop = true;
    const waterFilter = this.ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.value = 900;
    waterFilter.Q.value = 0.7;
    const waterSwell = this.ctx.createOscillator();
    waterSwell.frequency.value = 0.35;
    const waterSwellGain = this.ctx.createGain();
    waterSwellGain.gain.value = 0.25;
    const waterBase = this.ctx.createConstantSource();
    waterBase.offset.value = 0.75;
    const waterAmp = this.ctx.createGain();
    waterAmp.gain.value = 0;
    waterSwell.connect(waterSwellGain).connect(waterAmp.gain);
    waterBase.connect(waterAmp.gain);
    this._waterGain = this.ctx.createGain();
    this._waterGain.gain.value = 0;
    water.connect(waterFilter).connect(waterAmp).connect(this._waterGain).connect(this.master);
    water.start();
    waterSwell.start();
    waterBase.start();
  }
}
