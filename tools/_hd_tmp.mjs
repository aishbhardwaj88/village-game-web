import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf'; import { MeshoptDecoder } from 'meshoptimizer';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
for (const f of process.argv.slice(2)) {
  const doc = await io.read(f); const pts=[];
  for (const node of doc.getRoot().listNodes()) { const mesh=node.getMesh(); if(!mesh) continue; const m=node.getWorldMatrix();
    for (const p of mesh.listPrimitives()) { const mat=p.getMaterial(); if(mat&&/Leaf|Stem|sphere/i.test(mat.getName())) continue; const pos=p.getAttribute('POSITION'); const v=[0,0,0];
      for(let i=0;i<pos.getCount();i++){pos.getElement(i,v); pts.push([m[0]*v[0]+m[4]*v[1]+m[8]*v[2]+m[12],m[1]*v[0]+m[5]*v[1]+m[9]*v[2]+m[13],m[2]*v[0]+m[6]*v[1]+m[10]*v[2]+m[14]]);} } }
  let y0=1e9,y1=-1e9; for(const p of pts){y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1]);} const H=y1-y0;
  // connected components on a grid of cell 0.04H among points above 0.45H
  const c=(+process.env.CELL||0.04)*H, key=(p)=>[Math.floor(p[0]/c),Math.floor(p[1]/c),Math.floor(p[2]/c)].join(','); const cells=new Map();
  for(const p of pts) if(p[1]-y0>(+process.env.YMIN||0.45)*H){const k=key(p); if(!cells.has(k)) cells.set(k,[]); cells.get(k).push(p);}
  const seen=new Set(); const widths=[];
  for(const k of cells.keys()){ if(seen.has(k)) continue; const st=[k]; seen.add(k); let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
    while(st.length){const q=st.pop(); for(const p of cells.get(q)) for(let i=0;i<3;i++){mn[i]=Math.min(mn[i],p[i]);mx[i]=Math.max(mx[i],p[i]);}
      const [a,b,d]=q.split(',').map(Number); for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(let l=-1;l<=1;l++){const n=(a+i)+','+(b+j)+','+(d+l); if(cells.has(n)&&!seen.has(n)){seen.add(n);st.push(n);}}}
    widths.push(Math.max(mx[0]-mn[0],mx[2]-mn[2])/H); }
  widths.sort((a,b)=>b-a); console.log(f.split('/').pop(),'clusters',widths.length,'median head/H',(widths[Math.floor(widths.length/2)]||0).toFixed(3),'p90',(widths[Math.floor(widths.length*0.1)]||0).toFixed(3),'max',(widths[0]||0).toFixed(3));
}
