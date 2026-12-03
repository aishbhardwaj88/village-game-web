import * as THREE from 'three';
import { keepOnGround, markFigure, settleDy } from './standOn.js';
import { figureMesh } from './staticPeople.js';

// 3 Dec: no more capsules. A createNPC person is a real baked figure (src/staticPeople.js, ~2k triangles, a bystander base in its idle pose, real height),
// hung under the same group and exposed as group.userData.mesh exactly as the capsule was (routines and stir animations move the group or that mesh).
// The figure kind follows the NPC's name; the tint argument is kept for the callers but the clothes come from the base's own texture.
const KIND_BY_NAME = [[/dadi|maa|mother|aunty|auntie/, 'w50'], [/sister|girl/, 'girl8'], [/child|boy|kid/, 'boy10'], [/teacher|postmaster|post/, 'm35'], [/pitaji|miller|elder|cook|dhaba/, 'm55'], [/banta|chaat|pump|attendant|cyclist|villager/, 'm35']];
const NPC_HEIGHT = 1.7;
const NPC_RADIUS = 0.33;
let seedCounter = 0;

export function createNPC(tint, position, rotationY = 0, name = 'npc') {
  const group = new THREE.Group();
  group.name = name;
  const hit = KIND_BY_NAME.find(([re]) => re.test(name.toLowerCase()));
  const mesh = figureMesh(hit ? hit[1] : 'm', ++seedCounter * 3 + (typeof tint === 'number' ? tint % 11 : 0));
  group.add(mesh);
  group.userData.ground = { owned: true }; // the figure's feet are at its own y 0 (not a capsule centred at 0.85): src/npcRoutines.js walkGround must not re-centre it
  group.userData.mesh = mesh; // exposed for in-place animations (item 8's kadhai stir) that shouldn't move the group itself

  group.position.set(position.x, 0, position.z);
  group.rotation.y = rotationY;

  // Feet on whatever is under them (docs/PARALLEL.md G1): a post office plinth, a dhaba platform, a road's raised
  // surface, a dug bank. Only the figure's own height inside the group moves, so routines that drive the group's
  // position (src/npcRoutines.js, rooftop waypoints) keep working; walkers re-settle as they move.
  markFigure(mesh);
  keepOnGround(group, (scene) => {
    const dy = settleDy(scene, mesh);
    if (Math.abs(dy) > 0.004 && Math.abs(dy) < 1.2) mesh.position.y += dy;
  }, true);

  return group;
}

export { NPC_HEIGHT, NPC_RADIUS };
