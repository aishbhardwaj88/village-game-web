/**
 * 5 Dec (owner: white glow on the player rider's lap): per-vertex ambient occlusion, computed ONCE at bake time on the CPU
 * (zero download). The baked rider geometry is voxelised into a coarse occupancy grid, then from every vertex RAYS
 * cosine-distributed hemisphere rays are marched through it. Result: attribute 'aOcc' (0 = open, 1 = fully enclosed);
 * the shader patch below scales the env / ambient light by (1 - aOcc), so concave up-facing folds (lap, shirt hem
 * between the thighs and hands) stop catching the studio environment. A mesh WITHOUT aOcc reads 0 in the shader
 * (disabled vertex attribute = 0), so the shared rider material stays unchanged on anything not baked.
 */
const RAYS = 20, CELLS = 96, MAX_D = 0.28; // metres (baked geometry is in vehicle-local metres)

// fixed cosine-weighted hemisphere directions around +Z (golden spiral)
const DIRS = (() => { const d = []; for (let i = 0; i < RAYS; i++) { const u = (i + 0.5) / RAYS, r = Math.sqrt(u), a = i * 2.399963; d.push([r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - u)]); } return d; })();

/** pos: Float32Array xyz, nor: Float32Array xyz, idx: index array. Returns Float32Array occlusion per vertex. */
export function computeOcclusion(pos, nor, idx) {
  const nv = pos.length / 3; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
  for (let i = 0; i < nv; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  const ext = Math.max(x1 - x0, y1 - y0, z1 - z0) + 1e-4, h = ext / CELLS, N = CELLS + 1, inv = 1 / h, grid = new Uint8Array(N * N * N);
  const mark = (x, y, z) => { const i = Math.floor((x - x0) * inv), j = Math.floor((y - y0) * inv), k = Math.floor((z - z0) * inv); if (i >= 0 && j >= 0 && k >= 0 && i < N && j < N && k < N) grid[(k * N + j) * N + i] = 1; };
  // voxelise: barycentric samples at half-cell spacing on every triangle
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
    const ex = pos[b] - pos[a], ey = pos[b + 1] - pos[a + 1], ez = pos[b + 2] - pos[a + 2], fx = pos[c] - pos[a], fy = pos[c + 1] - pos[a + 1], fz = pos[c + 2] - pos[a + 2];
    const L = Math.max(Math.hypot(ex, ey, ez), Math.hypot(fx, fy, fz), Math.hypot(fx - ex, fy - ey, fz - ez)), s = Math.max(1, Math.ceil(L * inv * 2));
    for (let u = 0; u <= s; u++) for (let v = 0; v <= s - u; v++) { const p = u / s, q = v / s; mark(pos[a] + ex * p + fx * q, pos[a + 1] + ey * p + fy * q, pos[a + 2] + ez * p + fz * q); }
  }
  const occ = new Float32Array(nv), step = h * 0.75, start = h * 0.5, nSteps = Math.ceil((MAX_D - start) / step);
  for (let i = 0; i < nv; i++) {
    let nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2]; const nl = Math.hypot(nx, ny, nz); if (nl < 1e-6) continue; nx /= nl; ny /= nl; nz /= nl;
    // tangent frame
    let tx, ty, tz; if (Math.abs(nx) < 0.9) { tx = 0; ty = -nz; tz = ny; } else { tx = nz; ty = 0; tz = -nx; } const tl = Math.hypot(tx, ty, tz); tx /= tl; ty /= tl; tz /= tl;
    const bx = ny * tz - nz * ty, by = nz * tx - nx * tz, bz = nx * ty - ny * tx;
    const px = pos[i * 3] + nx * h * 1.5, py = pos[i * 3 + 1] + ny * h * 1.5, pz = pos[i * 3 + 2] + nz * h * 1.5; let hit = 0; // start 1.5 cells off the surface along the normal (no self-hits on grazing rays)
    for (const d of DIRS) {
      const dx = tx * d[0] + bx * d[1] + nx * d[2], dy = ty * d[0] + by * d[1] + ny * d[2], dz = tz * d[0] + bz * d[1] + nz * d[2];
      let r = start;
      for (let s = 0; s < nSteps; s++, r += step) {
        const gi = Math.floor((px + dx * r - x0) * inv), gj = Math.floor((py + dy * r - y0) * inv), gk = Math.floor((pz + dz * r - z0) * inv);
        if (gi < 0 || gj < 0 || gk < 0 || gi >= N || gj >= N || gk >= N) break;
        if (grid[(gk * N + gj) * N + gi]) { hit += 1 - 0.5 * (r / MAX_D); break; } // nearer blockers count more
      }
    }
    const f = Math.min(1, Math.max(0, (hit / RAYS - 0.25) / 0.6)); occ[i] = f * f * (3 - 2 * f); // only clearly enclosed vertices (folds, lap, under the arms) count; open cloth stays 0
  }
  return occ;
}

/** chain the AO into a (shared) rider material once: indirect light x (1 - aOcc), direct diffuse a little. Cache-key safe. */
export function patchAOMaterial(mat) {
  if (!mat || mat.userData.aoPatched) return; mat.userData.aoPatched = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, rd) => {
    if (prev) prev(sh, rd);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aOcc;\nvarying float vOcc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOcc = aOcc;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOcc;')
      .replace('#include <aomap_fragment>', '{ float bao = 1.0 - 0.75 * clamp(vOcc, 0.0, 1.0); reflectedLight.indirectDiffuse *= bao; reflectedLight.indirectSpecular *= bao * bao; reflectedLight.directDiffuse *= mix(1.0, bao, 0.35); }\n#include <aomap_fragment>');
  };
  mat.customProgramCacheKey = () => prevKey() + 'bakeao1';
  mat.needsUpdate = true;
}
