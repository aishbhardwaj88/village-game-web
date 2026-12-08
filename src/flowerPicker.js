/**
 * 8 Dec 2026 late: one review link for her A / B / C choice of flowers at houses with no raised platform (src/housePlants.js FLOWER_MODE).
 * Shown only when the page URL has ?flowers=. Each button reloads the same spot with that option (the planner runs once at load).
 */
export function showFlowerPicker() {
  const q = new URLSearchParams(location.search), cur = (q.get('flowers') || 'B').toUpperCase();
  const opts = [['A', 'A: flowers along the front, touching the road edge'], ['B', 'B: no flowers'], ['C', 'C: flowers on the side walls, near the front']];
  const bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:99999;display:flex;gap:8px;font:600 14px system-ui,sans-serif;pointer-events:auto';
  for (const [k, label] of opts) {
    const b = document.createElement('button');
    b.textContent = label;
    b.style.cssText = `padding:8px 12px;border-radius:8px;border:2px solid #3b2a1a;cursor:pointer;background:${k === cur ? '#3b2a1a' : '#f6efe2'};color:${k === cur ? '#fff' : '#3b2a1a'}`;
    b.addEventListener('pointerdown', (ev) => ev.stopPropagation());
    b.addEventListener('click', (ev) => { ev.stopPropagation(); if (k === cur) return; q.set('flowers', k); location.search = q.toString(); });
    bar.appendChild(b);
  }
  document.body.appendChild(bar);
}
