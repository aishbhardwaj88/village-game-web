import * as THREE from 'three';
import { ver } from './assetUrl.js';
import { lampPoolUniform, lampPoolMix, POOL_N, POOL_RADIUS } from './lampPools.js';

const textureLoader = new THREE.TextureLoader();
import { shouldDefer, deferredTexture, deferredTask } from './deferredMaps.js';
import { LAYERS, ZONES, ZONE_MAP, ZONE_MAX } from './groundZones.js';
const rawTextureCache = new Map(); // url -> Texture, shared Source, one real network fetch each
const materialCache = new Map(); // "name|rx|ry|tint" -> Material

/**
 * CC0 ambientCG texture sets extracted into public/assets/textures/<name>/. Every
 * building material in the hero zone is built from one of these five sets at
 * real-world tiling, never left untextured.
 */
const SETS = {
  plaster: { base: 'assets/textures/plaster/', maps: ['color', 'normal', 'roughness'] },
  rust: { base: 'assets/textures/rust/', maps: ['color', 'normal', 'roughness'] }, // S7 WIRING (shops-land)
  concrete: { base: 'assets/textures/concrete/', maps: ['color', 'normal', 'roughness', 'ao'] },
  wood: { base: 'assets/textures/wood/', maps: ['color', 'normal', 'roughness', 'ao'] },
  metal: { base: 'assets/textures/metal/', maps: ['color', 'normal', 'roughness'] },
  // painted-steel alias of the shipped metal files (shop shutters, gumti, almirah): same textures, real metalness. Zero new MB.
  metal_shop: { base: 'assets/textures/metal/', prefix: 'metal', maps: ['color', 'normal', 'roughness'], metalness: 0.55 },
  terracotta: { base: 'assets/textures/terracotta/', maps: ['color', 'normal', 'roughness'] },
  ground: { base: 'assets/textures/ground/', maps: ['color', 'normal', 'roughness', 'ao'] },
  grass: { base: 'assets/textures/grass/', maps: ['color', 'normal', 'roughness'] },
  crop: { base: 'assets/textures/crop/', maps: ['color', 'normal', 'roughness'] },
  lane: { base: 'assets/textures/lane/', maps: ['color', 'normal', 'roughness'] },
  // docs/FINISH_LINE.md Step C — tin roofing, jute sacking, tarpaulin/canvas
  // awning cloth, and intact (cared-for, never damaged/old) brick. See
  // docs/CREDITS.md for source/licence.
  tin: { base: 'assets/textures/tin/', maps: ['color', 'normal', 'roughness', 'ao'] },
  jute: { base: 'assets/textures/jute/', maps: ['color', 'normal', 'roughness'] },
  tarpaulin: { base: 'assets/textures/tarpaulin/', maps: ['color', 'normal', 'roughness'] },
  brick: { base: 'assets/textures/brick/', maps: ['color', 'normal', 'roughness'] },
  // S7 WIRING (textures) — closes the "add to SETS" note left by housesMaterial.js, which
  // loads dryearth/thatch raw files itself today. Same CC0 sets already on disk and in
  // docs/CREDITS.md; no new files. (rust was already added above by shops-land.)
  thatch: { base: 'assets/textures/thatch/', maps: ['color', 'normal', 'roughness'] },
  dryearth: { base: 'assets/textures/dryearth/', maps: ['color', 'normal', 'roughness'] },

  // --- CANDIDATE REPLACEMENTS, staged 22 Nov for Aishwarya's look-approval ---
  // Not live. Only reached via the ?matv2=1 dev toggle below (see VARIANT_OVERRIDE).
  // Poly Haven CC0 "dirt_floor" (compacted, slightly muddy dirt, real ARM scan) —
  // candidate to replace 'lane' (road). She called the current lane material
  // "plasticky"; its roughness map is mid-grey, this one is near-white/matte.
  lane_v2: { base: 'assets/textures_candidates/lane_v2/', maps: ['color', 'normal', 'roughness'] },
  // Poly Haven CC0 "beige_wall_001" (smooth painted exterior wall, undamaged) —
  // candidate to replace 'plaster' (painted buildings). Current plaster_color.webp
  // has baked-in cracks, which reads as "falling apart" against CLAUDE.md section 6's
  // "worn-in yes, falling apart no" rule; this one is clean/cared-for.
  plaster_v2: { base: 'assets/textures_candidates/plaster_v2/', maps: ['color', 'normal', 'roughness'] },

  // --- MIX VARIANTS, live 22 Nov — her direct instruction: "use all of these
  // textures... in reality as well, there is a mix of textures." These are CC0
  // Poly Haven sets she picked from two rounds of screenshots (both "i like these"
  // and "use all of these"). Each one's normal map was checked isn't flat (the
  // beige_wall_001 lesson) before being added here — see docs/CREDITS.md for the
  // check values. Selection logic is pickMixVariant() below.
  tin_b: { base: 'assets/textures_mix/tin_b/', maps: ['color', 'normal', 'roughness'] }, // worn_corrugated_iron
  tin_c: { base: 'assets/textures_mix/tin_c/', maps: ['color', 'normal', 'roughness'] }, // corrugated_iron_02
  lane_b: { base: 'assets/textures_mix/lane_b/', maps: ['color', 'normal', 'roughness'] }, // brown_mud_dry
  lane_c: { base: 'assets/textures_mix/lane_c/', maps: ['color', 'normal', 'roughness'] }, // brown_mud_rocks_01
  concrete_b: { base: 'assets/textures_mix/concrete_b/', maps: ['color', 'normal', 'roughness'] }, // brushed_concrete
  concrete_c: { base: 'assets/textures_mix/concrete_c/', maps: ['color', 'normal', 'roughness'] }, // brushed_concrete_2
  plaster_b: { base: 'assets/textures_mix/plaster_b/', maps: ['color', 'normal', 'roughness'] }, // beige_wall_002
  plaster_c: { base: 'assets/textures_mix/plaster_c/', maps: ['color', 'normal', 'roughness'] }, // clay_plaster
  plaster_d: { base: 'assets/textures_mix/plaster_d/', maps: ['color', 'normal', 'roughness'] }, // painted_plaster_wall
  plaster_e: { base: 'assets/textures_mix/plaster_e/', maps: ['color', 'normal', 'roughness'] }, // peeling_painted_wall
  plaster_f: { base: 'assets/textures_mix/plaster_f/', maps: ['color', 'normal', 'roughness'] }, // white_stucco
  plaster_g: { base: 'assets/textures_mix/plaster_g/', maps: ['color', 'normal', 'roughness'] }, // patterned_clay_plaster
  // 23 Nov - the two held-back round-2 options, re-fetched at 4k direct from Poly Haven
  // (dl.polyhaven.org serves per-map JPGs directly, no zip needed) instead of through
  // whatever lossy path produced the earlier borderline-flat (0.008-0.010) normal maps.
  // Re-measured clean this time: worn_cracked_plaster std 0.017-0.026, yellow_plaster
  // std 0.012-0.019 - both clear of the 0.012 flatness floor, no longer held back.
  plaster_h: { base: 'assets/textures_mix/white_stucco_02/', prefix: 'white_stucco_02', maps: ['color', 'normal', 'roughness'] }, // 26 Nov: art director rejected worn_cracked_plaster (old files stay in textures_mix/plaster_h/, unused); the name now points at Poly Haven white_stucco_02 so the cracked look never appears. prefix (27 Nov fix): the folder's real files are named white_stucco_02_*.webp, not plaster_h_*.webp - without this the loader built a filename that never existed and the 3 maps silently failed to load every time plaster_h was picked (console error, wall fell back to an untextured/default material, undercutting LOOKS LIST item 1's wall variety).
  plaster_i: { base: 'assets/textures_mix/plaster_i/', maps: ['color', 'normal', 'roughness'] }, // yellow_plaster
  // 24 Nov, ambientCG CC0 wall surfaces for wall variety (house atlas cells 8..11 in src/kit/housesMaterial.js, and available
  // by name here). Not in MIX_GROUPS on purpose: adding them there would add texture requests before Play.
  plaster_j: { base: 'assets/textures_mix/plaster_j/', maps: ['color', 'normal', 'roughness'] }, // ambientCG Plaster001
  plaster_m: { base: 'assets/textures_mix/plaster_m/', maps: ['color', 'normal', 'roughness'] }, // ambientCG Plaster004
  plaster_p: { base: 'assets/textures_mix/plaster_p/', maps: ['color', 'normal', 'roughness'] }, // ambientCG Plaster007
  concrete_e: { base: 'assets/textures_mix/concrete_e/', maps: ['color', 'normal', 'roughness'] }, // ambientCG Concrete034
  // 26 Nov wall swap (docs/wall-texture-swap-26nov.md): her 4 chosen Poly Haven CC0 sets. Real tile sizes: white_stucco_02 1.8 m, painted_worn_brick 1.8 m, whitewashed_brick 2.0 m, brown_brick_02 1.0 m (repeat = 1/tile_m).
  white_stucco_02: { base: 'assets/textures_mix/white_stucco_02/', maps: ['color', 'normal', 'roughness'] },
  painted_worn_brick: { base: 'assets/textures_mix/painted_worn_brick/', maps: ['color', 'normal', 'roughness'] },
  whitewashed_brick: { base: 'assets/textures_mix/whitewashed_brick/', maps: ['color', 'normal', 'roughness'] },
  brown_brick_02: { base: 'assets/textures_mix/brown_brick_02/', maps: ['color', 'normal', 'roughness'] },
  road_asphalt: { base: 'assets/textures_mix/road_asphalt/', maps: ['color', 'normal', 'roughness'] }, // 26 Nov: ambientCG Road007 asphalt, baked lines removed, colour gained to the concrete_e mean (highway surface, src/roadNetwork.js)
  // 26 Nov (ORDER-26NOV ground zones): 16 Poly Haven CC0 sets, 1K WebP + a 512 px <name>_height.webp (blend steering only, not in maps). Not in MIX_GROUPS, so nothing loads before Play; the zone ground (applyGroundNoiseDetail zones:true) packs them into texture arrays, getTiledMaterial(name) uses them one by one.
  dirt_floor: { base: 'assets/textures_mix/dirt_floor/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven dirt_floor (ground)
  forest_ground_05: { base: 'assets/textures_mix/forest_ground_05/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven forest_ground_05 (ground)
  brown_mud_02: { base: 'assets/textures_mix/brown_mud_02/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven brown_mud_02 (ground)
  aerial_mud_1: { base: 'assets/textures_mix/aerial_mud_1/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven aerial_mud_1 (ground)
  mud_cracked_dry_03: { base: 'assets/textures_mix/mud_cracked_dry_03/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven mud_cracked_dry_03 (ground)
  ganges_river_pebbles: { base: 'assets/textures_mix/ganges_river_pebbles/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven ganges_river_pebbles (ground)
  gravelly_sand: { base: 'assets/textures_mix/gravelly_sand/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven gravelly_sand (ground)
  grass_path_3: { base: 'assets/textures_mix/grass_path_3/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven grass_path_3 (ground)
  red_dirt_mud_01: { base: 'assets/textures_mix/red_dirt_mud_01/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven red_dirt_mud_01 (ground)
  grass_ground: { base: 'assets/textures_mix/grass_ground/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven grass_ground (ground)
  concrete_tiles_02: { base: 'assets/textures_mix/concrete_tiles_02/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven concrete_tiles_02 (flooring)
  concrete_pavers: { base: 'assets/textures_mix/concrete_pavers/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven concrete_pavers (flooring)
  patterned_brick_floor_02: { base: 'assets/textures_mix/patterned_brick_floor_02/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven patterned_brick_floor_02 (flooring)
  short_bricks_floor: { base: 'assets/textures_mix/short_bricks_floor/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven short_bricks_floor (flooring)
  brick_pavement_03: { base: 'assets/textures_mix/brick_pavement_03/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven brick_pavement_03 (flooring)
  patterned_concrete_pavers: { base: 'assets/textures_mix/patterned_concrete_pavers/', maps: ['color', 'normal', 'roughness'] }, // Poly Haven patterned_concrete_pavers (flooring)
};

// Real villages don't paint every wall and roof from one tin/one lane/one plaster -
// each building ended up with whatever the owner could get, so the same material
// name should resolve to different, but DETERMINISTIC (same wall never flickers
// between variants frame to frame or reload to reload), textures across the
// village. Keyed by the ORIGINAL (unresolved) name so the matv2 toggle above still
// works unchanged for plaster/lane's dedicated A/B candidates.
const MIX_GROUPS = {
  tin: ['tin', 'tin_b', 'tin_c'],
  lane: ['lane', 'lane_b', 'lane_c'],
  concrete: ['concrete', 'concrete_b', 'concrete_c'],
  plaster: ['plaster', 'plaster_b', 'plaster_c', 'plaster_d', 'plaster_e', 'plaster_f', 'plaster_g', 'plaster_h', 'plaster_i'],
};

// Deterministic string hash -> pick one entry of a variant group. Seeded from the
// repeat/tint values already passed to getTiledMaterial, which in practice differ
// per building/wall (each wall's repeatX/repeatY comes from its own real-world
// size) — so this gives variety across the village without needing every one of
// the 20+ call sites changed to pass an explicit building id. A caller that wants
// deliberate control can still do so later by widening the seed below.
function pickMixVariant(groupNames, seedStr) {
  let h = 0;
  for (let i = 0; i < seedStr.length; i++) h = (h * 31 + seedStr.charCodeAt(i)) >>> 0;
  return groupNames[h % groupNames.length];
}

// Dev-only A/B toggle so a candidate material swap can be shown live in-game without
// touching the frozen library or the 20+ files that call getTiledMaterial('plaster'/
// 'lane', ...) — per docs/collaboration_lessons.md "materials are frozen, only she
// decides taste, show her early/small/once". Visit the game with ?matv2=1 in the URL
// to preview candidates; default (no param) is bit-for-bit the current live look.
// Once she approves, the fix is to rename the _v2 SETS entry over the original and
// delete this block — never leave the toggle in as the permanent mechanism.
const VARIANT_OVERRIDE = (() => {
  try {
    return typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('matv2') === '1';
  } catch { return false; }
})();
const VARIANTS = { lane: 'lane_v2', plaster: 'plaster_v2' };

/** Content-hash suffix (?v=<sha1 of the file>, src/assetUrl.js ver()): a changed texture gets a new URL, an unchanged one keeps
 * its URL across deploys so the browser / service worker cache survives. Kept under the old name `bust` for its callers. */
export const bust = ver;
/** The shared tiled-material library built so far (read-only view, for the shader warm-up in src/shaderWarm.js). */
export const sharedMaterials = () => Array.from(materialCache.values());

// Exported so the few call sites that need a raw library texture but build their own
// bespoke Material (landFields.js's painted-crop ground shader, landMaterials.js's
// rust material — neither can use a cached getTiledMaterial() result directly: one
// needs its own onBeforeCompile hook, the other its own metalness) still go through
// the one shared, cache-busted, dedup-by-URL fetch instead of opening a second
// TextureLoader straight at the same public/ path. Before this, those two call sites
// fetched 'assets/textures/ground/*' / 'assets/textures/rust/*' a second time, unbusted
// (see docs efficiency audit, 24 Nov, B2: "50 textures downloaded twice since e53e30d").
export function loadRaw(url, srgb) {
  // One real load() per URL, reused via clone() for every repeat/tint variant — this
  // is what keeps a scene with many wall/roof boxes to a handful of actual network
  // fetches and image decodes (load target: playable within 8s on 4G, item 6).
  // Texture.clone() unconditionally flips needsUpdate on the copy, which — before the
  // shared image has actually decoded — logs a harmless
  // "Texture marked for update but no image data found" warning; see docs/parked.md.
  let tex = rawTextureCache.get(url);
  if (!tex) {
    tex = shouldDefer(url, srgb) ? deferredTexture(bust(url)) : textureLoader.load(bust(url)); // cache key stays the clean url; only the actual request is busted. Normal/roughness/ao wait for Play's unlock (src/deferredMaps.js)
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    rawTextureCache.set(url, tex);
  }
  return tex;
}

/**
 * Returns a MeshStandardMaterial for a named CC0 texture set, tiled at real-world
 * scale (repeatX/repeatY = metres of surface / metres per texture tile). Cached per
 * (name, repeat, tint) so reused tiling scales share one material/draw-call group.
 */
export function getTiledMaterial(name, { repeatX = 1, repeatY = 1, tint = null, roughness = 1, tintStrength = 1, vertexColors = false } = {}) {
  let resolvedName = (VARIANT_OVERRIDE && VARIANTS[name]) ? VARIANTS[name] : name;
  if (resolvedName === name && MIX_GROUPS[name]) {
    const seedStr = `${repeatX.toFixed(3)}|${repeatY.toFixed(3)}|${tint || ''}`;
    resolvedName = pickMixVariant(MIX_GROUPS[name], seedStr);
  }
  const key = `${resolvedName}|${repeatX.toFixed(3)}|${repeatY.toFixed(3)}|${tint || ''}|${roughness}|${tintStrength}|${vertexColors ? 'vc' : ''}`;
  let mat = materialCache.get(key);
  if (mat) return mat;

  const set = SETS[resolvedName];
  if (!set) throw new Error(`Unknown texture set: ${resolvedName}`);

  const opts = { map: null, normalMap: null, roughnessMap: null, aoMap: null, roughness };
  for (const mapType of set.maps) {
    const tex = loadRaw(set.base + (set.prefix || resolvedName) + '_' + mapType + '.webp', mapType === 'color').clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
    tex.anisotropy = 8;
    if (mapType === 'color') opts.map = tex;
    if (mapType === 'normal') opts.normalMap = tex;
    if (mapType === 'roughness') opts.roughnessMap = tex;
    if (mapType === 'ao') opts.aoMap = tex;
  }

  mat = new THREE.MeshStandardMaterial(opts);
  mat.name = name;
  if (set.metalness != null) mat.metalness = set.metalness;
  // src/zoneManager.js's disposeObject() must never call .dispose() on this: it is a cache entry
  // (materialCache above) handed out by reference to every caller that asks for this exact
  // name/repeat/tint/roughness combo across the whole game (CLAUDE.md 5a2 "materials are a shared
  // library"), not a copy. .clone() deep-copies userData (three.js Material.copy()), so this flag
  // survives onto cloneTiledMaterial() results and other clones of this material too - correctly
  // conservative, since a clone that itself memoizes/reuses across call sites (e.g. props.js's
  // lampTinMaterial()) needs the same protection, and a clone that doesn't just costs one retained
  // Material object, never a correctness bug.
  mat.userData.dpTiledLibrary = true;
  // vertexColors requested separately from the cache key above so a wall using baked
  // dirt/bleach/blotch vertex colours (texturedWallBox, Fix 4/4) never accidentally
  // shares a material with a caller at the same repeat/tint that has no 'color'
  // geometry attribute (which would otherwise multiply in undefined/black).
  if (vertexColors) mat.vertexColors = true;
  if (tint) {
    // tintStrength < 1 blends from white toward the tint instead of a full multiply,
    // so the texture's own colour/grain stays visible under the paint rather than the
    // wall reading as a flat, saturated cut-out. Building walls use 0.3 (law — see
    // docs/look-standard.md); terrain (ground/lane/field/crop) keeps full strength.
    mat.color = new THREE.Color(1, 1, 1).lerp(new THREE.Color(tint), tintStrength);
  }
  // 23 Nov: was `name === 'tin'` / `name === 'lane'` only, so 'metal' and 'rust' (real sets, used
  // directly all over the game: temple bell, tin-roof tarps, pipes, signboards, tyres, rooftops,
  // chowk edges) got NO roughness floor at all, unlike surfaceFamilyFor()'s own documented mapping
  // (metal/rust -> 'tin' family) and unlike the GLTF-relink path (sharedTextures.js), which already
  // calls surfaceFamilyFor correctly. Today's metal/rust roughness maps aren't catastrophically low
  // (checked: min 0.337/0.584, no near-zero hot spots), so nothing currently reads wrong on screen,
  // but it's the exact unprotected gap that let a swapped-in grass/ground texture render as a
  // mirror-bright plastic highlight (see this session's two earlier fixes). Routing through the same
  // surfaceFamilyFor() the relink path uses closes the gap and can't change tin/lane's own behaviour
  // (verified: surfaceFamilyFor('tin') === 'tin', surfaceFamilyFor('lane') === 'earth', the exact
  // families the old hardcoded branches already used).
  if (ANTITILE_SETS.has(resolvedName)) applyAntiTile(mat);
  if (MATTE_SETS.has(name)) applyMatteVariation(mat);
  else {
    const fam = surfaceFamilyFor(name);
    if (fam) applySurfaceVariation(mat, fam);
  }
  materialCache.set(key, mat);
  return mat;
}

/**
 * 23 Nov: clone a material that came from getTiledMaterial() (or carries any other
 * custom onBeforeCompile/customProgramCacheKey own-property, e.g. the variation hooks
 * below) WITHOUT silently losing that hook. THREE's Material.copy() — which .clone()
 * calls internally — only copies its own fixed property list; onBeforeCompile and
 * customProgramCacheKey are not on it, so a plain `.clone()` keeps userData.dpVar
 * (deep-cloned via JSON, see removeSurfaceVariation's own "a clone: userData was
 * copied but the hook never was" comment below) while dropping the actual shader hook
 * dpVar is supposed to mark — i.e. the clone looks protected but renders unprotected.
 * Confirmed directly against this project's three.js (Material.js's copy() field
 * list has no onBeforeCompile/customProgramCacheKey entry). Found because
 * src/roadNetwork.js's shared lane material (every road/lane in the village) and
 * src/farmSites.js's vcMat() (most site-prop meshes: haveli, gaushala, mandi,
 * khalihan, mela, playground...) both clone a getTiledMaterial() result and were
 * silently running with no roughness floor or mottling at all, the same bug class as
 * this session's earlier metal/rust dispatch-gap fix. Any caller that needs an
 * independent material instance from a tiled-library base (to mutate transparent/
 * polygonOffset/color/etc. without touching the shared cache entry) must go through
 * this helper, not material.clone() directly.
 */
export function cloneTiledMaterial(mat) {
  const c = mat.clone();
  if (Object.prototype.hasOwnProperty.call(mat, 'onBeforeCompile')) c.onBeforeCompile = mat.onBeforeCompile;
  if (Object.prototype.hasOwnProperty.call(mat, 'customProgramCacheKey')) c.customProgramCacheKey = mat.customProgramCacheKey;
  return c;
}

/**
 * BACKLOG J0 "materials read as plastic", shader values only (no texture, geometry or
 * draw call). One shared GLSL chunk; one program per (material parameters, family),
 * because customProgramCacheKey is a constant per family instead of a per-closure string.
 * World position includes instanceMatrix so instanced copies do not share one pattern.
 *   masonry (plaster/brick/concrete): +-6% luminance mottling at 3-9 m, roughness 0.80-1.0,
 *           and a cheap cavity term: vertical faces darken up to 14% in the first ~0.2-0.4 m
 *           above ground (world y 0), with a noisy upper edge. Floors/tops are not touched.
 *   matte   (wood/terracotta/thatch/jute): +-6% mottling, roughness 0.72-1.0.
 *   tin     (tin/metal/rust): +-6% mottling (dust/rust wash), roughness +-0.08, never below 0.45.
 *   earth   (lane): +-6% mottling, roughness 0.85-1.0.
 * The frozen library maps and their tiling are untouched; this only multiplies on top.
 */
const DP_NOISE_GLSL = `
#ifndef DP_NOISE_DEF
#define DP_NOISE_DEF
float dpHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float dpNoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(dpHash(i), dpHash(i + vec2(1, 0)), f.x), mix(dpHash(i + vec2(0, 1)), dpHash(i + vec2(1, 1)), f.x), f.y);
}
#endif`;
const DP_MOTTLE = `
  float dpMot = dpNoise(vDpWorld.xz * 0.11 + vDpWorld.y * 0.07) * 0.6 + dpNoise(vDpWorld.xz * 0.33 - vDpWorld.y * 0.23) * 0.4;
  diffuseColor.rgb *= 0.94 + 0.12 * dpMot;
  float dpL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  diffuseColor.rgb = mix(vec3(dpL), diffuseColor.rgb, min(1.0, 0.85 / max(0.001, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)) + 0.001)));
  diffuseColor.rgb = clamp(diffuseColor.rgb, vec3(0.035), vec3(0.9));`;
const DP_FAMILY = {
  masonry: {
    color: DP_MOTTLE + `
  float dpEdge = 0.2 + 0.2 * dpNoise(vec2(vDpWorld.x + vDpWorld.z, vDpWorld.x - vDpWorld.z) * 2.3);
  float dpCav = (1.0 - smoothstep(0.0, dpEdge, vDpWorld.y)) * (1.0 - abs(vDpNy));
  diffuseColor.rgb *= 1.0 - 0.14 * dpCav;`,
    rough: 'roughnessFactor = clamp(max(roughnessFactor, 0.8) + (dpR - 0.5) * 0.12, 0.8, 1.0);',
  },
  matte: { color: DP_MOTTLE, rough: 'roughnessFactor = clamp(max(roughnessFactor, 0.75) + (dpR - 0.5) * 0.14, 0.72, 1.0);' },
  tin: { color: DP_MOTTLE, rough: 'roughnessFactor = clamp(roughnessFactor + (dpR - 0.5) * 0.16, 0.45, 1.0);' },
  earth: { color: DP_MOTTLE, rough: 'roughnessFactor = clamp(max(roughnessFactor, 0.85) + (dpR - 0.5) * 0.1, 0.85, 1.0);' },
};

/**
 * 25 Nov anti-tiling (her note: blotchy textures on big walls read as a visible repeated grid). Colour map is sampled twice, the
 * second time at ~0.4x scale and rotated 37 degrees, and the two are blended by low-frequency value noise (in UV space, never
 * periodic), so no blob lines up with its neighbour tile. One extra sample, no extra texture request, shared per material.
 * Applied BEFORE applySurfaceVariation so removeSurfaceVariation() (wall grime) restores a hook that still has it.
 */
const ANTITILE_SETS = new Set(['plaster', 'plaster_b', 'plaster_c', 'plaster_d', 'plaster_e', 'plaster_f', 'plaster_g', 'plaster_h', 'plaster_i',
  'plaster_j', 'plaster_m', 'plaster_p', 'white_stucco_02', 'painted_worn_brick', 'mud_b', 'mud_c', 'concrete_e', 'concrete_f', 'road_asphalt']);
export function applyAntiTile(material) {
  if (!material || material.isShaderMaterial || !material.map || material.userData.dpAnti) return;
  material.userData.dpAnti = true;
  const own = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile');
  const prev = own ? material.onBeforeCompile : null;
  const prevKey = own ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        float atHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float atNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(atHash(i), atHash(i + vec2(1, 0)), f.x), mix(atHash(i + vec2(0, 1)), atHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
        {
          vec4 atA = texture2D(map, vMapUv);
          vec2 atUv = mat2(0.8, 0.6, -0.6, 0.8) * vMapUv * 0.41 + vec2(0.37, 0.19);
          vec4 atB = texture2D(map, atUv);
          float atW = smoothstep(0.25, 0.75, atNoise(vMapUv * 0.31 + 4.7) * 0.7 + atNoise(vMapUv * 0.97) * 0.3);
          diffuseColor *= mix(atA, atB, atW);
        }
        #endif`);
  };
  material.customProgramCacheKey = () => `dpAnti${prevKey ? '|' + prevKey : ''}`;
  material.needsUpdate = true;
}
const dpPrevHooks = new WeakMap();   // material -> { hook, key } it had before applySurfaceVariation

/** Library set name -> variation family (null = leave alone). */
export function surfaceFamilyFor(set) {
  if (set === 'plaster' || set === 'brick' || set === 'concrete') return 'masonry';
  if (set === 'wood' || set === 'terracotta' || set === 'thatch' || set === 'jute' || set === 'tarpaulin' || set === 'dryearth') return 'matte';
  if (set === 'tin' || set === 'metal' || set === 'metal_shop' || set === 'rust') return 'tin';
  if (set === 'lane') return 'earth';
  return null;
}

export function applySurfaceVariation(material, family) {
  const fam = DP_FAMILY[family];
  if (!fam || !material || material.isShaderMaterial || material.transparent || material.userData.dpVar || material.userData.baseGrime) return;
  const own = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile');
  const prev = own ? material.onBeforeCompile : null;
  const prevKey = own ? material.customProgramCacheKey() : '';
  dpPrevHooks.set(material, { hook: prev, key: Object.prototype.hasOwnProperty.call(material, 'customProgramCacheKey') ? material.customProgramCacheKey : null });
  material.userData.dpVar = family;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDpWorld;\nvarying float vDpNy;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec4 dpW = vec4(transformed, 1.0);
          vec3 dpN = objectNormal;
          #ifdef USE_INSTANCING
            dpW = instanceMatrix * dpW;
            dpN = mat3(instanceMatrix) * dpN;
          #endif
          vDpWorld = (modelMatrix * dpW).xyz;
          vDpNy = normalize(mat3(modelMatrix) * dpN).y;
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vDpWorld;\nvarying float vDpNy;${DP_NOISE_GLSL}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n{${fam.color}\n}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        { float dpR = dpNoise(vDpWorld.xz * 0.9 + vDpWorld.y * 0.6); ${fam.rough} }`);
  };
  material.customProgramCacheKey = () => `dpVar:${family}${prevKey ? '|' + prevKey : ''}`;
  material.needsUpdate = true;
}

/** Undo applySurfaceVariation (used when a stronger hook such as applyWallBaseGrime takes over). */
function removeSurfaceVariation(material) {
  const saved = dpPrevHooks.get(material);
  delete material.userData.dpVar;
  if (!saved) return;   // a clone: userData was copied but the hook never was
  dpPrevHooks.delete(material);
  if (saved.hook) material.onBeforeCompile = saved.hook; else delete material.onBeforeCompile;
  if (saved.key) material.customProgramCacheKey = saved.key; else delete material.customProgramCacheKey;
}

const MATTE_SETS = new Set(['plaster', 'concrete', 'wood', 'terracotta', 'jute', 'tarpaulin', 'brick', 'thatch', 'dryearth']);

/**
 * Matte, uneven, never-plastic response for code-built surfaces (shader only, no
 * texture, geometry or draw-call cost): roughness 0.78-1.0 with patches, normal
 * strength varying 0.55-1.25, 3-9 m colour mottling, no pure white, 8% desaturation.
 * Same values as the imported-building hook (applyWallBaseGrime) minus the wall-base
 * dirt, which code walls already bake into vertex colours.
 */
function applyMatteVariation(material) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos_mv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos_mv = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos_mv;
        float mvHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float mvNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mvHash(i), mvHash(i + vec2(1, 0)), f.x), mix(mvHash(i + vec2(0, 1)), mvHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float mvMot = mvNoise(vWorldPos_mv.xz * 0.33 + vWorldPos_mv.y * 0.21) * 0.65 + mvNoise(vWorldPos_mv.xz * 1.1 - vWorldPos_mv.y * 0.7) * 0.35;
          diffuseColor.rgb *= 0.88 + 0.22 * mvMot;
          float mvL = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = min(mix(vec3(mvL), diffuseColor.rgb, 0.92), vec3(0.9));
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float mvNs = 0.55 + 0.7 * mvNoise(vWorldPos_mv.xz * 0.9 + vWorldPos_mv.y * 0.6);
          normal = normalize(mix(nonPerturbedNormal, normal, mvNs));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {
          float mvR = mvNoise(vWorldPos_mv.xz * 2.7 + vWorldPos_mv.y * 1.9);
          roughnessFactor = clamp(max(roughnessFactor, 0.78) + (mvR - 0.5) * 0.18, 0.78, 1.0);
        }`);
  };
  material.customProgramCacheKey = () => 'dpMatteVar';   // one program per parameter set, not per closure
  material.needsUpdate = true;
}

/**
 * Fix 4/4 (playtest pass) — attaches a large-scale (20-40m) procedural colour/
 * brightness noise multiply, plus a near-camera detail-texture blend, to a ground-type
 * material via onBeforeCompile. Both terrain planes (the main ground and the field,
 * src/scene.js and src/field.js — both use the 'ground' texture set) call this so no
 * repeat is visible from any height and there's crispness underfoot without a second
 * texture asset. See docs/parked.md for why this is a shader hook rather than a second
 * texture: it's per-pixel (no mip/tiling artefacts of its own) and needs zero extra
 * network fetches.
 */
let grassCoverTex = null;
let grassNormalTex = null;
let grassRoughTex = null;
function getGrassDetailTexture(kind) {
  const isNormal = kind === 'normal';
  if (isNormal ? !grassNormalTex : !grassRoughTex) {
    const u = `assets/textures/grass/grass_${kind}.webp`;
    const t = shouldDefer(u, false) ? deferredTexture(bust(u)) : textureLoader.load(bust(u)); // linear data, not sRGB; waits for Play's unlock (src/deferredMaps.js)
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    if (isNormal) grassNormalTex = t; else grassRoughTex = t;
  }
  return isNormal ? grassNormalTex : grassRoughTex;
}
function getGrassCoverTexture() {
  if (!grassCoverTex) {
    grassCoverTex = textureLoader.load(bust('assets/textures/grass/grass_color.webp'));
    grassCoverTex.colorSpace = THREE.SRGBColorSpace;
    grassCoverTex.wrapS = grassCoverTex.wrapT = THREE.RepeatWrapping;
    grassCoverTex.anisotropy = 4;
  }
  return grassCoverTex;
}

// 25 Nov (variety): two extra ground surfaces from the library (dryearth, lane = trodden dirt) are mixed in by area, weighted
// by two low-frequency noise fields, with tint and scale varied per area. Same files the houses and lanes already load (loadRaw
// shares the fetch): 0 KB added. uExtraMix stays 0 until the maps have arrived, so nothing shows blank.
const groundExtra = { mix: { value: 0 }, maps: null };
function getGroundExtra() {
  if (groundExtra.maps) return groundExtra;
  const L = (n, k, srgb) => { const t = loadRaw(`assets/textures/${n}/${n}_${k}.webp`, srgb).clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
  const a = { c: L('dryearth', 'color', true), n: L('dryearth', 'normal', false) };
  const b = { c: L('lane', 'color', true), n: L('lane', 'normal', false) };
  groundExtra.maps = { a, b };
  let pending = 4;
  for (const t of [a.c, a.n, b.c, b.n]) {
    const done = () => { if (--pending === 0) groundExtra.mix.value = 1; };
    if (t.image && t.image.width) done(); else { const prev = t.onUpdate; t.onUpdate = () => { if (prev) prev(); t.onUpdate = null; done(); }; }
  }
  return groundExtra;
}


// ORDER-26NOV (ground zones): ONE zone-blend ground, reached through applyGroundNoiseDetail(material, { zones: true }), not a second ground system.
// A low-res zone map (src/groundZones.js, public/assets/textures_mix/ground_zones/zonemap.png) says which of 16 texture sets shows where; the 16 sets
// (10 ground + 6 flooring, public/assets/textures_mix/<name>/) are packed into three texture arrays, so the whole ground samples with 4 texture units:
// zone map + colour array + normal array + roughness(R)/height(G) array. Built only after Play unlocks (deferredTask), so nothing loads before it.
// Default OFF (ZONES_DEFAULT) until it has been seen in a browser: ?zones=1 turns it on, ?zones=0 off, ?debug=zones shows the flat zone colours.
const ZONES_DEFAULT = false;
const ZQ = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams('');
export const ZONES_DEBUG = ZQ.get('debug') === 'zones';
export const groundZonesWanted = () => ZONES_DEBUG || (ZQ.has('zones') ? ZQ.get('zones') !== '0' : ZONES_DEFAULT);
const ZONE_TOUCH = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
const ZONE_RES = Math.max(128, Math.min(1024, Number(ZQ.get('zres')) || (ZONE_TOUCH ? 256 : 512))); // texels per layer side in the arrays: 512 desktop (~67 MB GPU with mips), 256 touch (~17 MB); ?zres= overrides
let zoneU = null;
function getZoneUniforms() {
  if (zoneU) return zoneU;
  const zt = ZONES.map((z) => new THREE.Vector4(z.a, z.aux, z.aux < 0 ? 0 : z.amt, z.floor));
  const dbg = ZONES.map((z) => { const c = new THREE.Color(z.dbg); return new THREE.Vector3(c.r, c.g, c.b); });
  while (zt.length < ZONE_MAX) { zt.push(new THREE.Vector4(0, -1, 0, 0)); dbg.push(new THREE.Vector3(1, 0, 1)); }
  zoneU = {
    on: { value: 0 }, debug: { value: ZONES_DEBUG ? 1 : 0 },
    rect: { value: new THREE.Vector4(ZONE_MAP.x0, ZONE_MAP.z0, ZONE_MAP.cell, ZONE_MAP.size) },
    map: { value: null }, col: { value: null }, nor: { value: null }, rh: { value: null },
    z: { value: zt }, dbgCol: { value: dbg }, scale: { value: LAYERS.map((l) => 1 / l.m) },
  };
  const go = () => loadZoneTextures(zoneU).catch((e) => console.warn('ground zones: textures failed, flat ground stays', e));
  if (ZONES_DEBUG) go(); else deferredTask(go);
  return zoneU;
}
const zoneBitmap = async (url, size) => createImageBitmap(await (await fetch(bust(url))).blob(), { resizeWidth: size, resizeHeight: size, resizeQuality: 'high', colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
async function loadZoneTextures(U) {
  // zone map: raw bytes, nearest, no mips, read with texelFetch (the shader does its own bilinear on the distance channel)
  const mb = await createImageBitmap(await (await fetch(bust(ZONE_MAP.url))).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const mt = new THREE.Texture(mb);
  mt.flipY = false; mt.generateMipmaps = false; mt.minFilter = mt.magFilter = THREE.NearestFilter; mt.format = THREE.RGBAFormat; mt.needsUpdate = true;
  U.map.value = mt;
  if (ZONES_DEBUG) return;
  const S = ZONE_RES, n = LAYERS.length, px = S * S * 4;
  const col = new Uint8Array(px * n), nor = new Uint8Array(px * n), rh = new Uint8Array(px * n);
  const cv = new OffscreenCanvas(S, S), cx = cv.getContext('2d', { willReadFrequently: true });
  const read = async (url) => { const b = await zoneBitmap(url, S); cx.clearRect(0, 0, S, S); cx.drawImage(b, 0, 0, S, S); b.close(); return cx.getImageData(0, 0, S, S).data; };
  for (let i = 0; i < n; i++) { // one layer at a time keeps decode memory flat
    const base = `assets/textures_mix/${LAYERS[i].name}/${LAYERS[i].name}_`;
    col.set(await read(base + 'color.webp'), i * px);
    nor.set(await read(base + 'normal.webp'), i * px);
    const r = await read(base + 'roughness.webp'), h = await read(base + 'height.webp'); // height is 512 px, upscaled to S; it only steers blending
    const o = i * px;
    for (let k = 0; k < px; k += 4) { rh[o + k] = r[k]; rh[o + k + 1] = h[k]; rh[o + k + 2] = 0; rh[o + k + 3] = 255; }
  }
  const arr = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, S, S, n);
    t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true; return t;
  };
  U.col.value = arr(col, true); U.nor.value = arr(nor, false); U.rh.value = arr(rh, false);
  U.on.value = 1; // everything arrived: the zone ground takes over from the plain ground texture
}


// ---- GLSL for the zone ground (only compiled into the ground program when zones: true). Names end in _z to stay clear of three's own.
const ZONE_GLSL_COMMON = `
        uniform float uZoneOn;
        uniform float uZoneDebug;
        uniform vec4 uZoneRect;          // x0, z0 (world m), metres per texel, texels per side
        uniform sampler2D uZoneMap;      // R zone id, G neighbour id, B distance to border in 1/16 m
        uniform sampler2DArray uZCol;    // sRGB colour, one layer per texture set
        uniform sampler2DArray uZNor;    // OpenGL normals
        uniform sampler2DArray uZRH;     // R roughness, G height (height only steers the blends)
        uniform vec4 uZ[${ZONE_MAX}];            // per zone: layer, aux layer, aux coverage, 1 = flooring
        uniform vec3 uZDbg[${ZONE_MAX}];         // flat debug colours
        uniform float uZScale[${LAYERS.length}]; // 1 / metres per tile
        struct ZSurf_z { vec3 c; vec3 n; float r; float h; };
        const mat2 ZROT_z = mat2(0.8, -0.6, 0.6, 0.8);
        // one texture set, anti-tiled: two scales (the second turned 37 degrees and 0.41x the frequency), blended by a slow noise
        ZSurf_z zLayer_z(int L, vec2 xz) {
          float fl = float(L);
          float s = uZScale[L];
          vec2 u1 = xz * s;
          vec2 u2 = ZROT_z * xz * (s * 0.41) + vec2(0.37, 0.71) * (fl + 1.0);
          float k = clamp(0.5 + (groundValueNoise(xz * 0.09 + fl * 5.1) - 0.5) * 1.1, 0.2, 0.8);
          vec3 c1 = texture(uZCol, vec3(u1, fl)).rgb, c2 = texture(uZCol, vec3(u2, fl)).rgb;
          vec4 r1 = texture(uZRH, vec3(u1, fl)), r2 = texture(uZRH, vec3(u2, fl));
          vec3 n1 = texture(uZNor, vec3(u1, fl)).xyz * 2.0 - 1.0, n2 = texture(uZNor, vec3(u2, fl)).xyz * 2.0 - 1.0;
          n2.xy = n2.xy * ZROT_z; // the second sample's texture axes are turned, so its normal is turned back
          ZSurf_z o;
          o.c = mix(c1, c2, k); o.r = mix(r1.r, r2.r, k); o.h = mix(r1.g, r2.g, k); o.n = vec3(mix(n1.xy, n2.xy, k), 0.0);
          return o;
        }
        ZSurf_z zMix_z(ZSurf_z a, ZSurf_z b, float t) { ZSurf_z o; o.c = mix(a.c, b.c, t); o.n = mix(a.n, b.n, t); o.r = mix(a.r, b.r, t); o.h = mix(a.h, b.h, t); return o; }
        // height-aware blend: w = share of B by area; the higher of the two surfaces wins the edge (mud fills the low joints, dust sits on the bricks)
        float zHB_z(float hA, float hB, float w) {
          float a = hA + (1.0 - w), b = hB + w;
          float m = max(a, b) - 0.22;
          float wa = max(a - m, 0.0), wb = max(b - m, 0.0);
          return wb / max(wa + wb, 0.0001);
        }
        // a zone's own surface: its layer, with the aux layer (dust, algae rim, ruts) patched over it by noise and height
        ZSurf_z zSurf_z(int z, vec2 xz) {
          vec4 P = uZ[z];
          ZSurf_z s = zLayer_z(int(P.x + 0.5), xz);
          if (P.z > 0.001) {
            float m = groundValueNoise(xz * 0.28 + P.y * 3.3) * 0.65 + groundValueNoise(xz * 1.1 + 9.0) * 0.35;
            float w = smoothstep(1.0 - P.z - 0.14, 1.0 - P.z + 0.14, m);
            if (w > 0.003) { ZSurf_z b = zLayer_z(int(P.y + 0.5), xz); s = zMix_z(s, b, zHB_z(s.h, b.h, w)); }
          }
          return s;
        }
`;
const ZONE_GLSL_MAP = `
          if (uZoneOn > 0.5 || uZoneDebug > 0.5) {
            vec2 xz_z = vWorldPos_g.xz;
            // domain warp: the 1 m texel steps of the zone map are bent by ~1.3 m of noise, so borders read as hand-worn lines, not pixels
            vec2 zp_z = (xz_z + (vec2(groundValueNoise(xz_z * 0.55 + 4.0), groundValueNoise(xz_z * 0.55 + 31.0)) - 0.5) * 2.6 - uZoneRect.xy) / uZoneRect.z;
            int zn_z = int(uZoneRect.w);
            int zi_z = 0, zj_z = 0;
            float D_z = 16.0;
            if (zp_z.x >= 0.0 && zp_z.y >= 0.0 && zp_z.x < uZoneRect.w && zp_z.y < uZoneRect.w) {
              vec3 t0_z = texelFetch(uZoneMap, ivec2(floor(zp_z)), 0).rgb * 255.0;
              zi_z = int(t0_z.r + 0.5); zj_z = int(t0_z.g + 0.5);
              vec2 q_z = zp_z - 0.5; ivec2 q0_z = ivec2(floor(q_z)); vec2 f_z = fract(q_z);
              ivec2 lo_z = ivec2(0), hi_z = ivec2(zn_z - 1);
              float d00_z = texelFetch(uZoneMap, clamp(q0_z, lo_z, hi_z), 0).b, d10_z = texelFetch(uZoneMap, clamp(q0_z + ivec2(1, 0), lo_z, hi_z), 0).b;
              float d01_z = texelFetch(uZoneMap, clamp(q0_z + ivec2(0, 1), lo_z, hi_z), 0).b, d11_z = texelFetch(uZoneMap, clamp(q0_z + ivec2(1, 1), lo_z, hi_z), 0).b;
              D_z = mix(mix(d00_z, d10_z, f_z.x), mix(d01_z, d11_z, f_z.x), f_z.y) * 255.0 / 16.0 * uZoneRect.z; // metres to the zone border
            }
            zi_z = min(zi_z, ${ZONE_MAX - 1}); zj_z = min(zj_z, ${ZONE_MAX - 1});
            if (uZoneDebug > 0.5) {
              gZDbg_g = uZDbg[zi_z];
              if (D_z < 0.5) gZDbg_g *= 0.55; // a dark hairline on every zone border
            } else {
              ZSurf_z S_z = zSurf_z(zi_z, xz_z);
              if (zj_z != zi_z) {
                // edge: soft where earth meets earth; where flooring meets earth the earth creeps over the flooring edge in a ragged, noise-masked fringe
                bool fP_z = uZ[zi_z].w > 0.5, fQ_z = uZ[zj_z].w > 0.5;
                float reach_z = (fP_z || fQ_z) ? 2.6 : 1.8;
                float edge_z = clamp(1.0 - D_z / reach_z, 0.0, 1.0);
                float nz_z = groundValueNoise(xz_z * 2.3) * 0.65 + groundValueNoise(xz_z * 7.1 + 3.0) * 0.35;
                float wq_z;
                if (fP_z && !fQ_z) wq_z = clamp(edge_z * 1.15 + (nz_z - 0.5) * 1.2, 0.0, 1.0) * 0.92;
                else if (!fP_z && fQ_z) wq_z = clamp(edge_z - 0.5 + (nz_z - 0.5) * 0.7, 0.0, 1.0) * 0.5;
                else wq_z = clamp(0.5 * edge_z + (nz_z - 0.5) * edge_z, 0.0, 0.5);
                if (wq_z > 0.003) { ZSurf_z Q_z = zSurf_z(zj_z, xz_z); S_z = zMix_z(S_z, Q_z, zHB_z(S_z.h, Q_z.h, wq_z)); }
              }
              diffuseColor.rgb = S_z.c * mix(vec3(1.0), patchTint, 0.7);
              gZR_g = S_z.r; gZN_g = vec3(S_z.n.x, 0.0, -S_z.n.y); gZOn_g = 1.0;
            }
          }
`;

export function applyGroundNoiseDetail(
  material,
  {
    noiseCellMetres = 30,
    detailTileMultiplier = 22,
    detailFadeMetres = 8,
    // Item 3a (real playtest report — "the village reads as desert", no ground
    // variation at all) — patchy dry-grass tint and a couple of fixed damp spots,
    // same technique as the noise/detail pass above (one more onBeforeCompile
    // block, no new texture asset, no extra draw call or geometry). `grassTint`
    // is a hex colour (this codebase's fixed PALETTE — see src/village.js); left
    // null, no grass pass is compiled at all (the field's own ground material,
    // src/field.js, doesn't want grass patches in a tilled field).
    grassTint = null,
    grassCellMetres = 3.2,
    grassCoverage = 0.42, // 0-1 — roughly the fraction of ground area a patch covers
    // Up to 2 fixed localised damp patches (e.g. near the hand pump) — {x,z,radius,tint}.
    dampSpots = [],
    // Atmosphere task — the large-scale patch tint already existed but read as one
    // flat grey-brown; this multiplies its contrast range (src/atmosphere.js's
    // groundContrastMultiplier) without changing the noise pattern or adding any
    // new texture/geometry. 1 = the original (unmultiplied) contrast.
    patchContrast = 1,
    // Tilled-field furrows: {spacing, originZ, depth} — darker troughs between crop rows (rows run along X, one
    // every `spacing` m from `originZ`), soil clods breaking up the ridge. Same shader pass, no texture, no draw call.
    furrows = null,
    // ORDER-26NOV: true = the zone-blend ground (see getZoneUniforms above) replaces the dryearth/lane area mix and the grass patch tint.
    zones = false,
  } = {}
) {
  const grass = grassTint ? new THREE.Color(grassTint) : null;
  const grassMap = grass ? getGrassCoverTexture() : null;
  const spot0 = dampSpots[0] || null;
  const spot1 = dampSpots[1] || null;
  const ZU = zones ? getZoneUniforms() : null;

  material.onBeforeCompile = (shader) => {
    shader.uniforms.uNoiseScale = { value: 1 / noiseCellMetres };
    shader.uniforms.uDetailScale = { value: detailTileMultiplier };
    shader.uniforms.uDetailFade = { value: detailFadeMetres };
    shader.uniforms.uGrassEnabled = { value: grass ? 1 : 0 };
    shader.uniforms.uGrassScale = { value: 1 / grassCellMetres };
    shader.uniforms.uGrassCoverage = { value: grassCoverage };
    shader.uniforms.uGrassMap = { value: grassMap };
    shader.uniforms.uGrassNormal = { value: grass ? getGrassDetailTexture('normal') : null };
    shader.uniforms.uGrassRough = { value: grass ? getGrassDetailTexture('roughness') : null };
    shader.uniforms.uGrassTint = { value: grass ? new THREE.Vector3(grass.r, grass.g, grass.b) : new THREE.Vector3(0, 0, 0) };
    shader.uniforms.uDampPos0 = { value: new THREE.Vector2(spot0 ? spot0.x : 0, spot0 ? spot0.z : 0) };
    shader.uniforms.uDampRadius0 = { value: spot0 ? spot0.radius : 0 };
    shader.uniforms.uDampTint0 = { value: spot0 ? new THREE.Color(spot0.tint).toArray() : [1, 1, 1] };
    shader.uniforms.uDampPos1 = { value: new THREE.Vector2(spot1 ? spot1.x : 0, spot1 ? spot1.z : 0) };
    shader.uniforms.uDampRadius1 = { value: spot1 ? spot1.radius : 0 };
    shader.uniforms.uDampTint1 = { value: spot1 ? new THREE.Color(spot1.tint).toArray() : [1, 1, 1] };
    shader.uniforms.uPatchContrast = { value: patchContrast };
    if (ZU) {
      shader.uniforms.uZoneOn = ZU.on; shader.uniforms.uZoneDebug = ZU.debug; shader.uniforms.uZoneRect = ZU.rect; shader.uniforms.uZoneMap = ZU.map;
      shader.uniforms.uZCol = ZU.col; shader.uniforms.uZNor = ZU.nor; shader.uniforms.uZRH = ZU.rh;
      shader.uniforms.uZ = ZU.z; shader.uniforms.uZDbg = ZU.dbgCol; shader.uniforms.uZScale = ZU.scale;
    } else { const ge = getGroundExtra(); shader.uniforms.uExtraMix = ge.mix; shader.uniforms.uExAC = { value: ge.maps.a.c }; shader.uniforms.uExAN = { value: ge.maps.a.n };
      shader.uniforms.uExBC = { value: ge.maps.b.c }; shader.uniforms.uExBN = { value: ge.maps.b.n }; }
    shader.uniforms.uLampPool = lampPoolUniform;
    shader.uniforms.uLampPoolMix = lampPoolMix;
    shader.uniforms.uFurrow = { value: new THREE.Vector3(furrows ? furrows.spacing : 0, furrows ? furrows.originZ : 0, furrows ? furrows.depth : 0) };

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos_g;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos_g = (modelMatrix * vec4(transformed, 1.0)).xyz;');

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWorldPos_g;
        uniform float uNoiseScale;
        uniform float uDetailScale;
        uniform float uDetailFade;
        uniform float uGrassEnabled;
        uniform float uGrassScale;
        uniform float uGrassCoverage;
        uniform vec3 uGrassTint;
        uniform sampler2D uGrassMap;
        uniform sampler2D uGrassNormal;
        uniform sampler2D uGrassRough;
        float gGrassMask_g = 0.0;
        // Zone-ground globals (bug fix 27 Nov): gZOn_g is read at the grass-patch
        // check below even when zones:false (no zone ground at all), so it and its
        // siblings must always be declared here, not only inside ZONE_GLSL_COMMON
        // (which is skipped when zones:false) - that mismatch was the cause of the
        // "gZOn_g undeclared identifier" ground-shader compile failure (BACKLOG.md).
        float gZOn_g = 0.0;
        float gZR_g = 1.0;
        vec3 gZN_g = vec3(0.0);
        vec3 gZDbg_g = vec3(0.0);
        uniform vec2 uDampPos0;
        uniform float uDampRadius0;
        uniform vec3 uDampTint0;
        uniform vec2 uDampPos1;
        uniform float uDampRadius1;
        uniform vec3 uDampTint1;
        uniform float uPatchContrast;
        ${zones ? '' : 'uniform float uExtraMix;\nuniform sampler2D uExAC;\nuniform sampler2D uExAN;\nuniform sampler2D uExBC;\nuniform sampler2D uExBN;'}
        float gExA_g = 0.0;
        float gExB_g = 0.0;
        vec2 gExUvA_g = vec2(0.0);
        vec2 gExUvB_g = vec2(0.0);
        uniform vec3 uFurrow;
        uniform vec3 uLampPool[12];
        uniform float uLampPoolMix;

        float groundHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float groundValueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          float a = groundHash(i);
          float b = groundHash(i + vec2(1.0, 0.0));
          float c = groundHash(i + vec2(0.0, 1.0));
          float d = groundHash(i + vec2(1.0, 1.0));
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(a, b, u.x) + (c - a) * u.y * (1.0 - u.x) + (d - b) * u.x * u.y;
        }
        ${zones ? ZONE_GLSL_COMMON : ''}`
      )
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float largeN = groundValueNoise(vWorldPos_g.xz * uNoiseScale);
          // Atmosphere task — the swing around the midpoint is scaled by
          // uPatchContrast (src/atmosphere.js's groundContrastMultiplier) so the
          // ground reads with real tonal variation instead of one flat colour,
          // without changing the noise pattern itself or the baseline brightness.
          vec3 patchBase = vec3(1.0, 0.97, 0.905);
          vec3 patchRange = vec3(0.16, 0.14, 0.09);
          vec3 patchTint = patchBase + (largeN - 0.5) * patchRange * uPatchContrast;
          diffuseColor.rgb *= patchTint;

          float camDist = distance(vWorldPos_g, cameraPosition);
          float detailMix = 1.0 - smoothstep(0.0, uDetailFade, camDist);
          if (detailMix > 0.001) {
            vec3 detailColor = texture2D(map, vMapUv * uDetailScale).rgb;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * detailColor * 1.5, detailMix * 0.5);
          }

          ${zones ? ZONE_GLSL_MAP : ''}
          ${zones ? '' : `if (uExtraMix > 0.5) {
            // Area variety: dry earth and trodden dirt mixed over the base ground by two big, soft noise fields (45 m and 70 m
            // cells, ragged edges from a finer octave). Each patch has its own tint and tile scale, so no one look repeats.
            vec2 wxz_ = vWorldPos_g.xz;
            float nA_ = groundValueNoise(wxz_ / 46.0 + 3.1) * 0.75 + groundValueNoise(wxz_ / 9.0) * 0.25;
            float nB_ = groundValueNoise(wxz_ / 71.0 + 19.7) * 0.75 + groundValueNoise(wxz_ / 11.0 + 5.0) * 0.25;
            gExA_g = smoothstep(0.5, 0.72, nA_) * 0.85;
            gExB_g = smoothstep(0.52, 0.74, nB_) * 0.8 * (1.0 - gExA_g);
            float sA_ = 0.16 + 0.1 * groundValueNoise(wxz_ / 130.0 + 7.0);
            float sB_ = 0.13 + 0.08 * groundValueNoise(wxz_ / 110.0 + 2.0);
            gExUvA_g = wxz_ * sA_; gExUvB_g = wxz_ * sB_;
            vec3 tA_ = vec3(0.92, 0.84, 0.74) * (0.9 + 0.3 * groundValueNoise(wxz_ / 37.0 + 11.0));
            vec3 tB_ = vec3(0.86, 0.8, 0.72) * (0.85 + 0.35 * groundValueNoise(wxz_ / 53.0 + 23.0));
            float lum_ = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            vec3 cA_ = texture2D(uExAC, gExUvA_g).rgb * tA_ * 1.15;
            vec3 cB_ = texture2D(uExBC, gExUvB_g).rgb * tB_ * 1.1;
            diffuseColor.rgb = mix(diffuseColor.rgb, cA_ * (0.75 + 0.5 * lum_), gExA_g);
            diffuseColor.rgb = mix(diffuseColor.rgb, cB_ * (0.75 + 0.5 * lum_), gExB_g);
          }`}

          if (uGrassEnabled > 0.5 && gZOn_g < 0.5) {
            // Two octaves — a coarse one to cluster patches (never an even scatter,
            // item 3b's own rule applied here to the ground tint too), a finer one
            // so each patch's own edge reads as ragged, not a smooth disc.
            float grassCoarse = groundValueNoise(vWorldPos_g.xz * uGrassScale);
            float grassFine = groundValueNoise(vWorldPos_g.xz * uGrassScale * 3.3 + 17.0);
            float grassN = grassCoarse * 0.7 + grassFine * 0.3;
            float grassMask = smoothstep(1.0 - uGrassCoverage - 0.08, 1.0 - uGrassCoverage + 0.08, grassN);
            // Partial strength (0.55, not 1.0) — the gravel texture's own grain stays
            // visible under the tint, reading as sparse dry grass over bare ground,
            // not a solid lawn (art-direction law — sun-faded, never lush).
            // Art review 2 (2026-10-21): the ground still read dry grey-brown, so patches are now real
            // green (tint scaled by the ground's own luminance to keep texture grain), not a 55% multiply.
            float gLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
            vec3 grassCol = uGrassTint * (0.55 + gLum * 1.5);
            // Real photoscanned grass (Poly Haven aerial_grass_rock, CC0): two tilings so repeats do not read,
            // normalised around its mean so the patch keeps the palette's tint but gains real blade-level variation.
            vec3 gScan = texture2D(uGrassMap, vWorldPos_g.xz * 0.37).rgb * 0.6 + texture2D(uGrassMap, vWorldPos_g.xz * 0.113 + 0.5).rgb * 0.4;
            grassCol *= clamp(gScan / vec3(0.40, 0.34, 0.14) * vec3(1.0, 1.0, 1.0), 0.45, 1.7) * 0.5 + 0.5;
            diffuseColor.rgb = mix(diffuseColor.rgb, grassCol, grassMask * 0.88);
            gGrassMask_g = grassMask;
          }

          if (uFurrow.x > 0.0) {
            float fr = fract((vWorldPos_g.z - uFurrow.y) / uFurrow.x + 0.5); // 0.5 = on a crop row
            float trough = 1.0 - abs(fr - 0.5) * 2.0; // 1 at the row ridge, 0 mid-trough
            float clod = groundValueNoise(vWorldPos_g.xz * vec2(1.6, 4.0));
            float furrowShade = mix(1.0 - uFurrow.z, 1.0 + uFurrow.z * 0.35, smoothstep(0.1, 0.9, trough));
            diffuseColor.rgb *= furrowShade * (0.9 + 0.2 * clod);
          }

          float damp0 = 1.0 - smoothstep(0.0, max(uDampRadius0, 0.001), distance(vWorldPos_g.xz, uDampPos0));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uDampTint0, damp0);
          float damp1 = 1.0 - smoothstep(0.0, max(uDampRadius1, 0.001), distance(vWorldPos_g.xz, uDampPos1));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uDampTint1, damp1);
        }`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        ${zones ? 'if (uZoneDebug > 0.5) { totalEmissiveRadiance = gZDbg_g; diffuseColor.rgb = vec3(0.0); }' : ''}
        if (uLampPoolMix > 0.001) {
          float pool = 0.0;
          for (int i = 0; i < ${POOL_N}; i++) {
            if (uLampPool[i].z > 0.5) pool += 1.0 - smoothstep(0.6, ${POOL_RADIUS.toFixed(1)}, distance(vWorldPos_g.xz, uLampPool[i].xy));
          }
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.72, 0.4) * min(pool, 1.0) * uLampPoolMix * 1.1;
        }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        ${zones ? 'if (gZOn_g > 0.5) roughnessFactor = clamp(gZR_g, 0.3, 1.0);' : ''}
        if (gGrassMask_g > 0.001) {
          // Real photoscan roughness (aerial_grass_rock): grass patches are rougher and less uniform than packed earth.
          float gr = texture2D(uGrassRough, vWorldPos_g.xz * 0.37).g * 0.6 + texture2D(uGrassRough, vWorldPos_g.xz * 0.113 + 0.5).g * 0.4;
          roughnessFactor = mix(roughnessFactor, clamp(gr * 1.05, 0.55, 1.0), gGrassMask_g);
        }`
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        ${zones ? 'if (gZOn_g > 0.5) normal = normalize(nonPerturbedNormal + mat3(viewMatrix) * gZN_g * 0.85);' : `if (gExA_g + gExB_g > 0.001) {
          vec3 na_ = texture2D(uExAN, gExUvA_g).xyz * 2.0 - 1.0, nb_ = texture2D(uExBN, gExUvB_g).xyz * 2.0 - 1.0;
          vec3 ew_ = vec3(na_.x * gExA_g + nb_.x * gExB_g, 0.0, -(na_.y * gExA_g + nb_.y * gExB_g));
          normal = normalize(normal + mat3(viewMatrix) * ew_ * 0.6);
        }`}
        if (gGrassMask_g > 0.001) {
          // Flat ground, so the scan's tangent-space normal tilts the world-up normal directly (GL convention).
          vec3 gn = texture2D(uGrassNormal, vWorldPos_g.xz * 0.37).xyz * 2.0 - 1.0;
          vec3 gn2 = texture2D(uGrassNormal, vWorldPos_g.xz * 0.113 + 0.5).xyz * 2.0 - 1.0;
          vec3 gw = vec3(gn.x + gn2.x * 0.6, 0.0, -(gn.y + gn2.y * 0.6));
          normal = normalize(normal + mat3(viewMatrix) * gw * 0.7 * gGrassMask_g);
        }`
      );
  };
  // 24 Nov (efficiency-audit B6, "90 shader programs from 132 materials"): every one of
  // noiseCellMetres/detailTileMultiplier/detailFadeMetres/grassTint/grassCellMetres/
  // grassCoverage/dampSpots/patchContrast/furrows is consumed ONLY as a uniform value
  // above (uNoiseScale, uDetailScale, uGrassTint, uDampPos0/1, uPatchContrast, uFurrow,
  // ...) — none of them is ever interpolated into the GLSL source text itself, and every
  // #include replacement above runs unconditionally regardless of their values (grass/
  // furrow branches are `if (uGrassEnabled > 0.5)`/`if (uFurrow.x > 0.0)` runtime checks
  // on a uniform, not `#ifdef`). The compiled shader is therefore byte-identical for
  // every call to this function, whatever options it's given — so baking those values
  // into the cache key was forcing a needless separate compiled program (and a needless
  // recompile) per distinct options object, when every one of them could already share
  // the one program three.js's own WebGLPrograms cache would hand out (verified: see
  // tmp/verify-ground-cache-key.mjs). A real materials structural difference (map/
  // aoMap/vertexColors present or not, etc.) is still caught by three's OWN automatic
  // part of the program cache key, which this custom key is only ever appended to —
  // this fix only removes the needless extra fragmentation on top of that.
  material.customProgramCacheKey = zones ? () => 'ground-zones-v1' : () => 'ground-noise-detail-v7';
  return material;
}

/** Box geometry needs a uv2 (= uv) for any material using an aoMap. */
export function ensureUv2(geometry) {
  if (!geometry.attributes.uv2) {
    geometry.setAttribute('uv2', geometry.attributes.uv);
  }
  return geometry;
}

/**
 * Task 2 (draw-call budget, docs/parked.md) — bakes a flat tint into a geometry's
 * per-vertex `color` attribute instead of the material's uniform `.color`, so two
 * objects that need different tints (e.g. a mustard wall and a terracotta wall) can
 * still share ONE cached Material (same texture set, same baked repeat=1x1) and be
 * merged into a single draw call via src/mergeUtils.js. Every textured* helper below
 * always writes a `color` attribute (white when no tint) so merge candidates never
 * differ by attribute shape.
 */
export function bakeFlatTintColors(geometry, tint, tintStrength = 1) {
  const count = geometry.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = tint ? new THREE.Color(1, 1, 1).lerp(new THREE.Color(tint), tintStrength) : new THREE.Color(1, 1, 1);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Bakes each BoxGeometry face's own real-world tile count into its UV (see
 * texturedThickBox's doc comment below) — shared by texturedBox/texturedThickBox so
 * every box requests its material at a fixed repeat=1x1 regardless of size, letting
 * same-material boxes of any dimensions merge into one draw call. */
function bakePerFaceBoxUv(geometry, width, height, depth, tileSize) {
  const uv = geometry.attributes.uv;
  // BoxGeometry group/face order: +X, -X, +Y, -Y, +Z, -Z, 4 vertices each.
  const faceDims = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  for (let f = 0; f < 6; f++) {
    const [fw, fh] = faceDims[f];
    const rx = fw / tileSize;
    const ry = fh / tileSize;
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
    }
  }
  uv.needsUpdate = true;
  geometry.setAttribute('uv2', new THREE.BufferAttribute(uv.array.slice(), 2));
}

/**
 * A textured box with each face pair tiled by its OWN real-world dimensions (not one
 * blanket repeat for the whole box, which would sample a thin end-cap face at extreme
 * magnification — see docs/parked.md, the "flat black lane"/"blown-out wall" bugs).
 * Tint is baked into vertex colour (see bakeFlatTintColors) rather than the
 * material's own `.color`, so texturedBox/texturedThickBox calls of the same
 * materialName always share one cached Material regardless of size or tint —
 * required for src/mergeUtils.js to combine them into a single draw call.
 */
export function texturedThickBox(width, height, depth, materialName, opts = {}) {
  const { tileSize = 1.5, tint = null, roughness = 1, tintStrength = 1 } = opts;
  const geometry = new THREE.BoxGeometry(width, height, depth);
  bakePerFaceBoxUv(geometry, width, height, depth, tileSize);
  bakeFlatTintColors(geometry, tint, tintStrength);
  const material = getTiledMaterial(materialName, { repeatX: 1, repeatY: 1, roughness, vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** A solid textured box (roof slabs, plinths, wall blocks with similar-scale faces —
 * see texturedThickBox's doc comment for why blanket single-repeat boxes were
 * replaced by per-face baked UV). Same construction as texturedThickBox; kept as a
 * separate name for call-site clarity ("this is a solid block", not "this is a thin
 * slab"). */
export function texturedBox(width, height, depth, materialName, opts = {}) {
  return texturedThickBox(width, height, depth, materialName, opts);
}

/**
 * A thin double-sided wall as a plane, not a box. A BoxGeometry with one dimension
 * near-zero (a 0.2m-thick wall) gives its end-cap faces the same UV repeat as the big
 * faces, which samples the texture at extreme, near-degenerate magnification and can
 * read as a blown-out/flat highlight (see docs/parked.md). A plane has no end caps.
 * Tint baked into vertex colour, same reasoning as texturedThickBox above — shares
 * one Material with any other plaster/concrete/etc textured* call of the same name.
 */
export function texturedWall(width, height, materialName, opts = {}) {
  const { tileSize = 1.5, tint = null, roughness = 1, tintStrength = 1 } = opts;
  const geometry = new THREE.PlaneGeometry(width, height);
  const uv = geometry.attributes.uv;
  const repeatX = width / tileSize;
  const repeatY = height / tileSize;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
  }
  uv.needsUpdate = true;
  geometry.setAttribute('uv2', new THREE.BufferAttribute(uv.array.slice(), 2));
  bakeFlatTintColors(geometry, tint, tintStrength);
  const material = getTiledMaterial(materialName, { repeatX: 1, repeatY: 1, roughness, vertexColors: true });
  material.side = THREE.DoubleSide; // shared/cached material — every wall in this family renders double-sided
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Structural fix (playtest) — same reasoning as texturedWallBox() below: tag
  // here, once, so every real wall automatically has a real collider derived
  // from its own geometry (see buildCollidersFromScene() in src/collision.js).
  mesh.userData.collider = opts.collider !== false;
  return mesh;
}

/**
 * A textured ground-facing plane (courtyard/yard floor). Like texturedWall, bakes
 * its own real-world repeat into the UV and its tint (if any) into vertex colour, so
 * two floors of different size/tint still request the same cached Material and can
 * be merged with each other (or with same-materialName roof/plinth geometry) via
 * src/mergeUtils.js.
 */
export function texturedFloor(width, depth, materialName, opts = {}) {
  const { tileSize = 1.5, tint = null, roughness = 1, tintStrength = 1 } = opts;
  const geometry = new THREE.PlaneGeometry(width, depth);
  const uv = geometry.attributes.uv;
  const repeatX = width / tileSize;
  const repeatY = depth / tileSize;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * repeatX, uv.getY(i) * repeatY);
  }
  uv.needsUpdate = true;
  geometry.setAttribute('uv2', new THREE.BufferAttribute(uv.array.slice(), 2));
  bakeFlatTintColors(geometry, tint, tintStrength);
  const material = getTiledMaterial(materialName, { repeatX: 1, repeatY: 1, roughness, vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
}

function pseudoRandom01(seed) {
  const x = Math.sin(seed * 12.9898) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Like texturedThickBox's UV rebake, but generalised to any BoxGeometry segment count
 * via geometry.groups (six groups, one per face, covering that face's full index range
 * regardless of subdivision) instead of assuming exactly 4 vertices/face. Also applies
 * a small rotation to the UV pattern (about each face's own centre) before scaling —
 * rotating the SAMPLED pattern per wall, in the geometry, rather than rotating the
 * shared texture object (which would rotate it for every wall using that material).
 */
function rescaleAndRotateBoxFaceUVs(geometry, width, height, depth, tileSize, rotation) {
  const uv = geometry.attributes.uv;
  const index = geometry.index;
  const faceDims = [
    [depth, height],
    [depth, height],
    [width, depth],
    [width, depth],
    [width, height],
    [width, height],
  ];
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  const touched = new Uint8Array(uv.count);
  for (let g = 0; g < geometry.groups.length; g++) {
    const { start, count } = geometry.groups[g];
    const [fw, fh] = faceDims[g];
    const rx = fw / tileSize;
    const ry = fh / tileSize;
    for (let k = start; k < start + count; k++) {
      const vi = index.array[k];
      if (touched[vi]) continue;
      touched[vi] = 1;
      const u = uv.getX(vi) - 0.5;
      const v = uv.getY(vi) - 0.5;
      const ru = u * cos - v * sin;
      const rv = u * sin + v * cos;
      uv.setXY(vi, (ru + 0.5) * rx, (rv + 0.5) * ry);
    }
  }
  uv.needsUpdate = true;
  geometry.setAttribute('uv2', new THREE.BufferAttribute(uv.array.slice(), 2));
}

/**
 * Bakes per-vertex shading into a (height-subdivided) box: a soft dirt darkening near
 * the base, a light sun-bleached lightening near the top, and a faint large-scale
 * blotch so the plaster reads as uneven rather than a flat, uniform colour. Needs
 * `heightSegments > 1` on the geometry to have any vertices between y=0 and the top to
 * hold the transition — see texturedWallBox.
 */
function bakeWallShadeColors(geometry, height, seed = 0, tint = null, tintStrength = 1) {
  const pos = geometry.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const dirtBandTop = Math.min(0.7, height * 0.3); // soft transition zone above the 400mm dirt line
  const bleachStart = Math.max(height - 0.6, height * 0.65);
  // Baked in per-vertex (not material.color) so two walls that need different tints
  // (house mustard vs school yellow vs halwai terracotta) can still share one cached
  // Material and merge into a single draw call — see bakeFlatTintColors above.
  const tintColor = tint ? new THREE.Color(1, 1, 1).lerp(new THREE.Color(tint), tintStrength) : new THREE.Color(1, 1, 1);
  // Per-wall variation: each wall gets its own brightness and a faint warm/cool lean
  // (sun-faded limewash vs. damp), derived from the stable seed.
  const wallBright = 0.94 + pseudoRandom01(seed + 31) * 0.12;
  const lean = (pseudoRandom01(seed + 47) - 0.5) * 0.07;
  const wallR = wallBright * (1 + lean);
  const wallG = wallBright;
  const wallB = wallBright * (1 - lean);
  for (let i = 0; i < pos.count; i++) {
    const worldY = pos.getY(i) + height / 2; // BoxGeometry is centred — 0 at the base
    const x = pos.getX(i);
    const z = pos.getZ(i);

    let shade = 1.0;
    if (worldY < dirtBandTop) {
      const t = 1 - THREE.MathUtils.clamp(worldY / dirtBandTop, 0, 1);
      shade -= t * t * 0.26; // soft — not a hard-edged band
    }
    if (worldY > bleachStart) {
      const t = THREE.MathUtils.clamp((worldY - bleachStart) / Math.max(0.01, height - bleachStart), 0, 1);
      shade += t * 0.1;
    }

    // Large-scale blotch: low-frequency sine combo over world XZ, never a texture, so
    // it costs nothing extra and doesn't repeat visibly at wall scale.
    const blotch =
      Math.sin((x + seed * 3.1) * 0.55) * Math.cos((z * 0.85 - seed * 1.7)) * 0.05 +
      Math.sin((x * 0.21 - z * 0.33 + seed * 2.3)) * 0.03;
    shade += blotch;
    // Soft vertical rain streaks fading down from the top, so a wall reads weathered
    // by monsoon runoff rather than uniformly painted.
    const streak = Math.max(0, Math.sin((x + z) * 3.7 + seed * 5.1) * Math.sin((x - z) * 1.3 + seed)) * Math.pow(THREE.MathUtils.clamp(worldY / height, 0, 1), 0.7);
    shade -= streak * 0.06;
    shade = THREE.MathUtils.clamp(shade, 0.7, 1.12);

    colors[i * 3] = shade * tintColor.r * wallR;
    colors[i * 3 + 1] = shade * tintColor.g * wallG;
    colors[i * 3 + 2] = shade * tintColor.b * wallB;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * A wall box (solid block or thin real-thickness wall — both share BoxGeometry's
 * per-face UV structure, so one function covers house/school blocks AND halwai's thin
 * walls) with, per Fix 4/4: a slightly jittered tiling scale and a small UV rotation
 * so no two walls look identical, plus baked-in vertex-colour dirt/bleach/blotch
 * shading. `seed` should be stable per wall (e.g. derived from its world position) so
 * the variation doesn't change between rebuilds.
 */
export function texturedWallBox(width, height, depth, materialName, opts = {}) {
  const {
    tileSize = 1.5,
    tint = null,
    roughness = 1,
    tintStrength = 1,
    tileJitter = 0.12, // ±12% tiling-scale variance
    rotationJitter = 0.045, // radians — kept small since rotating a tiled texture isn't perfectly seamless
    seed = 0,
  } = opts;

  const jitteredTileSize = tileSize * (1 + (pseudoRandom01(seed) - 0.5) * 2 * tileJitter);
  const rotation = (pseudoRandom01(seed + 11) - 0.5) * 2 * rotationJitter;
  const heightSegments = THREE.MathUtils.clamp(Math.round(height / 0.9), 5, 14);

  const geometry = new THREE.BoxGeometry(width, height, depth, 1, heightSegments, 1);
  rescaleAndRotateBoxFaceUVs(geometry, width, height, depth, jitteredTileSize, rotation);
  bakeWallShadeColors(geometry, height, seed, tint, tintStrength);

  const material = getTiledMaterial(materialName, { repeatX: 1, repeatY: 1, roughness, vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  // Structural fix (playtest): every solid wall in the game is built through this
  // one function — tagging its output here, instead of hand-typing a matching box
  // in src/collision.js, is what makes a collider move/resize/appear automatically
  // whenever the wall itself does. src/mergeUtils.js's merge functions read this
  // tag before folding the mesh away for draw calls and carry the real geometry's
  // world-space box forward as userData.colliderBoxes on whatever mesh actually
  // ends up in the scene; src/collision.js's buildCollidersFromScene() reads
  // whichever of the two it finds. Pass `collider: false` for the rare wall that
  // must not block movement (there are none currently).
  mesh.userData.collider = opts.collider !== false;
  return mesh;
}

/**
 * Soft dirt at wall bases for imported Blender buildings: darkens and warms the
 * albedo within ~0.3-0.6m of the ground with a noisy, uneven upper edge (rain splash
 * and dust), as a shader hook on the existing material (no texture, no draw call).
 * Skips metal and glass so tin roofs and windows stay clean.
 */
export function applyWallBaseGrime(material) {
  if (!material || material.isShaderMaterial || material.userData.baseGrime) return;
  if ((material.metalness || 0) > 0.5 || material.transparent) return;
  if (material.userData.dpVar) removeSurfaceVariation(material);   // grime carries its own mottling/roughness; never stack both
  material.userData.baseGrime = true;
  const ownHook = Object.prototype.hasOwnProperty.call(material, 'onBeforeCompile');
  const prev = ownHook ? material.onBeforeCompile : null;
  const prevKey = ownHook ? material.customProgramCacheKey() : '';
  material.onBeforeCompile = (shader, renderer) => {
    if (prev) prev(shader, renderer);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPos_wg;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPos_wg = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWorldPos_wg;
        float wgHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
        float wgNoise(vec2 p) {
          vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wgHash(i), wgHash(i + vec2(1, 0)), f.x), mix(wgHash(i + vec2(0, 1)), wgHash(i + vec2(1, 1)), f.x), f.y);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float wgN = wgNoise(vec2(vWorldPos_wg.x + vWorldPos_wg.z, vWorldPos_wg.x - vWorldPos_wg.z) * 2.3) * 0.6 + wgNoise(vWorldPos_wg.xz * 9.0 + vWorldPos_wg.y * 4.0) * 0.4;
          float wgEdge = 0.22 + 0.4 * wgN;
          float wgDirt = 1.0 - smoothstep(0.0, wgEdge, vWorldPos_wg.y);
          float wgLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wgLum) * vec3(0.78, 0.70, 0.60), wgDirt * wgDirt * 0.65);
          // Sun-faded paint high up, and faint vertical damp streaks (runoff from sills, drains, eaves)
          float wgFade = smoothstep(2.0, 5.0, vWorldPos_wg.y) * (0.5 + 0.5 * wgNoise(vWorldPos_wg.xz * 0.7));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wgLum) * 1.06 + 0.02, wgFade * 0.22);
          float wgStreak = smoothstep(0.62, 0.95, wgNoise(vec2((vWorldPos_wg.x + vWorldPos_wg.z) * 4.0, vWorldPos_wg.y * 0.35)));
          diffuseColor.rgb *= 1.0 - wgStreak * 0.10 * smoothstep(0.2, 1.5, vWorldPos_wg.y);
          // Large-scale colour mottling (patchy wash/stain, 3-9 m), then no pure white or full saturation
          float wgMot = wgNoise(vWorldPos_wg.xz * 0.33 + vWorldPos_wg.y * 0.21) * 0.65 + wgNoise(vWorldPos_wg.xz * 1.1 - vWorldPos_wg.y * 0.7) * 0.35;
          diffuseColor.rgb *= 0.88 + 0.22 * wgMot;
          float wgL2 = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(vec3(wgL2), diffuseColor.rgb, 0.92);
          diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.9));
          // Chipped plinth wear: speckled paler patches (exposed under-coat) below ~0.7 m, strongest near the foot
          float wgChip = wgNoise(vWorldPos_wg.xz * 14.0 + vWorldPos_wg.y * 11.0) * 0.6 + wgNoise(vWorldPos_wg.xz * 31.0 - vWorldPos_wg.y * 23.0) * 0.4;
          float wgChipM = smoothstep(0.64, 0.8, wgChip) * (1.0 - smoothstep(0.15, 0.7, vWorldPos_wg.y));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(wgL2) * 1.12 + 0.05, wgChipM * 0.45);
        }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Normal-map strength varies 0.55-1.25 across the wall (fresh vs eroded plaster)
          float wgNs = 0.55 + 0.7 * wgNoise(vWorldPos_wg.xz * 0.9 + vWorldPos_wg.y * 0.6);
          normal = normalize(mix(nonPerturbedNormal, normal, wgNs));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        {
          // Non-metal surfaces are matte and uneven: push roughness to 0.8-1.0 with patchy variation
          float wgR = wgNoise(vWorldPos_wg.xz * 2.7 + vWorldPos_wg.y * 1.9);
          roughnessFactor = clamp(max(roughnessFactor, 0.78) + (wgR - 0.5) * 0.18, 0.78, 1.0);
        }`);
  };
  material.customProgramCacheKey = () => `dpWallGrime${prevKey ? '|' + prevKey : ''}`;
  material.needsUpdate = true;
}
