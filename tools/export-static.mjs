import { copyFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dataRoot = resolve(process.env.DATA_DIR || join(root, 'data'));
const dbPath = resolve(process.env.DATABASE_FILE || join(dataRoot, 'learnotech.sqlite'));
if (!existsSync(dbPath)) {
  throw new Error(`SQLite database not found: ${dbPath}`);
}

const db = new DatabaseSync(dbPath, { readOnly: true });
const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name));
const readRows = (table, sql) => tables.has(table) ? db.prepare(sql).all() : [];
const accessories = readRows('accessories', 'SELECT * FROM accessories WHERE is_active=1 ORDER BY sort_order ASC, created_at DESC');
const adverts = readRows('adverts', 'SELECT * FROM adverts WHERE published=1 ORDER BY created_at DESC');
const articles = readRows('articles', 'SELECT * FROM articles WHERE published=1 ORDER BY created_at DESC');
const repairRows = readRows('repair_content', 'SELECT * FROM repair_content ORDER BY sort_order ASC, title ASC');
const repairContent = {
  hero: repairRows.find((row) => row.kind === 'hero') || null,
  categories: repairRows.filter((row) => row.kind === 'category' && row.is_active !== 0 && row.is_active !== false)
};

const dataDir = join(root, 'public', 'assets', 'data');
mkdirSync(dataDir, { recursive: true });
for (const [name, data] of Object.entries({ accessories, adverts, articles, 'repair-content': repairContent })) {
  writeFileSync(join(dataDir, `${name}.json`), `${JSON.stringify(data, null, 2)}\n`);
}

const referencedUploads = new Set();
function collectUpload(url) {
  if (typeof url === 'string') {
    const match = /^\/uploads\/([A-Za-z0-9._-]+)$/.exec(url);
    if (match) referencedUploads.add(match[1]);
  }
}
for (const item of [...accessories, ...adverts, ...articles, ...repairRows]) {
  collectUpload(item.image_url);
  collectUpload(item.cover_url);
  for (const match of String(item.content_html || '').matchAll(/\/uploads\/([A-Za-z0-9._-]+)/g)) {
    referencedUploads.add(match[1]);
  }
}

const sourceUploads = join(dataRoot, 'uploads');
const publicUploads = join(root, 'public', 'uploads');
mkdirSync(publicUploads, { recursive: true });
for (const filename of referencedUploads) {
  const source = join(sourceUploads, filename);
  if (!existsSync(source)) {
    throw new Error(`Referenced upload is missing from ${sourceUploads}: ${filename}`);
  }
  copyFileSync(source, join(publicUploads, filename));
}

db.close();
console.log(`Exported ${accessories.length} accessories, ${adverts.length} adverts, ${articles.length} articles, and ${repairContent.categories.length} repair categories.`);
