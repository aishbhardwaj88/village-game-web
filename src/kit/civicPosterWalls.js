// Builds the real poster walls that src/kit/civicPosterBoxes.js registers with `wall: <material>` (water tank and tubewell sites).
// One shared material by name (no new texture, no text), through texturedWallBox so the wall is a collider like every other wall.
import * as THREE from 'three';
import { texturedWallBox } from '../materials.js';

export function buildCivicPosterWalls(scene, boxes) {
  const list = (boxes || []).filter((b) => b.wall);
  if (!list.length) return 0;
  const group = new THREE.Group(); group.name = 'civic_poster_walls';
  list.forEach((b, i) => {
    const m = texturedWallBox(b.w, b.h, b.d, b.wall, { tileSize: 1.4, seed: 900 + i });
    m.position.set(b.x, (b.y || 0) + b.h / 2, b.z);
    m.rotation.y = b.ry;
    m.name = 'poster_wall_' + (b.name || i).replace(/\s+/g, '_');
    group.add(m);
  });
  scene.add(group);
  import('../collision.js').then((c) => c.requestColliderRebuild && c.requestColliderRebuild()).catch(() => {});
  return list.length;
}
