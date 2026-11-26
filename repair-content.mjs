import { randomUUID } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

let localReady = false;
function ensureLocal(ctx) {
  if (localReady) return;
  ctx.db.exec("CREATE TABLE IF NOT EXISTS repair_content (id TEXT PRIMARY KEY, kind TEXT NOT NULL DEFAULT 'category', title TEXT NOT NULL, description TEXT DEFAULT '', image_url TEXT DEFAULT '', link_url TEXT DEFAULT '', button_label TEXT DEFAULT '', sort_order INTEGER DEFAULT 0, is_active INTEGER DEFAULT 1, created_at TEXT DEFAULT CURRENT_TIMESTAMP)");
  localReady = true;
}
function norm(r) {
  return { id: String(r.id), kind: r.kind, title: r.title || '', description: r.description || '', image_url: r.image_url || '', link_url: r.link_url || '', button_label: r.button_label || '', sort_order: Number(r.sort_order) || 0, is_active: !(r.is_active === false || r.is_active === 0 || r.is_active === '0') };
}
function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = []; let size = 0;
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(Object.assign(new Error('The upload is too large.'), { status: 413 })); req.destroy(); return; } chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}
async function sb(ctx, path, opts = {}) {
  const r = await fetch(ctx.SUPABASE_URL + '/rest/v1/' + path, { ...opts, headers: { apikey: ctx.SUPABASE_KEY, Authorization: 'Bearer ' + ctx.SUPABASE_KEY, 'Content-Type': 'application/json', ...(opts.headers || {}) } });
  const t = await r.text();
  if (!r.ok) throw new Error(t.includes('repair_content') ? 'The repair_content table is missing. Run the SQL in Supabase first.' : 'Supabase: ' + t);
  return t ? JSON.parse(t) : [];
}
async function listAll(ctx) {
  if (ctx.USE_SUPABASE) return (await sb(ctx, 'repair_content?select=*&order=sort_order.asc')).map(norm);
  ensureLocal(ctx);
  return ctx.db.prepare('SELECT * FROM repair_content ORDER BY sort_order ASC, title ASC').all().map(norm);
}
async function upsert(ctx, row) {
  if (ctx.USE_SUPABASE) {
    await sb(ctx, 'repair_content?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: JSON.stringify(row) });
    return;
  }
  ensureLocal(ctx);
  ctx.db.prepare('INSERT INTO repair_content(id,kind,title,description,image_url,link_url,button_label,sort_order,is_active) VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET kind=excluded.kind,title=excluded.title,description=excluded.description,image_url=excluded.image_url,link_url=excluded.link_url,button_label=excluded.button_label,sort_order=excluded.sort_order,is_active=excluded.is_active')
    .run(row.id, row.kind, row.title, row.description, row.image_url, row.link_url, row.button_label, row.sort_order, row.is_active ? 1 : 0);
}
async function remove(ctx, id) {
  if (ctx.USE_SUPABASE) { await sb(ctx, 'repair_content?id=eq.' + encodeURIComponent(id), { method: 'DELETE' }); return; }
  ensureLocal(ctx);
  ctx.db.prepare('DELETE FROM repair_content WHERE id=?').run(id);
}
const okLink = (v) => { v = String(v || '').trim(); return (v === '' || /^(https?:\/\/|\/|mailto:|tel:|[\w-]+\.html)/i.test(v)) ? v : ''; };
const okImg = (v) => { v = String(v || '').trim(); return (v === '' || /^(https?:\/\/|\/uploads\/|assets\/)/i.test(v)) ? v : ''; };

const DEFAULTS = [['smartphone', 'Smartphone', 'Screens, batteries, charging ports and more.'], ['tablet', 'Tablet', 'iPad, Galaxy Tab and other tablet repairs.'], ['pc-laptop', 'PC & Laptop', 'Screens, keyboards, upgrades and software fixes.'], ['gaming-console', 'Gaming Console', 'PlayStation, Xbox and Nintendo repairs.'], ['smartwatch', 'Smartwatch', 'Apple Watch and Galaxy Watch repairs.']];

export async function handleRepairContent(req, res, pathname, ctx) {
  const { json, requireAdmin } = ctx;
  const isPublic = pathname === '/api/repair-content';
  const base = '/api/admin/repair-content';
  const isAdm = pathname === base || pathname.startsWith(base + '/');
  if (!isPublic && !isAdm) return false;
  try {
    if (isPublic) {
      if (req.method !== 'GET') { json(res, 405, { error: 'Method not allowed' }); return true; }
      const rows = await listAll(ctx);
      json(res, 200, { hero: rows.find((r) => r.kind === 'hero') || null, categories: rows.filter((r) => r.kind === 'category' && r.is_active) });
      return true;
    }
    if (!requireAdmin(req, res)) return true;
    if (req.method === 'GET' && pathname === base) {
      const rows = await listAll(ctx);
      json(res, 200, { hero: rows.find((r) => r.kind === 'hero') || null, categories: rows.filter((r) => r.kind === 'category') });
      return true;
    }
    if (req.method === 'POST' && pathname === base + '/upload') {
      const type = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[type];
      if (!ext) { json(res, 415, { error: 'Upload a JPG, PNG or WebP image.' }); return true; }
      const buf = await readBody(req, 6 * 1024 * 1024);
      const name = 'repair-' + Date.now() + '-' + randomUUID().slice(0, 8) + '.' + ext;
      if (ctx.USE_SUPABASE) {
        const r = await fetch(`${ctx.SUPABASE_URL}/storage/v1/object/${ctx.SUPABASE_BUCKET}/${name}`, { method: 'POST', headers: { apikey: ctx.SUPABASE_KEY, Authorization: `Bearer ${ctx.SUPABASE_KEY}`, 'Content-Type': type, 'x-upsert': 'true' }, body: buf });
        if (!r.ok) throw new Error('Image upload failed: ' + (await r.text()));
        json(res, 200, { url: `${ctx.SUPABASE_URL}/storage/v1/object/public/${ctx.SUPABASE_BUCKET}/${name}` });
      } else {
        writeFileSync(join(ctx.UPLOAD_DIR, name), buf);
        json(res, 200, { url: '/uploads/' + name });
      }
      return true;
    }
    if (req.method === 'POST' && pathname === base + '/seed') {
      const rows = await listAll(ctx);
      if (rows.some((r) => r.kind === 'category')) { json(res, 200, { added: 0 }); return true; }
      let n = 0;
      for (const [slug, title, description] of DEFAULTS) { await upsert(ctx, { id: 'cat-' + slug, kind: 'category', title, description, image_url: '', link_url: '', button_label: '', sort_order: ++n * 10, is_active: true }); }
      json(res, 200, { added: n });
      return true;
    }
    if (req.method === 'POST' && pathname === base) {
      const body = JSON.parse((await readBody(req, 200 * 1024)).toString('utf8') || '{}');
      const kind = body.kind === 'hero' ? 'hero' : 'category';
      const title = String(body.title || '').trim().slice(0, 120);
      if (!title) { json(res, 400, { error: 'Enter a title.' }); return true; }
      let id = 'hero';
      if (kind === 'category') id = (body.id && /^[\w-]{1,80}$/.test(String(body.id))) ? String(body.id) : randomUUID();
      const row = { id, kind, title, description: String(body.description || '').trim().slice(0, 600), image_url: okImg(body.image_url), link_url: okLink(body.link_url), button_label: String(body.button_label || '').trim().slice(0, 40), sort_order: Number(body.sort_order) || 0, is_active: body.is_active !== false };
      await upsert(ctx, row);
      json(res, 200, row);
      return true;
    }
    if (req.method === 'DELETE' && pathname.startsWith(base + '/')) {
      const id = decodeURIComponent(pathname.slice(base.length + 1));
      if (id === 'hero') { json(res, 400, { error: 'The hero cannot be deleted.' }); return true; }
      await remove(ctx, id);
      json(res, 200, { ok: true });
      return true;
    }
    json(res, 404, { error: 'Not found' });
    return true;
  } catch (e) {
    json(res, e.status || 500, { error: String(e.message || e) });
    return true;
  }
}