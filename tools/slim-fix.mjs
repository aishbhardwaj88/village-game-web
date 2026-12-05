// Strip real brand marks/text from the 21 FIX slim assets. Usage: node tools/slim-fix.mjs
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {meshopt} from '@gltf-transform/functions';
import {MeshoptDecoder,MeshoptEncoder} from 'meshoptimizer';
import sharp from 'sharp';
import fs from 'fs';
await MeshoptDecoder.ready; await MeshoptEncoder.ready;
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'meshopt.decoder':MeshoptDecoder,'meshopt.encoder':MeshoptEncoder});
const DIR='public/assets/slim/', SHOTS='docs/slim-fix-shots/';
const F='flat', M=(n)=>({median:n});
// per file: map texture index (same order as material base/emissive walk) -> op
const PLAN={
 signage_funny_indian_road_sign_2:{0:{flat:'#b8962a'}},
 signage_funny_indian_road_sign_3:{0:{flat:'#b8962a'}},
 signage_road_sign:{0:{flat:'#35604f'}},
 signage_warning_signs_set:{0:{flat:'#8c3b30'}},
 vehicles_bicycles_bicycle_flying_pigeon_game_ready:{0:M(11)},
 vehicles_buses_indian_bus:Object.fromEntries([5,10,20,23,25,26,27,28,29,30,31,32,33,34,35,37].map(i=>[i,F])),
 vehicles_motorbikes_scooters_rusty_motorbike:{0:M(11)},
 vehicles_motorbikes_scooters_vespa_scooty:{0:M(15)},
 vehicles_motorbikes_scooters_yamaha_rx100:{0:M(15)},
 vehicles_tractors_david_brown_25d_tractor:{0:M(15),1:M(15)},
 vehicles_trucks_eicher_truck:{0:M(15),1:F,3:F,4:M(15)},
 vehicles_trucks_tata_ace:{0:M(15),1:F,3:M(15),4:F},
 vendors_bhelpuri_shop_by_ajay_indian_local_shop:{2:F},
 vendors_ice_cream_thela:{0:F,1:{flat:'#0a0a0a'}},
 vendors_old_fruit_cart:Object.fromEntries([0,1,2,3,4,5,6,7].map(i=>[i,M(11)])),
 vendors_pani_puri_thela_golgappa_thela_chant_redi:{1:F},
 vendors_thela_street_food_stall:{0:{flat:'#8a6a1c'}},
};
const only=process.argv[2];
for(const [name,plan] of Object.entries(PLAN)){
 if(only&&name!==only)continue;
 const path=DIR+name+'.glb'; const d=await io.read('tmp/slim-fix/'+name+'.glb');
 let idx=0; const done=new Map();
 for(const m of d.getRoot().listMaterials()){
  for(const t of [m.getBaseColorTexture(),m.getEmissiveTexture()]){
   if(!t)continue; const i=idx++; const op=plan[i]; if(!op||done.has(t))continue;
   const src=Buffer.from(t.getImage()); const [w,h]=t.getSize();
   let out;
   if(op===F||op.flat){
     let rgb;
     if(op.flat){const c=op.flat;rgb=[1,3,5].map(k=>parseInt(c.slice(k,k+2),16));}
     else{const s=await sharp(src).resize(32,32,{fit:'fill'}).ensureAlpha().raw().toBuffer();let r=0,g=0,b=0,n=0;
       for(let p=0;p<s.length;p+=4){if(s[p+3]<128)continue;const lum=(s[p]+s[p+1]+s[p+2])/3;if(lum>235||lum<12)continue;r+=s[p];g+=s[p+1];b+=s[p+2];n++}
       rgb=n?[r/n,g/n,b/n].map(Math.round):[128,128,128];}
     const noise=Buffer.alloc(w*h*3);for(let p=0;p<noise.length;p+=3){const v=(Math.random()-.5)*14;for(let k=0;k<3;k++)noise[p+k]=Math.max(0,Math.min(255,Math.round(rgb[k]+v)))}
     out=await sharp(noise,{raw:{width:w,height:h,channels:3}}).blur(0.8).webp({quality:80}).toBuffer();
   } else out=await sharp(src).median(op.median).webp({quality:80}).toBuffer();
   const a=await sharp(src).resize(192,192,{fit:'contain',background:'#888'}).png().toBuffer();
   const b=await sharp(out).resize(192,192,{fit:'contain',background:'#888'}).png().toBuffer();
   await sharp({create:{width:384,height:192,channels:3,background:'#888'}}).composite([{input:a,left:0,top:0},{input:b,left:192,top:0}]).jpeg({quality:70}).toFile(`${SHOTS}${name}_t${i}.jpg`);
   t.setImage(new Uint8Array(out)); t.setMimeType('image/webp'); done.set(t,1);
  }
 }
 await d.transform(meshopt({encoder:MeshoptEncoder,level:'medium'}));
 await io.write(path,d);
 console.log(name,done.size,'tex fixed',(fs.statSync(path).size/1048576).toFixed(2),'MB');
}
