import fs from 'node:fs';
const f='tools/licence-records.json'; const raw=fs.readFileSync(f,'utf8'); const j=JSON.parse(raw);
const recs=Array.isArray(j)?j:(j.records||j.items||Object.values(j).find(Array.isArray));
let added=0,missing=[];
const files=fs.readdirSync('.',{recursive:true}).filter?.(()=>false);
import {execSync} from 'node:child_process';
const sfiles=execSync("ls public/assets/*/*_s.glb").toString().trim().split('\n');
for(const s of sfiles){const o=s.replace('_s.glb','.glb');let hit=false;
 for(const r of recs){const m=r.match; if(!m)continue; const arr=Array.isArray(m)?m:[m]; if(arr.includes(o)&&!arr.includes(s)){ if(Array.isArray(m))m.push(s); else r.match=[m,s]; hit=true;added++;break;} else if(arr.includes(s)){hit=true;break;}}
 if(!hit)missing.push(s);}
fs.writeFileSync(f,JSON.stringify(j,null,1)+'\n');console.log('added',added,'missing',missing.join(' '));
