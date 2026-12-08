import fs from 'node:fs';
const R = new URL('../', import.meta.url).pathname;
const plan = JSON.parse(fs.readFileSync(R + 'src/kit/housesPlanData.json', 'utf8'));
const houses = plan.rows.map((r) => ({ x: r[1], z: r[2], ry: r[3], w: r[4], d: r[5] }));
const f = R + 'src/placedPropsNewData.js'; let src = fs.readFileSync(f, 'utf8');
const rd = (h, x, z) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.ry), s = Math.sin(h.ry), lx = dx * c - dz * s, lz = dx * s + dz * c; return Math.hypot(Math.max(0, Math.abs(lx) - h.w / 2), Math.max(0, Math.abs(lz) - h.d / 2)); };
src = src.replace(/\{ f: '(jasmine_climber|snail_vine_climber)', x: ([\d.-]+), z: ([\d.-]+), yaw: ([\d.-]+), k: ([\d.]+), host: 'house#(\d+)' \}/g, (m, fl, x, z, yaw, k, hi) => {
  x = +x; z = +z; yaw = +yaw; const h = houses[+hi], d = rd(h, x, z), nx = Math.sin(yaw), nz = Math.cos(yaw), mv = d - 0.1;
  const nx2 = +(x - nx * mv).toFixed(2), nz2 = +(z - nz * mv).toFixed(2); console.log(fl, 'house', hi, 'was', d.toFixed(2), 'now', rd(h, nx2, nz2).toFixed(2));
  return `{ f: '${fl}', x: ${nx2}, z: ${nz2}, yaw: ${yaw}, k: ${k}, host: 'house#${hi}' }`; });
fs.writeFileSync(f, src);
