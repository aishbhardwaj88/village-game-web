import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { getGLTFLoader } from './loaders.js';
import { requestColliderRebuild } from './collision.js';
import { placeBoardsMesh } from './placeBoards.js';
import { ANCHORS, pt } from './anchors.js';
import { STAGED_PLACES, stagingPos } from './stagedPlaces.js';
import { addPlaceGreenery } from './stagedGreenery.js';
import { createCattleHerd } from './animals.js';
import { addLanterns } from './lanterns.js';
import { floatGeometry } from './pots.js';
import { addSchoolProps } from './schoolProps.js';
import { isDevMode } from './ui.js';
import { batchPlaceModel } from './placeBatch.js';
import { loadKitModels, placeKitHouses, KIT_TYPES } from './houseKit.js';
import { loadRaw } from './materials.js';

/**
 * The STAGING YARD (art director, 25 Oct 2026): she is going to rearrange the map herself, so every newly built place
 * from `Places V1/` stands on its own pad in empty ground east of the mandi. Grid origin (320, -160), 80 m spacing,
 * 6 columns per row: place n is at x = 320 + 80 * (n % 6), z = -160 + 80 * floor(n / 6). The old in-game version of a
 * replaced place stays where it was; nothing here overlaps anything. The table of places is src/stagedPlaces.js.
 *
 * Each place is ONE Blender model (tools/blender/build_<place>.py -> public/assets/models/<model>.glb) in site-local
 * metres with the front toward +z. Collision is derived from the visible model (src/autoColliders.js), nothing is
 * hand-boxed, so doors, windows and gaps are exactly what you see.
 */
const sharedMats = new Map();
// 24 Nov fix (efficiency audit B2): this used to open its own private TextureLoader,
// unbusted, at the exact same public/assets/textures/<set>/ paths materials.js's
// getTiledMaterial()/loadRaw() already fetches (busted, shared-cached) for every
// non-staged building using the same material set - so any set used by both a
// staged place and a regular building downloaded twice. Routes through the one
// shared, cache-busted, dedup-by-URL loader instead; no behaviour change (loadRaw
// already returns a cached Texture per clean url, same as the old rawTex map did).
function setTexture(set, kind) {
  const url = `assets/textures/${set}/${set}_${kind}.webp`;
  return loadRaw(url, kind === 'color');
}
/**
 * Staged models ship WITHOUT texture copies (tools/strip-textures.mjs): each material's extras name its CC0 set and repeat, and the
 * shared maps from public/assets/textures/<set>/ are applied here. One material per (set, repeat) for the whole yard; vertex colours carry
 * the tint + baked AO exactly as in the Blender export.
 */
function sharedSetMaterial(set, repeat, src) {
  const key = set + '|' + repeat;
  let m = sharedMats.get(key);
  if (m) return m;
  const mk = (kind) => { const t = setTexture(set, kind).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8; return t; };
  m = new THREE.MeshStandardMaterial({ map: mk('color'), normalMap: mk('normal'), roughnessMap: mk('roughness'), roughness: 1, metalness: set === 'metal' ? 0.6 : 0, vertexColors: true });
  m.name = src.name;
  if (src.name !== 'hb_decal' && src.name !== 'hb_flag' && !src.transparent) m.userData.placeBatchable = true;
  if (set === 'plaster' || set === 'brick' || set === 'wood' || set === 'thatch' || set === 'tin' || set === 'terracotta' || set === 'concrete') addWeathering(m, set);
  sharedMats.set(key, m);
  return m;
}

/**
 * Flat paint reads as CG: break it up in WORLD space (so every wall of every place differs from its neighbour, no extra textures,
 * no extra draw calls). Low-frequency mottling (about +-14% value, a little hue drift), a damp/dust band over the bottom 0.7 m
 * and faint rain-streak columns under the eaves. Brick gets the mottling only so single bricks keep reading.
 */
