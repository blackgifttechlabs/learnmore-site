import { createServer } from 'node:http';
import { createReadStream, mkdirSync, unlinkSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve, sep } from 'node:path';
import { createHmac, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const IS_VERCEL = process.env.VERCEL === '1';

// Automatically load .env if present
function loadEnv() {
  const envPath = join(ROOT, '.env');
  if (!existsSync(envPath)) return;
  try {
    const raw = readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq <= 0) continue;
      const key = trimmed.slice(0, eq).trim();
      let val = trimmed.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (process.env[key] === undefined) {
        process.env[key] = val;
      }
    }
  } catch (err) {
    console.warn('Warning: Could not parse .env file:', err.message);
  }
}
loadEnv();

const STATIC_DIR = resolve(ROOT, 'public');
const DATA_DIR = resolve(process.env.DATA_DIR || (IS_VERCEL ? join(tmpdir(), 'learnotech-data') : join(ROOT, 'data')));
const UPLOAD_DIR = join(DATA_DIR, 'uploads');
const DB_FILE = resolve(process.env.DATABASE_FILE || join(DATA_DIR, 'learnotech.sqlite'));
const PORT = Number(process.env.PORT || 8080);
const ADMIN_USER = process.env.LEARNOTECH_ADMIN_USERNAME || 'Kevin';
const ADMIN_PASSWORD = process.env.LEARNOTECH_ADMIN_PASSWORD || '12345678';
const SESSION_SECRET = process.env.LEARNOTECH_SESSION_SECRET || randomBytes(32).toString('hex');
const MAX_IMAGE = 5 * 1024 * 1024;
const MAX_REQUEST = MAX_IMAGE + 256 * 1024;

// Supabase configuration
const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_KEY || process.env.SUPABASE_ANON_KEY || '';
const SUPABASE_BUCKET = process.env.SUPABASE_STORAGE_BUCKET || 'learnotech-media';
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_KEY);
const VERCEL_CONFIG_MISSING = [
  !SUPABASE_URL && 'SUPABASE_URL',
  !process.env.SUPABASE_SERVICE_ROLE_KEY && 'SUPABASE_SERVICE_ROLE_KEY',
  !process.env.LEARNOTECH_ADMIN_USERNAME && 'LEARNOTECH_ADMIN_USERNAME',
  !process.env.LEARNOTECH_ADMIN_PASSWORD && 'LEARNOTECH_ADMIN_PASSWORD',
  !process.env.LEARNOTECH_SESSION_SECRET && 'LEARNOTECH_SESSION_SECRET',
  process.env.LEARNOTECH_SESSION_SECRET && process.env.LEARNOTECH_SESSION_SECRET.length < 32 && 'LEARNOTECH_SESSION_SECRET (at least 32 characters)'
].filter(Boolean);

// Always ensure local directories exist as fallback
mkdirSync(UPLOAD_DIR, { recursive: true });
mkdirSync(dirname(DB_FILE), { recursive: true });
const db = new DatabaseSync(DB_FILE);
db.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL DEFAULT 'website',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS accessories (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '', image_url TEXT NOT NULL,
    price REAL, currency TEXT NOT NULL DEFAULT 'USD', is_active INTEGER NOT NULL DEFAULT 1,
    sort_order INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS adverts (
    id TEXT PRIMARY KEY, tag TEXT NOT NULL DEFAULT 'What''s new', title TEXT NOT NULL,
    body TEXT NOT NULL, image_url TEXT, button_label TEXT, button_url TEXT,
    published INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

for (const col of ['old_price REAL','rating REAL','reviews INTEGER']) { try { db.exec('ALTER TABLE accessories ADD COLUMN ' + col); } catch {} }

/* ARTICLES-FEATURE: table */
db.exec(`CREATE TABLE IF NOT EXISTS articles (
  id TEXT PRIMARY KEY, tag TEXT NOT NULL DEFAULT 'Article', title TEXT NOT NULL, excerpt TEXT NOT NULL DEFAULT '',
  cover_url TEXT, content_html TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL
)`);
const mimeTypes = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.woff': 'font/woff', '.woff2': 'font/woff2', '.map': 'application/json'
};

const json = (res, status, value, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(value));
};
const fail = (res, status, message) => json(res, status, { detail: message });
const cleanText = (value, max = 600) => String(value ?? '').trim().slice(0, max);
const asBool = (value, fallback = false) => value == null ? fallback : ['true', '1', 'on', 'yes'].includes(String(value).toLowerCase());

function passwordMatches(candidate) {
  const supplied = Buffer.from(String(candidate ?? ''), 'utf8');
  const expected = Buffer.from(ADMIN_PASSWORD, 'utf8');
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}
async function adminStoredHash() {
  try {
    if (USE_SUPABASE) {
      const r = await supabaseRest('/rest/v1/admin_settings?key=eq.admin_password&select=value&limit=1');
      return Array.isArray(r) && r[0] ? String(r[0].value) : null;
    }
    db.exec('CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)');
    const row = db.prepare('SELECT value FROM admin_settings WHERE key=?').get('admin_password');
    return row ? String(row.value) : null;
  } catch (error) {
    if (String(error && error.message || '').includes('admin_settings')) return null;
    throw error;
  }
}
function hashAdminPassword(pw) {
  const salt = randomBytes(16);
  return 'scrypt$' + salt.toString('hex') + '$' + scryptSync(pw, salt, 64).toString('hex');
}
function verifyAdminHash(pw, stored) {
  const p = String(stored).split('$');
  if (p.length !== 3 || p[0] !== 'scrypt') return false;
  const salt = Buffer.from(p[1], 'hex'), expected = Buffer.from(p[2], 'hex');
  const got = scryptSync(String(pw ?? ''), salt, expected.length);
  return got.length === expected.length && timingSafeEqual(got, expected);
}
async function adminPasswordOk(pw) {
  const stored = await adminStoredHash();
  return stored ? verifyAdminHash(pw, stored) : passwordMatches(pw);
}
function cookieValue(req, key) {
  const cookie = req.headers.cookie || '';
  const found = cookie.split(';').map(v => v.trim()).find(v => v.startsWith(`${key}=`));
  return found ? decodeURIComponent(found.slice(key.length + 1)) : '';
}
function isAdmin(req) {
  const token = cookieValue(req, 'learnotech_session');
  const [expiry, signature] = token.split('.');
  if (!/^\d+$/.test(expiry || '') || !/^[a-f0-9]{64}$/.test(signature || '') || Number(expiry) < Date.now()) return false;
  const expected = createHmac('sha256', SESSION_SECRET).update(expiry).digest('hex');
  const supplied = Buffer.from(signature, 'hex');
  const verified = Buffer.from(expected, 'hex');
  return supplied.length === verified.length && timingSafeEqual(supplied, verified);
}
function requireAdmin(req, res) {
  if (isAdmin(req)) return true;
  fail(res, 401, 'Sign in to the Admin page first.');
  return false;
}
async function readBody(req, limit = MAX_REQUEST) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw Object.assign(new Error('The upload is too large.'), { status: 413 });
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
async function readJson(req) {
  try { return JSON.parse((await readBody(req, 128 * 1024)).toString('utf8') || '{}'); }
  catch (error) { if (error.status) throw error; throw Object.assign(new Error('Invalid request data.'), { status: 400 }); }
}
function parseMultipart(buffer, contentType) {
  const boundary = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)?.slice(1).find(Boolean)?.trim();
  if (!boundary) throw Object.assign(new Error('Invalid upload form.'), { status: 400 });
  const delimiter = Buffer.from(`--${boundary}`);
  const fields = Object.create(null);
  let file = null;
  let cursor = 0;
  while (true) {
    const start = buffer.indexOf(delimiter, cursor);
    if (start < 0) break;
    let partStart = start + delimiter.length;
    if (buffer.subarray(partStart, partStart + 2).equals(Buffer.from('--'))) break;
    if (buffer.subarray(partStart, partStart + 2).equals(Buffer.from('\r\n'))) partStart += 2;
    const headerEnd = buffer.indexOf(Buffer.from('\r\n\r\n'), partStart);
    if (headerEnd < 0) break;
    const headers = buffer.subarray(partStart, headerEnd).toString('utf8');
    const dataStart = headerEnd + 4;
    const next = buffer.indexOf(delimiter, dataStart);
    if (next < 0) break;
    let dataEnd = next;
    if (buffer.subarray(dataEnd - 2, dataEnd).equals(Buffer.from('\r\n'))) dataEnd -= 2;
    const disposition = /content-disposition:\s*form-data;([^\r\n]+)/i.exec(headers)?.[1] || '';
    const name = /name="([^"]+)"/i.exec(disposition)?.[1];
    const filename = /filename="([^"]*)"/i.exec(disposition)?.[1];
    if (name && filename !== undefined && filename !== '') {
      if (file) throw Object.assign(new Error('Only one photo can be uploaded at a time.'), { status: 400 });
      file = { name, filename, type: /content-type:\s*([^\r\n]+)/i.exec(headers)?.[1]?.trim().toLowerCase() || '', data: buffer.subarray(dataStart, dataEnd) };
    } else if (name) fields[name] = buffer.subarray(dataStart, dataEnd).toString('utf8');
    cursor = next;
  }
  return { fields, file };
}

