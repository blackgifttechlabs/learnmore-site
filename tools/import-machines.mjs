import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
const env={};
for(const l of readFileSync('.env','utf8').split(/\r?\n/)){const m=l.match(/^\s*([A-Za-z_]+)\s*=\s*(.*)$/);if(m)env[m[1]]=m[2].trim().replace(/^["']|["']$/g,'');}
if(!env.SUPABASE_URL||!env.SUPABASE_SERVICE_ROLE_KEY){console.log('No Supabase settings in .env - stopping, nothing written.');process.exit(1);}
const base=env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/accessories';
const H={apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY,'Content-Type':'application/json'};
const items=JSON.parse(readFileSync('tools/machines.json','utf8').replace(/^\uFEFF/,''));
const r0=await fetch(base+'?select=name,category',{headers:H});
if(!r0.ok){console.log('Read failed',r0.status,await r0.text());process.exit(1);}
const have=new Set((await r0.json()).filter(x=>x.category==='Repair Machines').map(x=>x.name));
const now=new Date().toISOString();
const rows=items.filter(x=>!have.has(x.name)).map(x=>({id:randomUUID(),name:x.name,category:'Repair Machines',description:x.description||'',image_url:x.image_url,price:null,currency:'USD',is_active:1,sort_order:x.sort,created_at:now,updated_at:now}));
console.log('already there:',items.length-rows.length,' to add:',rows.length);
if(rows.length){const r=await fetch(base,{method:'POST',headers:{...H,Prefer:'return=minimal'},body:JSON.stringify(rows)});
console.log(r.ok?'Inserted '+rows.length+' items.':'Insert failed '+r.status+' '+await r.text());}