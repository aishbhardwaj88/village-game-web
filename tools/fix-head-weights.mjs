#!/usr/bin/env node
/**
 * 2 Dec: head-weight cleanup for the Tripo characters. Tripo's auto-rig leaves a few vertices at eye / temple height weighted
 * to Spine2, shoulder or neck. When the body animates they are dragged away from the face: Nai showed a grey spike out of his
 * left eye (4 vertices at the outer eye corner: Spine2 0.55, LeftShoulder 0.25, Neck 0.20). Rule: any vertex in the head (upper 90 % of the Head-bound vertices)
 * of the character's height (above the chin) with more than 20 % weight on Spine/Shoulder bones is re-bound 100 % to Head.
 * Geometry, texture and eyes are untouched. Usage: node tools/fix-head-weights.mjs [--write] <file.glb> ...  (dry run without --write)
 */
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
const args = process.argv.slice(2), write = args.includes('--write'), files = args.filter((a) => !a.startsWith('--'));
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
for (const f of files) {
  const doc = await io.read(f);
  let fixed = 0;
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
    const P = prim.getAttribute('POSITION'), J = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
    if (!J || !W) continue;
    const skin = doc.getRoot().listSkins()[0], names = skin.listJoints().map((j) => j.getName());
    const head = names.findIndex((n) => /Head$/.test(n)); if (head < 0) continue;
    const e = [0, 0, 0], j = [0, 0, 0, 0], w = [0, 0, 0, 0]; let mn = 1e9, mx = -1e9;
    for (let i = 0; i < P.getCount(); i++) { // the head = vertices bound >90 % to Head; only its upper 90 % (above the jaw line) is checked
      P.getElement(i, e); J.getElement(i, j); W.getElement(i, w);
      for (let c = 0; c < 4; c++) if (j[c] === head && w[c] > 0.9) { mn = Math.min(mn, e[1]); mx = Math.max(mx, e[1]); }
    }
    const cut = mn + 0.1 * (mx - mn);
    for (let i = 0; i < P.getCount(); i++) {
      P.getElement(i, e); if (e[1] < cut) continue;
      J.getElement(i, j); W.getElement(i, w);
      let torso = 0; for (let c = 0; c < 4; c++) if (w[c] > 0 && /Spine|Shoulder/.test(names[j[c]])) torso += w[c];
      if (torso > 0.2) { J.setElement(i, [head, 0, 0, 0]); W.setElement(i, [1, 0, 0, 0]); fixed++; console.log('  vertex', i, 'was', j.map((q, c) => w[c] > 0 ? names[q].replace('mixamorig', '') + ':' + w[c].toFixed(2) : '').filter(Boolean).join(',')); }
    }
  }
  console.log(f, 'fixed', fixed);
  if (write && fixed) await io.write(f, doc);
}
