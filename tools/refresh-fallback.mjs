import { readFileSync, writeFileSync, copyFileSync, existsSync } from 'node:fs';
const env={};
for(const l of readFileSync('.env','utf8').split(/\r?\n/)){const m=l.match(/^\s*([A-Za-z_]+)\s*=\s*(.*)$/);if(m)env[m[1]]=m[2].trim().replace(/^["']|["']$/g,'');}
const H={apikey:env.SUPABASE_SERVICE_ROLE_KEY,Authorization:'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY};
const r=await fetch(env.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/accessories?is_active=eq.1&order=sort_order.asc,created_at.desc',{headers:H});
if(!r.ok){console.log('Read failed',r.status);process.exit(1);}
const rows=await r.json();
const mc=rows.filter(x=>x.category==='Repair Machines').length;
console.log('active products:',rows.length,' repair machines:',mc);
if(mc===0){console.log('Import not found - stopping.');process.exit(2);}
const f='public/assets/data/accessories.json';
if(existsSync(f))copyFileSync(f,f+'.bak');
writeFileSync(f,JSON.stringify(rows,null,2));
console.log('Fallback file refreshed.');