// Local image handling
function saveLocalImage(file) {
  if (!file || !file.data.length) throw Object.assign(new Error('Choose a photo first.'), { status: 400 });
  if (file.data.length > MAX_IMAGE) throw Object.assign(new Error('Photos must be 5 MB or smaller.'), { status: 413 });
  const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
  const extension = extensions[file.type];
  if (!extension) throw Object.assign(new Error('Use a JPG, PNG or WebP photo.'), { status: 400 });
  const filename = `${randomUUID()}${extension}`;
  const target = join(UPLOAD_DIR, filename);
  writeFileSync(target, file.data, { flag: 'wx' });
  return `/uploads/${filename}`;
}
function deleteLocalImage(url) {
  if (!url || !url.startsWith('/uploads/')) return;
  const filename = url.slice('/uploads/'.length);
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) return;
  const target = join(UPLOAD_DIR, filename);
  if (existsSync(target)) unlinkSync(target);
}

// Supabase REST client
async function supabaseRest(path, options = {}) {
  const url = `${SUPABASE_URL}${path}`;
  const headers = {
    'apikey': SUPABASE_KEY,
    'Authorization': `Bearer ${SUPABASE_KEY}`,
    'Content-Type': 'application/json',
    'Prefer': options.prefer || 'return=representation',
    ...options.headers,
  };
  const response = await fetch(url, { ...options, headers });
  if (!response.ok) {
    let msg = '';
    try {
      const errJson = await response.json();
      msg = errJson.message || errJson.error || errJson.hint || JSON.stringify(errJson);
    } catch {
      msg = await response.text();
    }
    const err = new Error(`Supabase (${response.status}): ${msg || response.statusText}`);
    err.status = response.status >= 500 ? 502 : response.status;
    throw err;
  }
  if (response.status === 204) return null;
  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return await response.json();
  return await response.text();
}

// Supabase Storage handling
async function saveSupabaseImage(file) {
  if (!file || !file.data.length) throw Object.assign(new Error('Choose a photo first.'), { status: 400 });
  if (file.data.length > MAX_IMAGE) throw Object.assign(new Error('Photos must be 5 MB or smaller.'), { status: 413 });
  const extensions = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
  const extension = extensions[file.type];
  if (!extension) throw Object.assign(new Error('Use a JPG, PNG or WebP photo.'), { status: 400 });
  const filename = `${randomUUID()}${extension}`;

  const uploadUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${filename}`;
  const response = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      'apikey': SUPABASE_KEY,
      'Authorization': `Bearer ${SUPABASE_KEY}`,
      'Content-Type': file.type,
      'x-upsert': 'true',
    },
    body: file.data
  });

  if (!response.ok) {
    let msg = '';
    try {
      const errJson = await response.json();
      msg = errJson.message || errJson.error || JSON.stringify(errJson);
    } catch {
      msg = await response.text();
    }
    throw Object.assign(new Error(`Supabase Storage upload failed: ${msg || response.statusText}`), { status: 502 });
  }

  return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${filename}`;
}

async function createSupabaseUploadUrl(input) {
  const extensions = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'video/mp4': '.mp4',
    'video/webm': '.webm'
  };
  const type = String(input.contentType || '').toLowerCase();
  const extension = extensions[type];
  if (!extension) throw Object.assign(new Error('Use a JPG, PNG, WebP, MP4, or WebM file.'), { status: 415 });
  const maxBytes = type.startsWith('video/') ? 40 * 1024 * 1024 : MAX_IMAGE;
  const size = Number(input.size);
  if (!Number.isSafeInteger(size) || size < 1 || size > maxBytes) {
    throw Object.assign(new Error(`The selected file must be no larger than ${Math.floor(maxBytes / 1024 / 1024)} MB.`), { status: 413 });
  }

  const filename = `${randomUUID()}${extension}`;
  const signUrl = `${SUPABASE_URL}/storage/v1/object/upload/sign/${encodeURIComponent(SUPABASE_BUCKET)}/${filename}`;
  const response = await fetch(signUrl, {
    method: 'POST',
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${SUPABASE_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ upsert: true })
  });
  if (!response.ok) {
    const detail = await response.text();
    throw Object.assign(new Error(`Could not prepare the media upload: ${detail || response.statusText}`), { status: 502 });
  }

  const result = await response.json();
  let signedUrl = result.signedURL || result.signedUrl || result.url;
  if (typeof signedUrl !== 'string' || !signedUrl) {
    throw Object.assign(new Error('Storage did not return a signed upload URL.'), { status: 502 });
  }
  if (result.token && !/[?&]token=/.test(signedUrl)) {
    signedUrl += `${signedUrl.includes('?') ? '&' : '?'}token=${encodeURIComponent(result.token)}`;
  }
  const storageOrigin = new URL(SUPABASE_URL).origin;
  let uploadUrl;
  if (/^https?:\/\//i.test(signedUrl)) {
    uploadUrl = new URL(signedUrl);
  } else {
    const path = signedUrl.startsWith('/storage/v1/')
      ? signedUrl
      : `/storage/v1${signedUrl.startsWith('/') ? signedUrl : `/${signedUrl}`}`;
    uploadUrl = new URL(path, storageOrigin);
  }
  if (uploadUrl.origin !== storageOrigin) {
    throw Object.assign(new Error('Storage returned an invalid upload URL.'), { status: 502 });
  }

  return {
    uploadUrl: uploadUrl.href,
    publicUrl: `${SUPABASE_URL}/storage/v1/object/public/${encodeURIComponent(SUPABASE_BUCKET)}/${filename}`
  };
}

