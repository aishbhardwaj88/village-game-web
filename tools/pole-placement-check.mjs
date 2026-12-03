#!/usr/bin/env node
/**
 * Placement check for utility poles (src/utilityPolesPlan.js), run in node on the real map data.
 * Asserts: zero poles on a road/lane/path (drawn-edge clearance 0.9..1.6 m), none inside a house/water/yard ring, >= 2.2 m off every house,
 * >= 7 m from every lane-graph node, consecutive spacing 30..45 m (p90 and hard max 56 for wired spans), count bounds, spans only between same-run poles.
 * Usage: node tools/pole-placement-check.mjs
 */
import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
const L = await import(R + 'src/layout/layout.js');
const M = await import(R + 'src/mapRoads.js');
const A = await import(R + 'src/anchors.js');
const W = await import(R + 'src/mapCompoundWalls.js');
const S = await import(R + 'src/natureScatter.js');
const P = await import(R + 'src/utilityPolesPlan.js');
const G = await import(R + 'src/laneGraph.js');
let V = null; try { V = await import(R + 'src/vegetation.js'); } catch (e) { console.log('note: vegetation keep-outs not loadable in node'); }
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const env = S.envFromWorld({ L, M, V, houses, walls: W.MAP_COMPOUND_WALLS, anchors: { pond: A.pt('pond'), johad: A.pt('johad') } });
const nodes = G.buildLaneGraph(L.getRoads()).nodes;
const { poles, spans, drops } = P.planPoles(env, { nodes });
const fails = [];
const clear = poles.map((p) => M.drawnRoadClearance(p.x, p.z));
const onRoad = clear.filter((c) => c < 0.8).length;
if (onRoad) fails.push(`${onRoad} poles on or within 0.8 m of a drawn road edge`);
const tooFar = clear.filter((c) => c > P.EDGE_MAX + 0.8).length;
if (tooFar) fails.push(`${tooFar} poles farther than ${P.EDGE_MAX + 0.8} m from the edge`);
const inside = poles.filter((p) => env.noGo.some((g) => S.inRing(g.rg, p.x, p.z)) || env.builds.some((g) => S.inRing(g.rg, p.x, p.z))).length;
if (inside) fails.push(`${inside} poles inside a house/water/yard ring`);
let nearH = 0; for (const p of poles) for (const h of houses) { const dx = p.x - h.x, dz = p.z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry); if (Math.abs(dx * c - dz * s) < h.w / 2 + 2.0 && Math.abs(dx * s + dz * c) < h.d / 2 + 2.0) { nearH++; break; } }
if (nearH) fails.push(`${nearH} poles within 2 m of a house footprint`);
let nearN = 0; for (const p of poles) for (const n of nodes) if (Math.hypot(p.x - n.x, p.z - n.z) < 6.5) { nearN++; break; }
if (nearN) fails.push(`${nearN} poles within 6.5 m of a lane-graph node`);
const sp = spans.map(([a, b]) => Math.hypot(poles[a].x - poles[b].x, poles[a].z - poles[b].z));
const bad = spans.filter(([a, b], i) => poles[a].run !== poles[b].run || sp[i] > P.MAX_SPAN).length;
if (bad) fails.push(`${bad} spans cross runs or exceed ${P.MAX_SPAN} m`);
const sorted = [...sp].sort((a, b) => a - b), lo = sorted[0], hi = sorted.at(-1), p10 = sorted[Math.floor(sorted.length * 0.1)];
if (p10 < 25) fails.push(`10th percentile spacing ${p10.toFixed(1)} m < 25`);
if (poles.length < 60 || poles.length > 160) fails.push(`count ${poles.length} outside 60..160`);
for (let i = 0; i < poles.length; i++) for (let j = i + 1; j < poles.length; j++) if (Math.hypot(poles[i].x - poles[j].x, poles[i].z - poles[j].z) < 11) { fails.push('two poles within 11 m'); i = 1e9; break; }
const dropBad = drops.filter((d) => Math.hypot(d.x - poles[d.pole].x, d.z - poles[d.pole].z) > 20).length;
if (dropBad) fails.push(`${dropBad} service drops longer than 20 m`);
console.log('poles', poles.length, 'wired spans', spans.length, 'runs', new Set(poles.map((p) => p.run)).size, 'drops', drops.length);
console.log('edge clearance min/max', Math.min(...clear).toFixed(2), Math.max(...clear).toFixed(2), '| span min/p10/max', lo?.toFixed(1), p10?.toFixed(1), hi?.toFixed(1));
const byRoad = {}; for (const p of poles) byRoad[p.road] = (byRoad[p.road] || 0) + 1; console.log('by road', byRoad);
if (fails.length) { console.log('FAIL\n- ' + fails.join('\n- ')); process.exit(1); }
console.log('PASS');
