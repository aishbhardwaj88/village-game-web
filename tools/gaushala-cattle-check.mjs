// Gaushala herd check (BUG_BASH row 17): every animal (rough 2 x 0.84 m box at its size) clear of the site solids, the gate lane and each other.
import { GAUSHALA_CATTLE as C } from '../src/gaushalaCattleData.js';
const solids=[[0,-10.5,27,.5],[-13.5,0,.5,21],[13.5,0,.5,21],[-7.8,10.5,11.4,.5],[7.8,10.5,11.4,.5],[11.45,3.75,3.2,4.2],[10.225,-7.775,6.55,5.65],[0.825,4.35,1.3,5.6],[1.35,-2.4,4.7,4.7],[-6.8,8.2,4.8,3.4],[-11.3,8.2,3.3,3.3],[10.95,-3.75,2.2,1.2]];
let bad=0;
C.forEach(([x,z,yaw,s],i)=>{const hl=1.0*s,hw=0.42*s;const pts=[];for(const a of[-1,1])for(const b of[-1,1]){const lx=a*hl,lz=b*hw;pts.push([x+lx*Math.sin(yaw)+lz*Math.cos(yaw),z+lx*Math.cos(yaw)-lz*Math.sin(yaw)]);}
 for(const [px,pz] of pts){for(const [cx,cz,w,d] of solids) if(Math.abs(px-cx)<w/2&&Math.abs(pz-cz)<d/2){console.log('cow',i,'corner in solid',cx,cz);bad++;}}
 if(Math.abs(x)<3&&z>5.5){console.log('gate lane',i);bad++}
 C.forEach(([x2,z2,,s2],j)=>{if(j>i&&Math.hypot(x-x2,z-z2)<(s+s2)*0.75){console.log('close',i,j);bad++}});});
if (bad) { console.error('gaushala-cattle FAIL', bad); process.exit(1); } console.log('gaushala-cattle OK: 12 animals clear of walls, troughs, platform, office, store, gate lane and each other');