async function deleteSupabaseImage(url) {
  if (!url) return;
  const publicPrefix = `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/`;
  if (!url.startsWith(publicPrefix)) return;
  const filename = url.slice(publicPrefix.length);
  if (!filename) return;
  try {
    const deleteUrl = `${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}`;
    await fetch(deleteUrl, {
      method: 'DELETE',
      headers: {
        'apikey': SUPABASE_KEY,
        'Authorization': `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ prefixes: [filename] })
    });
  } catch (err) {
    console.warn('Could not delete image from Supabase storage:', err.message);
  }
}

async function saveMedia(file) {
  if (USE_SUPABASE) return await saveSupabaseImage(file);
  return saveLocalImage(file);
}

async function removeMedia(url) {
  if (USE_SUPABASE) return await deleteSupabaseImage(url);
  return deleteLocalImage(url);
}

// Database helper functions (unified Supabase + SQLite)
function localRows(sql) { return db.prepare(sql).all(); }
function localRow(sql, ...params) { return db.prepare(sql).get(...params); }

async function fetchAdverts(publishedOnly = false) {
  if (USE_SUPABASE) {
    const query = publishedOnly ? '?published=eq.1&order=created_at.desc' : '?order=created_at.desc';
    return await supabaseRest(`/rest/v1/adverts${query}`);
  }
  return localRows(publishedOnly ? 'SELECT * FROM adverts WHERE published=1 ORDER BY created_at DESC' : 'SELECT * FROM adverts ORDER BY created_at DESC');
}

async function fetchAccessories(activeOnly = false) {
  if (USE_SUPABASE) {
    const query = activeOnly ? '?is_active=eq.1&order=sort_order.asc,created_at.desc' : '?order=sort_order.asc,created_at.desc';
    return await supabaseRest(`/rest/v1/accessories${query}`);
  }
  return localRows(activeOnly ? 'SELECT * FROM accessories WHERE is_active=1 ORDER BY sort_order ASC, created_at DESC' : 'SELECT * FROM accessories ORDER BY sort_order ASC, created_at DESC');
}

async function fetchSingleItem(table, id) {
  if (USE_SUPABASE) {
    const list = await supabaseRest(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}&select=*`);
    return list && list.length ? list[0] : null;
  }
  return localRow(`SELECT * FROM ${table} WHERE id=?`, id);
}

function priceValue(value) {
  if (value == null || String(value).trim() === '') return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw Object.assign(new Error('Enter a valid non-negative price.'), { status: 400 });
  return parsed;
}
function parseForm(req, buffer) { return parseMultipart(buffer, req.headers['content-type'] || ''); }

async function handle(req, res) {
  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
  const pathname = decodeURIComponent(url.pathname);
  try {
    if (IS_VERCEL && VERCEL_CONFIG_MISSING.length) {
      return fail(res, 503, `Set these Vercel environment variables before using the API: ${VERCEL_CONFIG_MISSING.join(', ')}.`);
    }
    if (req.method === 'GET' && pathname === '/api/admin/session') {
      return json(res, 200, { authenticated: isAdmin(req) });
    }
    if (req.method === 'GET' && pathname === '/api/admin/system-status') {
      return json(res, 200, {
        database: USE_SUPABASE ? 'supabase' : 'sqlite',
        storage: USE_SUPABASE ? 'supabase' : 'local',
        supabaseConfigured: USE_SUPABASE,
        supabaseBucket: SUPABASE_BUCKET,
        supabaseUrl: SUPABASE_URL ? SUPABASE_URL.replace(/:\/\/.*@/, '://') : null
      });
    }
    if (pathname === '/api/admin/media/upload-url') {
      if (req.method !== 'POST') return fail(res, 405, 'Method not allowed.');
      if (!requireAdmin(req, res)) return;
      if (!USE_SUPABASE) return fail(res, 503, 'Direct uploads require Supabase Storage.');
      return json(res, 200, await createSupabaseUploadUrl(await readJson(req)));
    }
    if (req.method === 'POST' && pathname === '/api/admin/login') {
      const input = await readJson(req);
      const __who = await adminLogin(input); if (!__who) {
        return fail(res, 401, 'Admin username or password is incorrect.');
      }
      const expiry = String(Date.now() + 12 * 60 * 60 * 1000);
      const signature = createHmac('sha256', SESSION_SECRET).update(expiry).digest('hex');
      const secure = IS_VERCEL || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return json(res, 200, { authenticated: true }, { 'Set-Cookie': [`learnotech_session=${expiry}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure}`, whoCookie(__who, expiry, secure)] });
    }
    if (req.method === 'POST' && pathname === '/api/admin/change-password') {
      if (!requireAdmin(req, res)) return;
      const input = await readJson(req);
      const current = String(input.current ?? ''), next = String(input.next ?? '');
      if (!(await adminPasswordOk(current))) return fail(res, 400, 'Your current password is incorrect.');
      if (next.length < 10 || next.length > 200) return fail(res, 400, 'Use a new password of 10 to 200 characters.');
      if (next === current) return fail(res, 400, 'The new password must be different from the current one.');
      const value = hashAdminPassword(next), now = new Date().toISOString();
      try {
        if (USE_SUPABASE) {
          const ex = await supabaseRest('/rest/v1/admin_settings?key=eq.admin_password&select=key&limit=1');
          if (Array.isArray(ex) && ex.length) await supabaseRest('/rest/v1/admin_settings?key=eq.admin_password', { method: 'PATCH', body: JSON.stringify({ value, updated_at: now }) });
          else await supabaseRest('/rest/v1/admin_settings', { method: 'POST', body: JSON.stringify({ key: 'admin_password', value, updated_at: now }) });
        } else {
          db.exec('CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)');
          db.prepare('INSERT OR REPLACE INTO admin_settings (key, value, updated_at) VALUES (?, ?, ?)').run('admin_password', value, now);
        }
      } catch (error) {
        if (String(error && error.message || '').includes('admin_settings')) return fail(res, 503, 'Run the admin_settings SQL in Supabase first, then try again.');
        throw error;
      }
      return json(res, 200, { success: true });
    }
    if ((pathname === '/api/catalog' || pathname === '/api/admin/catalog') && await catalogRoutes(req, res, pathname)) return;
    if (pathname.startsWith('/api/admin/') && await adminUserRoutes(req, res, pathname)) return;
    if (req.method === 'POST' && pathname === '/api/admin/logout') {
      return json(res, 200, { authenticated: false }, { 'Set-Cookie': ['learnotech_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0', 'learnotech_who=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0'] });
    }
    if (pathname.startsWith('/api/repair-content') || pathname.startsWith('/api/admin/repair-content')) { const rcm = await import('./repair-content.mjs'); if (await rcm.handleRepairContent(req, res, pathname, { db, USE_SUPABASE, SUPABASE_URL, SUPABASE_KEY, SUPABASE_BUCKET, UPLOAD_DIR, json, requireAdmin })) return; }
  if (req.method === 'GET' && pathname === '/api/adverts') {
      return json(res, 200, await fetchAdverts(true));
    }
    if (req.method === 'GET' && pathname === '/api/accessories') {
      return json(res, 200, await fetchAccessories(true));
    }
      if (req.method === 'POST' && pathname === '/api/newsletter') {
        const input = await readJson(req);
        const email = cleanText(input.email, 254).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail(res, 400, 'Enter a valid email address.');
        const source = cleanText(input.source || 'website', 100) || 'website';
        if (USE_SUPABASE) {
          try {
            const existing = await supabaseRest(`/rest/v1/newsletter_subscribers?email=eq.${encodeURIComponent(email)}&select=id&limit=1`);
            if (Array.isArray(existing) && existing.length) return json(res, 200, { success: true, alreadySubscribed: true, message: 'This email is already subscribed.' });
            await supabaseRest('/rest/v1/newsletter_subscribers', {
              method: 'POST',
              prefer: 'return=minimal',
              body: JSON.stringify({ id: randomUUID(), email, source })
            });
            return json(res, 201, { success: true, alreadySubscribed: false, message: 'You are subscribed.' });
          } catch (error) {
            if (!String(error.message || '').includes('newsletter_subscribers')) throw error;
          }
        }
        const existing = db.prepare('SELECT id FROM newsletter_subscribers WHERE email=?').get(email);
        if (existing) return json(res, 200, { success: true, alreadySubscribed: true, message: 'This email is already subscribed.' });
        db.prepare('INSERT INTO newsletter_subscribers (id, email, source) VALUES (?, ?, ?)').run(randomUUID(), email, source);
        return json(res, 201, { success: true, alreadySubscribed: false, message: 'You are subscribed.' });
      }
    /* ARTICLES-FEATURE: public routes */
    if (req.method === 'GET' && pathname === '/api/articles') return json(res, 200, await aeList(true));
    {
      const am = /^\/api\/articles\/([A-Za-z0-9-]+)$/.exec(pathname);
      if (req.method === 'GET' && am) {
        const row = await fetchSingleItem('articles', am[1]);
        return row && Number(row.published) === 1 ? json(res, 200, row) : fail(res, 404, 'Article not found.');
      }
    }
if (req.method === 'GET' && pathname === '/api/track') return anTrack(req, res, url);
    if (req.method === 'GET' && pathname === '/api/admin/analytics') { if (!requireAdmin(req, res)) return; try { return json(res, 200, await anBuild(url)); } catch (e) { return json(res, 500, { error: String(e.message || e) }); } }
    if (pathname.startsWith('/api/admin/')) {
      if (!requireAdmin(req, res)) return;
      if (req.method === 'GET' && pathname === '/api/admin/adverts') {
        return json(res, 200, await fetchAdverts(false));
      }
      if (req.method === 'GET' && pathname === '/api/admin/accessories') {
        return json(res, 200, await fetchAccessories(false));
      }
      if (req.method === 'GET' && pathname === '/api/admin/newsletter') {
        if (USE_SUPABASE) {
          try {
            return json(res, 200, await supabaseRest('/rest/v1/newsletter_subscribers?select=id,email,source,created_at&order=created_at.desc'));
          } catch (error) {
            if (!String(error.message || '').includes('newsletter_subscribers')) throw error;
          }
        }
        return json(res, 200, db.prepare('SELECT id, email, source, created_at FROM newsletter_subscribers ORDER BY created_at DESC').all());
      }
      const newsletterMatch = /^\/api\/admin\/newsletter\/([A-Za-z0-9-]+)$/.exec(pathname);
      if (req.method === 'DELETE' && newsletterMatch) {
        if (USE_SUPABASE) {
          try {
            await supabaseRest(`/rest/v1/newsletter_subscribers?id=eq.${encodeURIComponent(newsletterMatch[1])}`, { method: 'DELETE', prefer: 'return=minimal' });
            return json(res, 200, { success: true });
          } catch (error) {
            if (!String(error.message || '').includes('newsletter_subscribers')) throw error;
          }
        }
        db.prepare('DELETE FROM newsletter_subscribers WHERE id=?').run(newsletterMatch[1]);
        return json(res, 200, { success: true });
      }
      if (/^\/api\/admin\/(articles|article-media)(\/|$)/.test(pathname)) return await handleArticlesAdmin(req, res, pathname);
const match = /^\/api\/admin\/(adverts|accessories)(?:\/([^/]+))?$/.exec(pathname);
      if (match) return await handleAdminItems(req, res, match[1], match[2]);
      return fail(res, 404, 'Admin API route was not found.');
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return fail(res, 404, 'Page not found.');
    if (pathname.startsWith('/uploads/') && /\.(mp4|webm)$/i.test(pathname) && aeServeVideo(pathname, req, res)) return;
    if (pathname.startsWith('/uploads/')) return serveUpload(pathname, req, res);
    const routePages = { '/': 'index.html', '/home': 'index.html', '/about': 'about.html', '/about/': 'about.html', '/accessories': 'accessories.html', '/accessories/': 'accessories.html', '/repairs': 'repairs.html', '/repairs/': 'repairs.html', '/admin': 'admin.html', '/admin/': 'admin.html' };
    const relative = routePages[pathname] || pathname.replace(/^\/+/, '');
    const file = resolve(STATIC_DIR, normalize(relative));
    if (file !== STATIC_DIR && !file.startsWith(STATIC_DIR + sep)) return fail(res, 403, 'Forbidden.');
    return serveFile(file, req, res);
  } catch (error) {
    console.error(error);
    return fail(res, error.status || 500, error.status ? error.message : 'The server could not complete the request.');
  }
}

/* ARTICLES-FEATURE: sanitiser, media upload, video streaming and admin API */
const _afs = process.getBuiltinModule('node:fs');
const AE_MAX_VIDEO = 40 * 1024 * 1024;
const AE_TAGS = new Set(['p','br','h1','h2','h3','h4','strong','b','em','i','u','s','strike','span','div','ul','ol','li','blockquote','hr','a','img','figure','figcaption','video','iframe']);
const AE_VOID = new Set(['br','hr','img']);
const AE_EMBED = new Set(['iframe','video']);
const AE_STYLE_PROPS = new Set(['color','background-color','font-size','font-family','font-weight','font-style','text-decoration','text-decoration-line','text-align','width','max-width','float','margin-left','margin-right','margin-top','margin-bottom','line-height','letter-spacing']);
const AE_URL_LINK = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i;
const AE_URL_MEDIA = /^(https?:\/\/|\/uploads\/)/i;
const AE_URL_EMBED = /^https:\/\/(www\.youtube(-nocookie)?\.com\/embed\/[A-Za-z0-9_-]{6,15}|player\.vimeo\.com\/video\/\d+)(\?[A-Za-z0-9=&_%.-]*)?$/;
function aeDecode(v) { return String(v).replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); }
function aeQuote(v) { return '"' + String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '"'; }
function aeStyle(raw) {
  const out = [];
  for (const part of String(raw).split(';')) {
    const i = part.indexOf(':');
    if (i < 1) continue;
    const prop = part.slice(0, i).trim().toLowerCase();
    const val = part.slice(i + 1).trim();
    if (!AE_STYLE_PROPS.has(prop) || !val || val.length > 160) continue;
    if (!/^[#a-zA-Z0-9 .,%()'"+-]+$/.test(val)) continue;
    if (/url\s*\(|expression|javascript|import|behavior/i.test(val)) continue;
    out.push(prop + ':' + val);
  }
  return out.join(';');
}
function aeAttrs(name, raw) {
  const a = Object.create(null);
  const re = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = re.exec(raw))) {
    const k = m[1].toLowerCase();
    const v = aeDecode(m[2] !== undefined ? m[2] : m[3] !== undefined ? m[3] : m[4] !== undefined ? m[4] : '');
    if (!(k in a)) a[k] = v;
  }
  let o = '';
  if (a.class) { const c = a.class.split(/\s+/).filter((x) => /^ae-[a-z0-9-]+$/.test(x)).join(' '); if (c) o += ' class=' + aeQuote(c); }
  if (a.style) { const s = aeStyle(a.style); if (s) o += ' style=' + aeQuote(s); }
  if (name === 'a') {
    const href = (a.href || '').trim();
    if (AE_URL_LINK.test(href)) { o += ' href=' + aeQuote(href); if (a.target === '_blank') o += ' target="_blank" rel="noopener noreferrer"'; }
  } else if (name === 'img') {
    const src = (a.src || '').trim();
    if (!AE_URL_MEDIA.test(src)) return null;
    o += ' src=' + aeQuote(src) + ' alt=' + aeQuote(a.alt || '') + ' loading="lazy"';
  } else if (name === 'video') {
    const src = (a.src || '').trim();
    if (!AE_URL_MEDIA.test(src)) return null;
    o += ' src=' + aeQuote(src) + ' controls playsinline preload="metadata"';
  } else if (name === 'iframe') {
    const src = (a.src || '').trim();
    if (!AE_URL_EMBED.test(src)) return null;
    o += ' src=' + aeQuote(src) + ' title=' + aeQuote(a.title || 'Video') + ' allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"';
  }
  return o;
}
function sanitizeArticleHtml(input) {
  let html = String(input || '').slice(0, 1500000);
  html = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '');
  const tagRe = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>/g;
  const esc = (s) => s.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const stack = [];
  let out = '', last = 0, m;
  while ((m = tagRe.exec(html))) {
    out += esc(html.slice(last, m.index));
    last = tagRe.lastIndex;
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    if (!AE_TAGS.has(name)) continue;
    if (closing) {
      if (AE_VOID.has(name) || AE_EMBED.has(name)) continue;
      const idx = stack.lastIndexOf(name);
      if (idx < 0) continue;
      while (stack.length > idx) out += '</' + stack.pop() + '>';
      continue;
    }
    const attrs = aeAttrs(name, m[3]);
    if (attrs === null) continue;
    if (AE_EMBED.has(name)) { out += '<' + name + attrs + '></' + name + '>'; continue; }
    out += '<' + name + attrs + '>';
    if (!AE_VOID.has(name)) stack.push(name);
  }
  out += esc(html.slice(last));
  while (stack.length) out += '</' + stack.pop() + '>';
  return out;
}
async function saveArticleMedia(file) {
  const vids = { 'video/mp4': '.mp4', 'video/webm': '.webm' };
  const ext = vids[file.type];
  if (!ext) return await saveMedia(file);
  if (!file.data.length) throw Object.assign(new Error('Choose a video first.'), { status: 400 });
  if (file.data.length > AE_MAX_VIDEO) throw Object.assign(new Error('Videos must be 40 MB or smaller.'), { status: 413 });
  const filename = `${randomUUID()}${ext}`;
  if (USE_SUPABASE) {
    const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${SUPABASE_BUCKET}/${filename}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}`, 'Content-Type': file.type, 'x-upsert': 'true' },
      body: file.data
    });
    if (!response.ok) {
      let msg = '';
      try { const j = await response.json(); msg = j.message || j.error || JSON.stringify(j); } catch { msg = response.statusText; }
      throw Object.assign(new Error(`Supabase Storage upload failed: ${msg}`), { status: 502 });
    }
    return `${SUPABASE_URL}/storage/v1/object/public/${SUPABASE_BUCKET}/${filename}`;
  }
  writeFileSync(join(UPLOAD_DIR, filename), file.data, { flag: 'wx' });
  return `/uploads/${filename}`;
}
function aeServeVideo(pathname, req, res) {
  const name = pathname.slice('/uploads/'.length);
  if (!/^[a-f0-9-]+\.(mp4|webm)$/i.test(name)) return false;
  const file = join(UPLOAD_DIR, name);
  if (!existsSync(file)) return false;
  const size = _afs.statSync(file).size;
  const base = { 'Content-Type': /\.webm$/i.test(name) ? 'video/webm' : 'video/mp4', 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || '');
  if (m && (m[1] || m[2])) {
    let start, end;
    if (m[1]) { start = parseInt(m[1], 10); end = m[2] ? parseInt(m[2], 10) : size - 1; }
    else { start = Math.max(0, size - parseInt(m[2], 10)); end = size - 1; }
    end = Math.min(end, size - 1);
    if (start >= size || start > end) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return true; }
    res.writeHead(206, { ...base, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': end - start + 1 });
    if (req.method === 'HEAD') { res.end(); return true; }
    _afs.createReadStream(file, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { ...base, 'Content-Length': size });
  if (req.method === 'HEAD') { res.end(); return true; }
  _afs.createReadStream(file).pipe(res);
  return true;
}
async function aeList(publishedOnly) {
  const cols = 'id,tag,title,excerpt,cover_url,published,created_at,updated_at';
  if (USE_SUPABASE) {
    const filter = publishedOnly ? '&published=eq.1' : '';
    return await supabaseRest(`/rest/v1/articles?select=${cols}${filter}&order=created_at.desc`);
  }
  return db.prepare(`SELECT ${cols} FROM articles ${publishedOnly ? 'WHERE published=1 ' : ''}ORDER BY created_at DESC`).all();
}
async function aeReadJson(req) {
  try { return JSON.parse((await readBody(req, 3 * 1024 * 1024)).toString('utf8') || '{}'); }
  catch (error) { if (error.status) throw error; throw Object.assign(new Error('Invalid request data.'), { status: 400 }); }
}
async function handleArticlesAdmin(req, res, pathname) {
  if (pathname === '/api/admin/article-media') {
    if (req.method !== 'POST') return fail(res, 404, 'Admin API route was not found.');
    if (!(req.headers['content-type'] || '').toLowerCase().startsWith('multipart/form-data')) return fail(res, 415, 'Upload the file using the editor.');
    const parsed = parseForm(req, await readBody(req, AE_MAX_VIDEO + 1024 * 1024));
    if (!parsed.file) return fail(res, 400, 'Choose a file first.');
    const url = await saveArticleMedia(parsed.file);
    return json(res, 200, { url, kind: /^video\//.test(parsed.file.type) ? 'video' : 'image' });
  }
  const m = /^\/api\/admin\/articles(?:\/([A-Za-z0-9-]+))?$/.exec(pathname);
  if (!m) return fail(res, 404, 'Admin API route was not found.');
  let articleId = m[1];
  if (req.method === 'GET' && !articleId) return json(res, 200, await aeList(false));
  if (req.method === 'GET') {
    const row = await fetchSingleItem('articles', articleId);
    return row ? json(res, 200, row) : fail(res, 404, 'Article not found.');
  }
  if (req.method === 'DELETE' && articleId) {
    if (USE_SUPABASE) {
      await supabaseRest(`/rest/v1/articles?id=eq.${encodeURIComponent(articleId)}`, { method: 'DELETE' });
    } else {
      db.prepare('DELETE FROM articles WHERE id=?').run(articleId);
    }
    return json(res, 200, { ok: true });
  }
  if ((req.method === 'POST' && !articleId) || (req.method === 'PUT' && articleId)) {
    const body = await aeReadJson(req);
    const title = cleanText(body.title, 160);
    if (!title) return fail(res, 400, 'Enter an article title.');
    const tag = cleanText(body.tag || 'Article', 40) || 'Article';
    let cover = cleanText(body.coverUrl, 1000) || null;
    if (cover && !/^(\/uploads\/|https?:\/\/)/i.test(cover)) cover = null;
    const content = sanitizeArticleHtml(body.content);
    const plain = content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    if (!plain && !/<(img|video|iframe)\b/i.test(content)) return fail(res, 400, 'Write some content first.');
    const excerpt = cleanText(body.excerpt, 300) || plain.slice(0, 200);
    const published = (body.published === false || body.published === 'false' || body.published === 0) ? 0 : 1;
    const now = new Date().toISOString();
    if (articleId) {
      if (!await fetchSingleItem('articles', articleId)) return fail(res, 404, 'Article not found.');
      const values = { tag, title, excerpt, cover_url: cover, content_html: content, published, updated_at: now };
      if (USE_SUPABASE) {
        await supabaseRest(`/rest/v1/articles?id=eq.${encodeURIComponent(articleId)}`, { method: 'PATCH', body: JSON.stringify(values) });
      } else {
        db.prepare('UPDATE articles SET tag=?,title=?,excerpt=?,cover_url=?,content_html=?,published=?,updated_at=? WHERE id=?').run(tag, title, excerpt, cover, content, published, now, articleId);
      }
    } else {
      articleId = randomUUID();
      const values = { id: articleId, tag, title, excerpt, cover_url: cover, content_html: content, published, created_at: now, updated_at: now };
      if (USE_SUPABASE) {
        await supabaseRest('/rest/v1/articles', { method: 'POST', body: JSON.stringify(values) });
      } else {
        db.prepare('INSERT INTO articles(id,tag,title,excerpt,cover_url,content_html,published,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?)').run(articleId, tag, title, excerpt, cover, content, published, now, now);
      }
    }
    return json(res, 200, await fetchSingleItem('articles', articleId));
  }
  return fail(res, 404, 'Admin API route was not found.');
}
async function handleAdminItems(req, res, kind, id) {
  const adverts = kind === 'adverts';
  const table = kind;
  const route = adverts ? 'advert' : 'accessory';
  if ((!id && req.method === 'POST') || (id && req.method === 'PUT')) {
    const contentType = req.headers['content-type'] || '';
    let parsed;
    if (contentType.toLowerCase().startsWith('multipart/form-data')) {
      parsed = parseForm(req, await readBody(req));
    } else if (contentType.toLowerCase().startsWith('application/json')) {
      parsed = { fields: await readJson(req), file: null };
    } else {
      return fail(res, 415, 'Submit item data as JSON or use the upload form.');
    }
    const f = parsed.fields;
    const old = id ? await fetchSingleItem(table, id) : null;
    if (id && !old) return fail(res, 404, `${route === 'advert' ? 'Advert' : 'Item'} was not found.`);

    let imageUrl = cleanText(f.imageUrl || f.image_url, 2048) || null;
    if (parsed.file) {
      imageUrl = await saveMedia(parsed.file);
    } else if (!imageUrl) {
      imageUrl = old?.image_url || null;
    }

    const now = new Date().toISOString();
    let savedItem = null;

    if (adverts) {
      const title = cleanText(f.title, 120);
      const body = cleanText(f.body, 600);
      if (!title || !body) {
        if (parsed.file) await removeMedia(imageUrl);
        return fail(res, 400, 'Enter an advert title and description.');
      }
      const tag = cleanText(f.tag || "What's new", 40);
      const btnLabel = cleanText(f.buttonLabel, 40) || null;
      const btnUrl = cleanText(f.buttonUrl, 1000) || null;
      const published = asBool(f.published, true) ? 1 : 0;

      if (USE_SUPABASE) {
        if (id) {
          const result = await supabaseRest(`/rest/v1/adverts?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ tag, title, body, image_url: imageUrl, button_label: btnLabel, button_url: btnUrl, published, updated_at: now })
          });
          savedItem = Array.isArray(result) ? result[0] : result;
        } else {
          id = randomUUID();
          const result = await supabaseRest('/rest/v1/adverts', {
            method: 'POST',
            body: JSON.stringify({ id, tag, title, body, image_url: imageUrl, button_label: btnLabel, button_url: btnUrl, published, created_at: now, updated_at: now })
          });
          savedItem = Array.isArray(result) ? result[0] : result;
        }
      } else {
        const values = [tag, title, body, imageUrl, btnLabel, btnUrl, published, now];
        if (id) {
          db.prepare('UPDATE adverts SET tag=?,title=?,body=?,image_url=?,button_label=?,button_url=?,published=?,updated_at=? WHERE id=?').run(...values, id);
        } else {
          id = randomUUID();
          db.prepare('INSERT INTO adverts(id,tag,title,body,image_url,button_label,button_url,published,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?)').run(id, ...values.slice(0, 7), now, now);
        }
        savedItem = localRow('SELECT * FROM adverts WHERE id=?', id);
      }
    } else {
      const name = cleanText(f.name, 120);
      const category = cleanText(f.category, 120);
      if (!name || !category) {
        if (parsed.file) await removeMedia(imageUrl);
        return fail(res, 400, 'Enter the item name and choose a category.');
      }
      if (!imageUrl) return fail(res, 400, 'Choose a photo for this item.');
      let price;
      try {
        price = priceValue(f.price);
      } catch (error) {
        if (parsed.file) await removeMedia(imageUrl);
        throw error;
      }
      const sort = Math.max(0, Number.parseInt(f.sortOrder || '0', 10) || 0);
      const desc = cleanText(f.description, 600);
      const currency = cleanText(f.currency || 'USD', 8);
      const numOrNull = (v) => { const s = String(v ?? '').trim(); const n = Number(s); return s !== '' && Number.isFinite(n) && n >= 0 ? n : null; };
      const oldPrice = numOrNull(f.oldPrice);
      let rating = numOrNull(f.rating); if (rating !== null) rating = Math.min(5, rating);
      let reviews = numOrNull(f.reviews); if (reviews !== null) reviews = Math.round(reviews);
      const isActive = asBool(f.isActive, true) ? 1 : 0;

      if (USE_SUPABASE) {
        if (id) {
          const result = await supabaseRest(`/rest/v1/accessories?id=eq.${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify({ name, category, description: desc, image_url: imageUrl, price, currency, old_price: oldPrice, rating, reviews, is_active: isActive, sort_order: sort, updated_at: now })
          });
          savedItem = Array.isArray(result) ? result[0] : result;
        } else {
          id = randomUUID();
          const result = await supabaseRest('/rest/v1/accessories', {
            method: 'POST',
            body: JSON.stringify({ id, name, category, description: desc, image_url: imageUrl, price, currency, old_price: oldPrice, rating, reviews, is_active: isActive, sort_order: sort, created_at: now, updated_at: now })
          });
          savedItem = Array.isArray(result) ? result[0] : result;
        }
      } else {
        const values = [name, category, desc, imageUrl, price, currency, isActive, sort, now];
        if (id) {
          db.prepare('UPDATE accessories SET name=?,category=?,description=?,image_url=?,price=?,currency=?,is_active=?,sort_order=?,updated_at=? WHERE id=?').run(...values, id);
        } else {
          id = randomUUID();
          db.prepare('INSERT INTO accessories(id,name,category,description,image_url,price,currency,is_active,sort_order,created_at,updated_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)').run(id, ...values.slice(0, 8), now, now);
        }
        db.prepare('UPDATE accessories SET old_price=?,rating=?,reviews=? WHERE id=?').run(oldPrice, rating, reviews, id);
        savedItem = localRow('SELECT * FROM accessories WHERE id=?', id);
      }
    }

    if (old?.image_url && old.image_url !== imageUrl) {
      await removeMedia(old.image_url);
    }
    return json(res, 200, savedItem);
  }

  if (id && req.method === 'DELETE') {
    const old = await fetchSingleItem(table, id);
    if (!old) return fail(res, 404, `${route === 'advert' ? 'Advert' : 'Item'} was not found.`);
    if (USE_SUPABASE) {
      await supabaseRest(`/rest/v1/${table}?id=eq.${encodeURIComponent(id)}`, { method: 'DELETE' });
    } else {
      db.prepare(`DELETE FROM ${table} WHERE id=?`).run(id);
    }
    await removeMedia(old.image_url);
    return json(res, 200, { deleted: true });
  }

  return fail(res, 405, 'Method not allowed.');
}

function serveUpload(pathname, req, res) {
  const filename = pathname.slice('/uploads/'.length);
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(filename)) return fail(res, 404, 'Photo not found.');
  return serveFile(join(UPLOAD_DIR, filename), req, res);
}
function serveFile(file, req, res) {
  if (!existsSync(file)) return fail(res, 404, 'Page or file not found.');
  const type = mimeTypes[extname(file).toLowerCase()] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': /\.(html|js|css)$/.test(file) ? 'no-cache' : 'public, max-age=3600' });
  if (req.method === 'HEAD') return res.end();
  createReadStream(file).pipe(res);
}

db.exec('CREATE TABLE IF NOT EXISTS page_views (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER, day TEXT, path TEXT, ref TEXT, device TEXT, vid TEXT)');
db.exec('CREATE INDEX IF NOT EXISTS idx_pv_day ON page_views(day)');
function anDay(ms) { return new Date(ms + 7200000).toISOString().slice(0, 10); }
function anHash(str) { let h = 5381; for (let i = 0; i < str.length; i++) { h = ((h << 5) + h + str.charCodeAt(i)) | 0; } return (h >>> 0).toString(36); }
function anTrackLocal(req, res, url) {
  try {
    const ua = String(req.headers['user-agent'] || '');
    let p = String(url.searchParams.get('p') || '/').split('?')[0].split('#')[0].slice(0, 120);
    if (!p.startsWith('/')) p = '/' + p;
    if (!/bot|spider|crawl|slurp|preview|headless|lighthouse/i.test(ua) && !p.startsWith('/admin') && !p.startsWith('/api')) {
      let ref = ''; try { ref = new URL(String(url.searchParams.get('r') || '')).hostname.replace(/^www\./, ''); } catch {}
      const host = String(req.headers.host || '').split(':')[0].replace(/^www\./, ''); if (ref === host) ref = '';
      const device = /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Mobile' : 'Desktop';
      const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      const now = Date.now(), day = anDay(now);
      db.prepare('INSERT INTO page_views (ts,day,path,ref,device,vid) VALUES (?,?,?,?,?,?)').run(now, day, p, ref, device, (/^[a-z0-9]{12,32}$/.test(String(url.searchParams.get('vid') || '')) ? String(url.searchParams.get('vid')) : anHash(ip + '|' + ua)));
    }
  } catch {}
  res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end();
}
function anBuildLocal(url) {
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days'), 10) || 30));
  const since = anDay(Date.now() - (days - 1) * 86400000);
  const all = (sql, ...a) => db.prepare(sql).all(...a).map(r => ({ name: r.name, n: Number(r.n) }));
  const tot = db.prepare('SELECT COUNT(DISTINCT vid || '|' || day) v, COUNT(DISTINCT vid) u FROM page_views WHERE day>=?').get(since);
  const tod = db.prepare('SELECT COUNT(DISTINCT vid || '|' || day) v, COUNT(DISTINCT vid) u FROM page_views WHERE day=?').get(anDay(Date.now()));
  const map = {}; db.prepare('SELECT day, COUNT(DISTINCT vid || '|' || day) v, COUNT(DISTINCT vid) u FROM page_views WHERE day>=? GROUP BY day').all(since).forEach(r => { map[r.day] = r; });
  const series = []; for (let i = days - 1; i >= 0; i--) { const d = anDay(Date.now() - i * 86400000); series.push({ day: d, views: map[d] ? Number(map[d].v) : 0, visitors: map[d] ? Number(map[d].u) : 0 }); }
  return { days, totals: { views: Number(tot.v), visitors: Number(tot.u), todayViews: Number(tod.v), todayVisitors: Number(tod.u) }, series,
    pages: all('SELECT path name, COUNT(*) n FROM page_views WHERE day>=? GROUP BY path ORDER BY n DESC LIMIT 10', since),
    referrers: all("SELECT ref name, COUNT(*) n FROM page_views WHERE day>=? AND ref<>'' GROUP BY ref ORDER BY n DESC LIMIT 8", since),
    devices: all('SELECT device name, COUNT(*) n FROM page_views WHERE day>=? GROUP BY device ORDER BY n DESC', since) };
}
function anUA(ua) {
  const b = /edg\//i.test(ua) ? 'Edge' : /opr\/|opera/i.test(ua) ? 'Opera' : /samsungbrowser/i.test(ua) ? 'Samsung Internet' : /firefox|fxios/i.test(ua) ? 'Firefox' : /chrome|crios/i.test(ua) ? 'Chrome' : /safari/i.test(ua) ? 'Safari' : 'Other';
  const o = /windows/i.test(ua) ? 'Windows' : /android/i.test(ua) ? 'Android' : /iphone|ipad|ipod/i.test(ua) ? 'iOS' : /mac os/i.test(ua) ? 'macOS' : /linux|cros/i.test(ua) ? 'Linux' : 'Other';
  return { b, o };
}
async function anTrack(req, res, url) {
  if (!USE_SUPABASE) return anTrackLocal(req, res, url);
  try {
    const ua = String(req.headers['user-agent'] || '');
    const g = (k, n) => String(url.searchParams.get(k) || '').slice(0, n);
    const pv = g('pv', 32);
    if (/^[a-z0-9]{8,32}$/.test(pv) && !/bot|spider|crawl|slurp|preview|headless|lighthouse/i.test(ua)) {
      if (g('e', 3) === 'dur') {
        const sec = Math.min(3600, Math.max(0, parseInt(g('s', 5), 10) || 0));
        if (sec) await supabaseRest('/rest/v1/page_views?pv_id=eq.' + pv, { method: 'PATCH', body: JSON.stringify({ duration_s: sec }) });
      } else {
        let p = g('p', 120).split('?')[0].split('#')[0]; if (!p.startsWith('/')) p = '/' + p;
        if (!p.startsWith('/admin') && !p.startsWith('/api')) {
          let ref = ''; try { ref = new URL(g('r', 300)).hostname.replace(/^www\./, ''); } catch {}
          const host = String(req.headers.host || '').split(':')[0].replace(/^www\./, ''); if (ref === host) ref = '';
          let qs; try { qs = new URLSearchParams(g('q', 300)); } catch { qs = new URLSearchParams(''); }
          const w = parseInt(g('w', 5), 10) || 0, hh = parseInt(g('h', 5), 10) || 0;
          const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
          const now = Date.now(), day = anDay(now), x = anUA(ua);
          const country = String(req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country-code'] || '').toUpperCase().slice(0, 2);
          const row = { pv_id: pv, day, path: p, referrer: ref, utm_source: (qs.get('utm_source') || '').slice(0, 60), utm_medium: (qs.get('utm_medium') || '').slice(0, 60), utm_campaign: (qs.get('utm_campaign') || '').slice(0, 80), device: /ipad|tablet/i.test(ua) ? 'Tablet' : /mobi|android|iphone/i.test(ua) ? 'Mobile' : 'Desktop', browser: x.b, os: x.o, screen: (w && hh) ? (w + 'x' + hh) : '', language: g('l', 15), country, tz: g('tz', 40), visitor_id: (/^[a-z0-9]{12,32}$/.test(g('vid', 32)) ? g('vid', 32) : anHash(ip + '|' + ua)) };
          await supabaseRest('/rest/v1/page_views', { method: 'POST', body: JSON.stringify(row) });
        }
      }
    }
  } catch (error) {
    console.warn('Could not save an analytics event:', error.message);
  }
  res.writeHead(204, { 'Cache-Control': 'no-store' }); res.end();
}
async function anFromRows(days) {
  const start = anDay(Date.now() - (days - 1) * 86400000), today = anDay(Date.now());
  const cols = 'day,path,referrer,utm_source,utm_campaign,device,browser,os,country,tz,visitor_id,duration_s,created_at';
  let rows = [];
  for (let off = 0; off < 100000; off += 1000) {
    const page = await supabaseRest(`/rest/v1/page_views?select=${cols}&day=gte.${start}&order=created_at.desc&limit=1000&offset=${off}`);
    if (!Array.isArray(page)) break;
    rows = rows.concat(page);
    if (page.length < 1000) break;
  }
  const visits = new Set(), visitors = new Set(), todayV = new Set(), todayU = new Set(), perDay = {};
  const G = { pages: new Map(), referrers: new Map(), campaigns: new Map(), devices: new Map(), browsers: new Map(), os: new Map(), countries: new Map(), timezones: new Map() };
  const add = (g, name, key) => { if (!name) return; let s = g.get(name); if (!s) g.set(name, s = new Set()); s.add(key); };
  const recent = [], seen = new Set();
  let durSum = 0, durN = 0;
  for (const r of rows) {
    const day = String(r.day).slice(0, 10), k = r.visitor_id + '|' + day;
    visits.add(k); visitors.add(r.visitor_id);
    (perDay[day] = perDay[day] || { v: new Set(), u: new Set() }).v.add(k); perDay[day].u.add(r.visitor_id);
    if (day === today) { todayV.add(k); todayU.add(r.visitor_id); }
    add(G.pages, r.path, k); add(G.referrers, r.referrer, k);
    add(G.campaigns, (r.utm_campaign || r.utm_source) ? (r.utm_campaign || r.utm_source) : '', k);
    add(G.devices, r.device, k); add(G.browsers, r.browser, k); add(G.os, r.os, k);
    add(G.countries, r.country, k); add(G.timezones, r.tz, k);
    const d = Number(r.duration_s) || 0; if (d > 0) { durSum += d; durN++; }
    if (!seen.has(k) && recent.length < 30) { seen.add(k); recent.push({ t: r.created_at, path: r.path, device: r.device, browser: r.browser, country: r.country, s: d }); }
  }
  const top = (g) => [...g.entries()].map(([name, s]) => ({ name, n: s.size })).sort((a, b) => b.n - a.n).slice(0, 10);
  const series = [];
  for (let i = days - 1; i >= 0; i--) { const d = anDay(Date.now() - i * 86400000), x = perDay[d]; series.push({ day: d, views: x ? x.v.size : 0, visitors: x ? x.u.size : 0 }); }
  return { totals: { views: visits.size, visitors: visitors.size, todayViews: todayV.size, todayVisitors: todayU.size, avgDuration: durN ? Math.round(durSum / durN) : 0 }, series, pages: top(G.pages), referrers: top(G.referrers), campaigns: top(G.campaigns), devices: top(G.devices), browsers: top(G.browsers), os: top(G.os), countries: top(G.countries), timezones: top(G.timezones), recent };
}
const __anCache = new Map();
async function anBuild(url) {
  const key = String(url.searchParams.get('days') || '30');
  const hit = __anCache.get(key);
  if (hit && Date.now() - hit.t < 60000) return hit.v;
  const v = await anBuildRaw(url);
  __anCache.set(key, { t: Date.now(), v });
  return v;
}
async function anBuildRaw(url) {
  if (!USE_SUPABASE) return anBuildLocal(url);
  const days = Math.min(365, Math.max(1, parseInt(url.searchParams.get('days'), 10) || 30));
  let d; try { d = await anFromRows(days); } catch (e) { console.warn('Unique stats failed, using fallback:', e.message); d = await supabaseRest('/rest/v1/rpc/analytics_summary', { method: 'POST', body: JSON.stringify({ p_days: days }) }); }
  return Object.assign({ days }, Array.isArray(d) ? d[0] : d);
}
// ---- multi-admin support (stored in admin_settings) ----
async function setGet(key) {
  try {
    if (USE_SUPABASE) {
      const r = await supabaseRest('/rest/v1/admin_settings?key=eq.' + encodeURIComponent(key) + '&select=value&limit=1');
      return Array.isArray(r) && r[0] ? String(r[0].value) : null;
    }
    db.exec('CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)');
    const row = db.prepare('SELECT value FROM admin_settings WHERE key=?').get(key);
    return row ? String(row.value) : null;
  } catch (error) {
    if (String(error && error.message || '').includes('admin_settings')) return null;
    throw error;
  }
}
async function setPut(key, value) {
  const now = new Date().toISOString();
  if (USE_SUPABASE) {
    const ex = await supabaseRest('/rest/v1/admin_settings?key=eq.' + encodeURIComponent(key) + '&select=key&limit=1');
    if (Array.isArray(ex) && ex.length) await supabaseRest('/rest/v1/admin_settings?key=eq.' + encodeURIComponent(key), { method: 'PATCH', body: JSON.stringify({ value, updated_at: now }) });
    else await supabaseRest('/rest/v1/admin_settings', { method: 'POST', body: JSON.stringify({ key, value, updated_at: now }) });
  } else {
    db.exec('CREATE TABLE IF NOT EXISTS admin_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT)');
    db.prepare('INSERT OR REPLACE INTO admin_settings (key, value, updated_at) VALUES (?, ?, ?)').run(key, value, now);
  }
}
async function adminUsers() { try { const v = JSON.parse((await setGet('admin_users')) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } }
async function superName() { return (await setGet('admin_username')) || ADMIN_USER; }
async function adminMax() { const n = parseInt(await setGet('admin_max'), 10); return Number.isFinite(n) ? Math.min(20, Math.max(0, n)) : 3; }
function whoSig(name, role, expiry) { return createHmac('sha256', SESSION_SECRET).update('who|' + name + '|' + role + '|' + expiry).digest('hex'); }
function whoCookie(w, expiry, secure) {
  const v = [Buffer.from(w.name, 'utf8').toString('base64url'), w.role, expiry, whoSig(w.name, w.role, expiry)].join('.');
  return `learnotech_who=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=43200${secure}`;
}
function adminWho(req) {
  const p = cookieValue(req, 'learnotech_who').split('.');
  if (p.length !== 4) return null;
  let name; try { name = Buffer.from(p[0], 'base64url').toString('utf8'); } catch { return null; }
  const role = p[1], expiry = p[2], sig = p[3];
  if (!/^\d+$/.test(expiry) || Number(expiry) < Date.now() || !['super', 'admin'].includes(role) || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const exp = Buffer.from(whoSig(name, role, expiry), 'hex'), got = Buffer.from(sig, 'hex');
  return got.length === exp.length && timingSafeEqual(got, exp) ? { name, role } : null;
}
async function adminCtx(req) {
  if (!isAdmin(req)) return null;
  return adminWho(req) || { name: await superName(), role: 'super' };
}
async function adminLogin(input) {
  const un = String(input.username ?? '').trim().toLowerCase(), pw = input.password;
  const sname = await superName();
  if (un === sname.toLowerCase()) return (await adminPasswordOk(pw)) ? { name: sname, role: 'super' } : null;
  const u = (await adminUsers()).find(x => String(x.username).toLowerCase() === un);
  return u && verifyAdminHash(pw, u.hash) ? { name: u.username, role: 'admin' } : null;
}
async function catalogRoutes(req, res, pathname) {
  const fs = await import('node:fs');
  const file = join(ROOT, 'public', 'assets', 'catalog', 'catalog.json');
  const readStatic = () => { try { const v = JSON.parse(fs.readFileSync(file, 'utf8')); return Array.isArray(v) ? v : null; } catch { return null; } };
  const readSaved = async () => { try { const v = await setGet('catalog_json'); if (v) { const l = JSON.parse(v); if (Array.isArray(l)) return l; } } catch {} return null; };
  if (pathname === '/api/catalog' && req.method === 'GET') {
    const list = (await readSaved()) || readStatic();
    if (!list) return fail(res, 404, 'Catalog not found.'), true;
    return json(res, 200, list), true;
  }
  if (pathname === '/api/admin/catalog') {
    if (!requireAdmin(req, res)) return true;
    if (req.method === 'GET') return json(res, 200, (await readSaved()) || readStatic() || []), true;
    if (req.method === 'POST') {
      const input = await readJson(req);
      const arr = Array.isArray(input) ? input : input.items;
      if (!Array.isArray(arr) || arr.length > 500) return fail(res, 400, 'Invalid catalog data.'), true;
      const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
      const clean = arr.map((x, i) => ({ n: i + 1, img: t(x && x.img, 400), name: t(x && x.name, 200), model: t(x && x.model, 200), spec: t(x && x.spec, 400), size: t(x && x.size, 200) })).filter(x => x.name);
      try { await setPut('catalog_json', JSON.stringify(clean)); }
      catch (error) { if (String(error && error.message || '').includes('admin_settings')) return fail(res, 503, 'Run the admin_settings SQL in Supabase first, then try again.'), true; throw error; }
      return json(res, 200, { success: true, count: clean.length }), true;
    }
    return fail(res, 405, 'Method not allowed.'), true;
  }
  return false;
}
async function adminUserRoutes(req, res, pathname) {
  const m = req.method;
  const mine = ['/api/admin/me', '/api/admin/change-username', '/api/admin/users', '/api/admin/users-max', '/api/admin/change-password'].includes(pathname) || pathname.startsWith('/api/admin/users/');
  if (!mine) return false;
  if (!requireAdmin(req, res)) return true;
  const who = await adminCtx(req);
  const nameOk = /^[A-Za-z0-9_.-]{3,32}$/;
  try {
    if (pathname === '/api/admin/change-password') {
      if (m !== 'POST' || who.role !== 'admin') return false;
      const input = await readJson(req);
      const current = String(input.current ?? ''), next = String(input.next ?? '');
      const list = await adminUsers();
      const u = list.find(x => String(x.username).toLowerCase() === who.name.toLowerCase());
      if (!u || !verifyAdminHash(current, u.hash)) return fail(res, 400, 'Your current password is incorrect.'), true;
      if (next.length < 10 || next.length > 200) return fail(res, 400, 'Use a new password of 10 to 200 characters.'), true;
      if (next === current) return fail(res, 400, 'The new password must be different from the current one.'), true;
      u.hash = hashAdminPassword(next);
      await setPut('admin_users', JSON.stringify(list));
      return json(res, 200, { success: true }), true;
    }
    if (pathname === '/api/admin/me' && m === 'GET') {
      const users = await adminUsers();
      return json(res, 200, { name: who.name, role: who.role, max: await adminMax(), count: users.length }), true;
    }
    if (pathname === '/api/admin/change-username' && m === 'POST') {
      const input = await readJson(req);
      const current = String(input.current ?? ''), un = String(input.username ?? '').trim();
      if (!nameOk.test(un)) return fail(res, 400, 'Username must be 3-32 characters: letters, numbers, dot, dash or underscore.'), true;
      const list = await adminUsers(), sname = await superName();
      const taken = (un.toLowerCase() === sname.toLowerCase() && who.role !== 'super') || list.some(x => String(x.username).toLowerCase() === un.toLowerCase() && String(x.username).toLowerCase() !== who.name.toLowerCase());
      if (taken) return fail(res, 400, 'That username is already taken.'), true;
      if (who.role === 'super') {
        if (!(await adminPasswordOk(current))) return fail(res, 400, 'Your current password is incorrect.'), true;
        await setPut('admin_username', un);
      } else {
        const u = list.find(x => String(x.username).toLowerCase() === who.name.toLowerCase());
        if (!u || !verifyAdminHash(current, u.hash)) return fail(res, 400, 'Your current password is incorrect.'), true;
        u.username = un;
        await setPut('admin_users', JSON.stringify(list));
      }
      const expiry = cookieValue(req, 'learnotech_session').split('.')[0];
      const secure = IS_VERCEL || req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return json(res, 200, { success: true, name: un }, { 'Set-Cookie': whoCookie({ name: un, role: who.role }, expiry, secure) }), true;
    }
    if (pathname === '/api/admin/users' || pathname === '/api/admin/users-max' || pathname.startsWith('/api/admin/users/')) {
      if (who.role !== 'super') return fail(res, 403, 'Only the super admin can manage other admins.'), true;
      const list = await adminUsers(), max = await adminMax();
      if (pathname === '/api/admin/users' && m === 'GET') return json(res, 200, { users: list.map(u => ({ username: u.username, created: u.created })), max }), true;
      if (pathname === '/api/admin/users' && m === 'POST') {
        const input = await readJson(req);
        const un = String(input.username ?? '').trim(), pw = String(input.password ?? '');
        if (!nameOk.test(un)) return fail(res, 400, 'Username must be 3-32 characters: letters, numbers, dot, dash or underscore.'), true;
        if (pw.length < 10 || pw.length > 200) return fail(res, 400, 'Use a password of 10 to 200 characters.'), true;
        if (list.length >= max) return fail(res, 400, 'Maximum number of admins reached (' + max + ').'), true;
        const sname = await superName();
        if (un.toLowerCase() === sname.toLowerCase() || list.some(x => String(x.username).toLowerCase() === un.toLowerCase())) return fail(res, 400, 'That username is already taken.'), true;
        list.push({ username: un, hash: hashAdminPassword(pw), created: new Date().toISOString() });
        await setPut('admin_users', JSON.stringify(list));
        return json(res, 201, { success: true }), true;
      }
      if (pathname.startsWith('/api/admin/users/') && m === 'DELETE') {
        const un = decodeURIComponent(pathname.slice('/api/admin/users/'.length)).toLowerCase();
        await setPut('admin_users', JSON.stringify(list.filter(x => String(x.username).toLowerCase() !== un)));
        return json(res, 200, { success: true }), true;
      }
      if (pathname === '/api/admin/users-max' && m === 'POST') {
        const input = await readJson(req), n = parseInt(input.max, 10);
        if (!Number.isFinite(n) || n < 0 || n > 20) return fail(res, 400, 'Maximum must be a number from 0 to 20.'), true;
        await setPut('admin_max', String(n));
        return json(res, 200, { success: true, max: n }), true;
      }
    }
  } catch (error) {
    if (String(error && error.message || '').includes('admin_settings')) return fail(res, 503, 'Run the admin_settings SQL in Supabase first, then try again.'), true;
    throw error;
  }
  return false;
}
export default handle;

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  createServer(handle).listen(PORT, '0.0.0.0', () => {
    console.log(`Learnotech website is running on port ${PORT}.`);
    console.log(`Database provider: ${USE_SUPABASE ? 'Supabase (' + SUPABASE_URL + ')' : 'Local SQLite (' + DB_FILE + ')'}`);
    console.log(`Storage provider: ${USE_SUPABASE ? 'Supabase Bucket (' + SUPABASE_BUCKET + ')' : 'Local (' + UPLOAD_DIR + ')'}`);
    console.log(`Admin sign-in: http://localhost:${PORT}/admin`);
  });
}
