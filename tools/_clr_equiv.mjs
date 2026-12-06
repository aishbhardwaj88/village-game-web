import { register } from 'node:module';
import fs from 'node:fs';
register('data:text/javascript,' + encodeURIComponent(`export async function load(u,c,n){ if(u.endsWith('.json')){ const fs=await import('node:fs'); return {format:'module',shortCircuit:true,source:'export default '+fs.readFileSync(new URL(u),'utf8')}; } return n(u,c); }`));
globalThis.__DOPAHAR_LAYOUT = 'new';
const R = new URL('../', import.meta.url).pathname;
await import(R + 'src/layout/layout.js');
const N = await import(R + 'src/mapRoads.js'); const O = await import(R + 'src/_mapRoads_old.js');
let bad=0,n=0,maxd=0,seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
for(let i=0;i<60000;i++){const x=300+r()*700,z=-300+r()*500;const a=N.drawnRoadClearance(x,z),b=O.drawnRoadClearance(x,z);n++;
 if(b<30){const d=Math.abs(a-b);maxd=Math.max(maxd,d);if(d>1e-9)bad++}else if(a<30)bad++;}
console.log({n,bad,maxd});
let t=performance.now();for(let i=0;i<20000;i++)N.drawnRoadClearance(300+r()*700,-300+r()*500);console.log('new ms/20k',Math.round(performance.now()-t));
t=performance.now();for(let i=0;i<20000;i++)O.drawnRoadClearance(300+r()*700,-300+r()*500);console.log('old ms/20k',Math.round(performance.now()-t));
