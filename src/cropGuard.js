/**
 * Crop guard (8 Dec 2026, art director bug list 13-16). Pure data and maths, no imports of three, so tools/crop-guard-check.mjs runs it in node.
 * RULE: a crop plant (wheat, cabbage, radish, tomato, chilli, brinjal, corn, watermelon...) stands ONLY in a farm field polygon of the map
 * (kind 'crops', label 'new_field', not a sugarcane or marigold-only paint) or in a kitchen-garden bed beside a HOUSE on bare soil.
 * NEVER on concrete, tarmac, a paved yard or platform, a road, a lane or a lawn. Scarecrows stand only in a field, in its middle.
 */
/** Crop model keys (natureModels NATURE keys and placedPropsNew file names). */
export const CROP_KEYS = new Set(['wheat', 'maize', 'corn', 'tomato', 'cabbage', 'radish', 'watermelon', 'jalapeno', 'chilli', 'wheat_row', 'wheat_clump', 'tomato_plant', 'radish_leaf', 'eggplant', 'watermelon_bush', 'corn_a', 'corn_b']);
/** Ground labels (map ground objects, name after the '|') that are paved or hard: no crop on them. */
export const PAVED_GROUND = /platform|parking|Goods yard|Level crossing|Roundabout|Rail|Tempo and auto stand|stand$|Sugarcane buying|Potter|Dung cake|Haystacks|drying ground|Gher yard/i;

export const inRing = (rg, x, z) => { let c = false; for (let i = 0, j = rg.length - 1; i < rg.length; j = i++) { const [xi, zi] = rg[i], [xj, zj] = rg[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
export const ringEdgeDist = (rg, x, z) => { let b = 1e9; for (let i = 0; i < rg.length; i++) { const a = rg[i], c = rg[(i + 1) % rg.length], dx = c[0] - a[0], dz = c[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); b = Math.min(b, Math.hypot(x - (a[0] + dx * t), z - (a[1] + dz * t))); } return b; };

/** Rectangles of every built place's whole site (yard slab included), from its footprint table; open ground (fields, grounds) is skipped. Each: { id, p: ring, bb }. */
export function pavedPolys(places, FP, pad = 1.5) {
  const out = [];
  for (const pl of places) {
    const f = FP[pl.id]; if (!f || f.open || pl.id === 'field') continue;
    const ry = pl.ry ?? 0, c = Math.cos(ry), s = Math.sin(ry);
    for (const b of f.boxes || [f.box]) {
      const p = [[b[0] - pad, b[2] - pad], [b[1] + pad, b[2] - pad], [b[1] + pad, b[3] + pad], [b[0] - pad, b[3] + pad]].map(([u, v]) => [pl.x + u * c + v * s, pl.z - u * s + v * c]);
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
      out.push({ id: pl.id, p, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] });
    }
  }
  return out;
}
/** Paved ground rings of the map objects (platforms, parking, yards). */
export function pavedGround(objects) {
  return objects.filter((o) => o.kind === 'ground' && o.rings?.[0] && PAVED_GROUND.test((o.label.split('|')[1] || o.label).trim()) && !/bank/i.test(o.label)).map((o) => { const rg = o.rings[0], xs = rg.map((q) => q[0]), zs = rg.map((q) => q[1]); return { id: o.label, p: rg, bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)] }; });
}
/** true when (x, z) lies on a paved site (place footprint + pad, or a paved ground ring). */
export function onPaved(list, x, z) { for (const q of list) { const b = q.bb; if (x < b[0] || x > b[2] || z < b[1] || z > b[3]) continue; if (inRing(q.p, x, z)) return q.id; } return null; }

/** Farm-field polygons (crop plants allowed): new_field objects of the map, sugarcane included (cane is a crop too). */
export function fieldRings(objects) {
  return objects.filter((o) => o.kind === 'crops' && /new_field/.test(o.label) && o.rings?.[0]).map((o) => ({ label: (o.label.split('|')[1] || '').trim(), rg: o.rings[0] }));
}
/** Pole of inaccessibility (coarse): the grid point inside the ring furthest from its edge. Where a scarecrow stands. */
export function fieldMiddle(rg, step = 1) {
  const xs = rg.map((q) => q[0]), zs = rg.map((q) => q[1]); let best = null, bd = -1;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) for (let z = Math.min(...zs); z <= Math.max(...zs); z += step) { if (!inRing(rg, x, z)) continue; const d = ringEdgeDist(rg, x, z); if (d > bd) { bd = d; best = [x, z]; } }
  return { x: best?.[0], z: best?.[1], d: bd };
}
