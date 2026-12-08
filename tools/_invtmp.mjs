import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';
import { statSync, existsSync } from 'node:fs';
await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder});
async function info(f){const d=await io.read(f);let t=0;for(const m of d.getRoot().listMeshes())for(const p of m.listPrimitives()){const i=p.getIndices();t+=(i?i.getCount():p.getAttribute('POSITION').getCount())/3;}
 let tb=0;for(const x of d.getRoot().listTextures())tb+=x.getImage().byteLength;
 const b=getBounds(d.getRoot().listScenes()[0]);return{s:statSync(f).size,t:Math.round(t),tb,d:b.max.map((v,k)=>v-b.min[k])};}
let T=[0,0,0,0,0,0];
for(const f of process.argv.slice(2)){const g=f.replace('.glb','_s.glb');const a=await info(f),b=await info(g);
 const dr=Math.max(...a.d.map((v,k)=>Math.abs(b.d[k]-v)/v));const r=b.t/a.t;
 console.log(f.split('/').pop(),a.s,'>',b.s,'tri',a.t,'>',b.t,'r='+r.toFixed(2),'tex',a.tb,'>',b.tb,'H',a.d[1].toFixed(2),'>',b.d[1].toFixed(2),'drift%',(dr*100).toFixed(1),(r<0.25||dr>0.05)?'KEEP-ORIG':'ok');
 const ok=!(r<0.25||dr>0.05);T[0]+=a.s;T[1]+=ok?b.s:a.s;T[2]+=a.t;T[3]+=ok?b.t:a.t;T[4]+=a.tb;T[5]+=ok?b.tb:a.tb;}
console.log('TOTAL bytes',T[0],'>',T[1],'tris',T[2],'>',T[3],'tex',T[4],'>',T[5]);