function addWeathering(m, set) {
  const mottle = set === 'brick' ? 0.10 : set === 'thatch' ? 0.12 : 0.16;
  const grime = set === 'brick' ? 0.15 : 0.32;
  const streak = set === 'plaster' ? 0.10 : 0.0;
  const boost = set === 'plaster' ? 1.4 : set === 'brick' ? 1.3 : set === 'tin' ? 1.9 : set === 'wood' ? 2.6 : set === 'concrete' ? 1.5 : 1.0;   // the scan's albedo averages ~0.5 linear, so a 'white' tint rendered grey; this lets the tint BE the wall colour
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWxyz;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wp_ = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp_ = instanceMatrix * wp_;
        #endif
        #ifdef USE_BATCHING
          wp_ = batchingMatrix * wp_;
        #endif
        vWxyz = (modelMatrix * wp_).xyz;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWxyz;
        float wh_(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
        float wn_(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(wh_(i), wh_(i + vec3(1,0,0)), f.x), mix(wh_(i + vec3(0,1,0)), wh_(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(wh_(i + vec3(0,0,1)), wh_(i + vec3(1,0,1)), f.x), mix(wh_(i + vec3(0,1,1)), wh_(i + vec3(1,1,1)), f.x), f.y), f.z);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        #if defined( USE_NORMALMAP_TANGENTSPACE ) || defined( USE_NORMALMAP_OBJECTSPACE )
        {   // normal strength is never uniform: patches where dust/render fills the relief (flatter) and patches where it is crisp
          float ns_ = 0.55 + 0.6 * wn_(vWxyz * 0.7 + 63.0);
          normal = normalize( mix( nonPerturbedNormal, normal, ns_ ) );
        }
        #endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {   // roughness is never one value: large-scale patches (dust, damp, wear) plus fine grain, and a slightly damper (glossier) plinth band
          float rn_ = wn_(vWxyz * 0.8 + 41.0) * 0.65 + wn_(vWxyz * 5.3 + 17.0) * 0.35;
          float damp_ = 1.0 - smoothstep(0.0, 0.5, vWxyz.y);
          roughnessFactor = clamp(roughnessFactor * (0.84 + 0.30 * rn_) - 0.07 * damp_ * rn_, 0.5, 1.0);
        }
        ${set === 'tin' ? 'roughnessFactor = max(roughnessFactor, 0.62);   // weathered galvanised sheet is dull, not mirror-bright' : ''}
        ${set === 'thatch' ? 'roughnessFactor = 1.0;   // her 24 Nov playtest note: haystacks read shiny - dry straw is never shiny, roughness 1, no specular, fully matte' : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          diffuseColor.rgb *= ${set === 'thatch' ? 'vec3(4.0, 3.4, 2.5)' : boost.toFixed(2)};   // thatch scan is a neutral dark grey: warm it to straw
          ${set === 'brick' ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))), diffuseColor.rgb, 0.8);   // her brick is paler and patchier than the scan tint' : ''}
          ${set === 'brick' ? `
          {   // per-brick variation: the scan is one even red. 14 courses and ~4.8 bricks per course per tile; cells are only roughly brick-aligned (lengths vary), which reads as patchy fired clay
            vec2 bt_ = vMapUv * vec2(4.8, 14.0);
            float row_ = floor(bt_.y);
            vec2 cell_ = vec2(floor(bt_.x + wh_(vec3(row_, 3.0, 1.0)) * 4.8), row_);
            float r1_ = wh_(vec3(cell_, 7.0)), r2_ = wh_(vec3(cell_, 13.0));
            diffuseColor.rgb *= 0.80 + 0.36 * r1_;                                   // lighter / darker bricks
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.62, 0.55, 0.52), step(0.93, r2_) * 0.8);   // the odd overburnt dark brick
            diffuseColor.rgb *= vec3(1.0 + (r2_ - 0.5) * 0.14, 1.0, 1.0 - (r2_ - 0.5) * 0.12);   // hue drift orange to brown
            // chipped bricks: about one in five has a ragged-edged pale, dusty bite out of its edge (broken face shows the lighter core)
            vec2 bf_ = vec2(fract(bt_.x + wh_(vec3(row_, 3.0, 1.0)) * 4.8), fract(bt_.y));
            float ed_ = min(min(bf_.x, 1.0 - bf_.x) * 0.5, min(bf_.y, 1.0 - bf_.y));   // distance to nearest brick edge, roughly isotropic
            float r3_ = wh_(vec3(cell_, 29.0));
            float rag_ = wn_(vec3(vMapUv * 60.0, 4.0));
            float chip_ = step(0.8, r3_) * (1.0 - smoothstep(0.05, 0.16, ed_ + (rag_ - 0.5) * 0.12));
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * vec3(1.18, 1.0, 0.86), chip_ * 0.7);
          }` : ''}
          float flat_ = ${set === 'plaster' ? 'smoothstep(0.7, 0.95, abs(normalize(cross(dFdx(vWxyz), dFdy(vWxyz))).y))' : '0.0'};   // upward faces (slabs, forecourts, flat roofs): pale clean concrete in her drawings, so damp/mottle patches are mostly suppressed
          float n1 = wn_(vWxyz * 0.55) * 0.6 + wn_(vWxyz * 2.1) * 0.4;
          diffuseColor.rgb *= 1.0 + (n1 - 0.5) * ${(mottle * 4).toFixed(3)} * (1.0 - 0.7 * flat_);
          diffuseColor.r *= 1.0 + (wn_(vWxyz * 0.3 + 7.0) - 0.5) * 0.06;
          float low = 1.0 - smoothstep(0.0, 0.7, vWxyz.y);
          diffuseColor.rgb *= 1.0 - low * ${grime.toFixed(3)} * (0.5 + 0.5 * wn_(vWxyz * 1.7 + 3.0));
          {   // splashed-up dust: ragged top edge (0.25-1.1 m), brown-grey, desaturates and dulls fresh plinth paint
            float edge_ = 0.25 + 0.85 * wn_(vec3(vWxyz.x * 1.6 + vWxyz.z * 1.6, 0.0, 9.0));
            float dust_ = (1.0 - smoothstep(edge_ * 0.55, edge_, vWxyz.y)) * ${set === 'brick' ? '0.35' : '0.62'};
            vec3 dc_ = vec3(dot(diffuseColor.rgb, vec3(0.333))) * vec3(0.86, 0.72, 0.55);
            diffuseColor.rgb = mix(diffuseColor.rgb, dc_, dust_);
          }
          ${set === 'plaster' ? `
          {   // plinth edge wear: knocked-off paint in ragged flecks that thin out with height, showing grey cement beneath (no geometry)
            float wear_ = wn_(vWxyz * 9.0 + 31.0) * 0.6 + wn_(vWxyz * 23.0 + 5.0) * 0.4;
            float chip_ = smoothstep(0.62, 0.74, wear_) * (1.0 - smoothstep(0.08, 0.5, vWxyz.y)) * (1.0 - flat_);
            diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * vec3(0.78, 0.76, 0.72), 0.7 * chip_);
          }` : ''}
          float col = wn_(vec3(vWxyz.x * 6.0 + vWxyz.z * 6.0, 0.0, 1.0)) * smoothstep(0.0, 2.5, vWxyz.y);
          diffuseColor.rgb *= 1.0 - ${streak.toFixed(3)} * col * col * wn_(vec3(vWxyz.x + vWxyz.z, vWxyz.y * 0.4, 5.0));
          ${set === 'plaster' ? `
          float st_ = smoothstep(0.58, 0.8, wn_(vWxyz * vec3(0.9, 0.5, 0.9) + 11.0));   // damp/soot stain patches
          diffuseColor.rgb *= 1.0 - 0.30 * st_ * (1.0 - 0.8 * flat_);
          float pe_ = smoothstep(0.66, 0.85, wn_(vWxyz * vec3(2.4, 2.4, 2.4) + 23.0));  // paint worn through to a duller patch
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.9, 0.84, 0.74), 0.55 * pe_ * (1.0 - 0.8 * flat_));
          float hi_ = smoothstep(2.2, 4.0, vWxyz.y);   // sun-bleached near the top
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 1.08, 0.25 * hi_);` : ''}
          ${set === 'terracotta' ? 'diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * vec3(1.1, 0.95, 0.82), diffuseColor.rgb, 0.45); diffuseColor.rgb *= 1.35;   // her fired clay is muted and dusty, the scan is a saturated orange' : ''}
          ${set === 'wood' ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(diffuseColor.r * 1.0, diffuseColor.g * 0.86, diffuseColor.b * 0.72), 0.6);   // pull the green cast toward warm brown' : ''}
          ${set === 'tin' ? `
          diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.333))), diffuseColor.rgb, 0.5);   // pale weathered whitish-grey
          float ru_ = smoothstep(0.6, 0.85, wn_(vWxyz * vec3(1.3, 1.3, 1.3) + 5.0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, 0.8, 0.62), 0.5 * ru_);   // rust bleed` : ''}
          {   // crevice darkening where a face meets the ground, then keep every albedo physical: no pure black or white, nothing fully saturated
            diffuseColor.rgb *= 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.12, vWxyz.y));
            float lum_ = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(vec3(lum_), diffuseColor.rgb, min(1.0, 0.7 / max(1e-3, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) + 1e-3)));
            diffuseColor.rgb = clamp(diffuseColor.rgb, vec3(0.03), vec3(0.88));
          }
        }`);
  };
  m.customProgramCacheKey = () => 'weather_' + set;
}

/**
 * The old-house wall material for code-built rows (gullies, arm and main-road frontage, chauraha edges): the very shared, weathered
 * library material the abadi rows and kit houses wear (same maps, same addWeathering stains, damp band, chips, sun bleach), at the
 * library repeat from tools/blender/arch.py (plaster 0.5, brick 1.2, cement 0.5). Geometry UVs must be in metres. Masonry sets only;
 * any other set returns null so the caller keeps its getTiledMaterial. Same material object as the staged/kit walls, so these rows
 * join the existing place batch instead of adding a draw call.
 */
const OLD_HOUSE = { plaster: [1.5, 'hb_main'], brick: [1.2, 'hb_brick'], concrete: [1.5, 'hb_cmain'] };
export function oldHouseMaterial(set) {
  const e = OLD_HOUSE[set];
  return e ? sharedSetMaterial(set, e[0], { name: e[1] }) : null;
}

/**
 * Older Blender buildings loaded through the relink plugin (src/sharedTextures.js: house_compound, temple, bazaar, kachcha homestead...)
 * carry their masonry as a relinked plaster/brick/concrete material with only the light dpVar/dpWallGrime hooks, which reads as one flat
 * colour from the saddle (tools/flat-wall-audit.mjs). This puts such a mesh on the shared old-house material by name (oldHouseMaterial),
 * only when its exported repeat IS the library repeat and the geometry carries the vertex colours the shared material needs.
 * Returns true when it swapped. Non-masonry, transparent, multi-material and off-repeat meshes are left alone.
 */
export function useOldHouseMasonry(o) {
  if (!o || !o.isMesh || Array.isArray(o.material) || !o.material) return false;
  const m = o.material, ud = m.userData || {};
  if (m.transparent || !o.geometry || !o.geometry.attributes.color) return false;
  const rl = ud.dopahar_relink;
  const set = ud.dopahar_set || (rl && rl.set);
  const e = OLD_HOUSE[set];
  if (!e) return false;
  const rep = ud.dopahar_repeat ?? (rl && rl.c && rl.c.s ? rl.c.s[0] : null);
  if (rep == null || Math.abs(rep - e[0]) > 1e-3) return false;
  o.material = oldHouseMaterial(set);
  return true;
}

/**
 * One flag only, her order 4 Dec. panchayat_v2.glb bakes a flag cloth (material 'hb_flag'); hide it. The village's one flag is the
 * tiranga on the flag island at the square (src/kit/landProps.js). (primary_school.glb has no flag; its pole was a runtime prop.)
 */
function stripBakedFlags(root) {
  let hadFlag = false;
  root.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.material && o.material.name === 'hb_flag') { o.visible = false; hadFlag = true; } });
  if (hadFlag) stripBakedFlagPole(root);
}

/**
 * Her order 4 Dec: exactly one flag pole in the village (the square). panchayat_v2.glb also bakes the bare roof pole and its ball into the
 * hb_metal mesh (a column 0.14 m wide at model x 0, z -0.5, y 4.95..7.32, measured with gltf-transform). Drops only the triangles whose
 * three corners all lie inside that column (208 of 5864), by rewriting the index; nothing else in the mesh is touched.
 */
function stripBakedFlagPole(root) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material || o.material.name !== 'hb_metal' || !o.geometry || !o.geometry.index) return;
    const g = o.geometry, pos = g.attributes.position, ix = g.index.array, v = new THREE.Vector3();
    const inCol = (i) => { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); return Math.abs(v.x) < 0.2 && Math.abs(v.z + 0.5) < 0.2 && v.y > 4.9; };
    const keep = [];
    for (let k = 0; k < ix.length; k += 3) if (!(inCol(ix[k]) && inCol(ix[k + 1]) && inCol(ix[k + 2]))) keep.push(ix[k], ix[k + 1], ix[k + 2]);
    if (keep.length === ix.length) return;
    g.setIndex(new THREE.BufferAttribute(new ix.constructor(keep), 1));
    g.userData.flagPoleStripped = (ix.length - keep.length) / 3;
  });
}

export function swapShared(o) {
  const ud = o.material && o.material.userData;
  if (ud && ud.dopahar_set) {
    const keepName = o.material.name;
    o.material = sharedSetMaterial(ud.dopahar_set, ud.dopahar_repeat || 1, o.material);
    o.material.name = keepName;
  }
}

/** Adds the lantern geometry in `sink` (material -> group-local geometries) to the model's mesh of the same material; any material the model lacks, or whose attributes do not match, gets its own mesh as before. */
function foldLanterns(group, model, sink, name) {
  group.updateWorldMatrix(true, true);
  const leftovers = new Map();
  const made = [];
  let n = 0;
  for (const [mat, list] of sink) {
    let target = null;
    if (model) model.traverse((o) => { if (!target && o.isMesh && !o.isInstancedMesh && o.material === mat) target = o; });
    let merged = null;
    if (target) {
      const toLocal = new THREE.Matrix4().copy(target.matrixWorld).invert().multiply(group.matrixWorld);
      const extra = list.map((g) => g.clone().applyMatrix4(toLocal));
      try { merged = mergeGeometries([floatGeometry(target.geometry), ...extra]); } catch (e) { merged = null; }
    }
    if (merged) { target.geometry = merged; target.userData.mergedStatic = true; continue; }
    leftovers.set(mat, list);
  }
  for (const [mat, list] of leftovers) {
    const mesh = new THREE.Mesh(mergeGeometries(list), mat);
    mesh.name = `${name}_${n++}`;
    mesh.receiveShadow = true;
    group.add(mesh);
    made.push(mesh);
  }
  requestColliderRebuild();
  return made;
}

/** Places whose model draws through the village-wide batches (src/placeBatch.js). */
const BATCHED_PLACES = new Set(['yard_post', 'yard_chakki', 'yard_panchayat', 'yard_tvhouse', 'yard_chaupal', 'yard_paani_tanki', 'yard_school', 'yard_dairy', 'yard_gurukul', 'yard_bus_adda', 'yard_ration', 'yard_petrol', 'yard_dharam_kanta', 'yard_akhada', 'yard_tubewell', 'yard_volleyball', 'yard_khel', 'yard_puncture', 'yard_bhatta', 'yard_khalihan', 'yard_matboard']);

function createStagedPlace(def) {
  const a = ANCHORS[def.id];
  const group = new THREE.Group();
  group.name = def.zone;
  group.position.set(a.x, 0, a.z);
  group.rotation.y = a.ry || 0;
  if (def.boards.length) group.add(placeBoardsMesh(def.boards, def.zone + '_boards'));
  if (def.custom === 'houseKit') {
    // the 8 house types, instanced: row 1 = each type once (wall to wall), row 2 across a 12 m lane facing back with different widths + tints
    loadKitModels().then((models) => {
      for (const m of Object.values(models)) m.traverse((o) => { if (o.isMesh) swapShared(o); });
      const types = Object.keys(KIT_TYPES);
      const row = (z, ry, order, widths, tints) => {
        let total = 0;
        const items = order.map((t, i) => { const w = KIT_TYPES[t].hw * 2 * widths[i]; total += w + 0.5; return { t, w, i }; });
        let x = -total / 2;
        return items.map(({ t, w, i }) => { x += w / 2; const p = { type: t, x: ry ? -x : x, z, ry, sx: widths[i], tint: tints[i] }; x += w / 2 + 0.5; return p; });
      };
      const P = [0xf4c7c3, 0xf2c9a0, 0xc7e6d2, 0xf1e6b8, 0xf6e7a0, 0xc4d5ea, 0xf4c7c3, 0xf2c9a0];
      const placements = [
        ...row(-12, 0, types, [1, 1, 1, 1, 1, 1, 1, 1], P),
        ...row(12, Math.PI, ['c', 'd', 'b', 'e', 'a', 'f', 'd'], [1.1, 0.92, 1.12, 0.9, 1.15, 0.95, 1.05], [P[3], P[2], P[0], P[5], P[1], P[4], P[6]]),
      ];
      placeKitHouses(group, models, placements);
      requestColliderRebuild();
    }).catch((err) => console.warn('house kit did not load', err));
    return group;
  }
  addPlaceGreenery(group, def, STAGED_PLACES.indexOf(def) + 1);
  const lanternSink = def.lanterns || def.props ? new Map() : null; // (also takes the school props) lantern geometry per material, folded into the place model's own mesh of that material (saves a draw call per material per place)
  const lanternsDone = def.lanterns ? addLanterns(group, def.lanterns, def.zone + '_lanterns', lanternSink) : Promise.resolve(); // day props, place-local
  const modelDone = getGLTFLoader().loadAsync(`assets/models/${def.model}.glb`).then((gltf) => {
    const m = gltf.scene;
    m.name = def.zone + '_model';
    stripBakedFlags(m); // one flag only, her order 4 Dec
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; swapShared(o); } });
    group.add(m);
    requestColliderRebuild(); // the model lands after its load was counted: have the zone manager rebuild colliders now, not at the next load
    return m;
  }).catch((err) => { console.warn(`${def.model}.glb did not load`, err); return null; });
  const propsDone = def.props ? addSchoolProps(group, def.props, def.zone + '_props', lanternSink) : Promise.resolve();
  const batched = BATCHED_PLACES.has(def.id);
  if (lanternSink) Promise.all([modelDone, lanternsDone, propsDone]).then(([m]) => { const left = foldLanterns(group, m, lanternSink, def.zone + '_lanterns'); if (batched && m) { batchPlaceModel(m, def.zone); for (const l of left) batchPlaceModel(l, def.zone); } });
  else if (batched) modelDone.then((m) => { if (m) batchPlaceModel(m, def.zone); });
  if (def.cattle) {
    // cows/buffalo standing in the place (place-local x, z; anchors are unrotated). The herd mesh carries world positions, so it sits beside the place group under an identity wrapper.
    const herd = createCattleHerd(def.cattle.map((c) => { const k = Math.cos(a.ry || 0), n = Math.sin(a.ry || 0); return { ...c, x: a.x + c.x * k + c.z * n, z: a.z - c.x * n + c.z * k, rotationY: (c.rotationY || 0) + (a.ry || 0) }; }));
    const wrap = new THREE.Group();
    wrap.name = def.zone + '_wrap';
    wrap.add(group, herd.mesh);
    return { group: wrap, onFrame: herd.update };
  }
  return group;
}

/** The dirt track linking the staged places' gates: a strip along the front of each row plus a short spur to each gate. */
function createStagingTrack() {
  const geos = [];
  const strip = (cx, cz, w, d) => geos.push(new THREE.BoxGeometry(w, 0.06, d).translate(cx, 0.03, cz).toNonIndexed());
  const rows = new Map();
  STAGED_PLACES.forEach((p, n) => { const q = stagingPos(n); const r = rows.get(q.z) || []; r.push([q.x, p.front ?? 25]); rows.set(q.z, r); });
  for (const [z, xs] of rows) {
    const x0 = Math.min(...xs.map((v) => v[0])) - 30, x1 = Math.max(...xs.map((v) => v[0])) + 30;
    strip((x0 + x1) / 2, z + 31, x1 - x0, 4);
    for (const [x, f] of xs) strip(x, z + (f + 31) / 2, 4, 31 - f);
  }
  for (const g of geos) g.deleteAttribute('uv');
  const mesh = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: 0x9a7e58, roughness: 1 }));
  mesh.name = 'staging_track/dirt';
  mesh.receiveShadow = true;
  return mesh;
}

/** Small places (shop, house, tank: footprint radius <= 14 m) are a few pixels past this range, so they stop drawing sooner than the big yards (draw-call ceiling, 4 Nov). */
const SMALL_PLACE_VIS = (def) => (def.radius <= 14 ? 350 : Infinity);

/** Registers the track and every staged place with the zone manager. */
export function registerStagingYard(zoneManager, visibleRadius) {
  // The old dirt track between the yard's rows is gone: the places now stand on the 1 Nov map (src/mapPlan.js); its roads are not built yet (docs/NEEDS_YOU.md).
  for (const def of STAGED_PLACES) {
    // The material board is a swatch sample, not a village place; it stood mid-village at (560, 15) and cost 9 draw calls in the school view (3 Nov). Dev only.
    if (def.id === 'yard_matboard' && !isDevMode()) continue;
    zoneManager.register(def.zone, { visibleRadius: Math.min(visibleRadius, SMALL_PLACE_VIS(def)), ...pt(def.id), buildRadius: def.build, teardownRadius: def.build * 1.25, build: () => createStagedPlace(def) });
  }
}
