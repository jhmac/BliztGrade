// Storage: Postgres when DATABASE_URL is set, otherwise a JSON file (for local testing only)
const fs = require('fs');
const path = require('path');

function fileStore() {
  const file = process.env.DATA_FILE || path.join(__dirname, '..', 'data.json');
  let data = {};
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { /* new file */ }
  let t = null;
  const write = () => fs.writeFile(file, JSON.stringify(data), e => e && console.error('file store:', e.message));
  return {
    kind: 'file',
    async get(k) { return data[k] ? JSON.parse(JSON.stringify(data[k])) : null; },
    async set(k, v) { data[k] = JSON.parse(JSON.stringify(v)); clearTimeout(t); t = setTimeout(write, 300); },
    async del(k) { delete data[k]; clearTimeout(t); t = setTimeout(write, 300); },
    async flush() { clearTimeout(t); fs.writeFileSync(file, JSON.stringify(data)); },
  };
}

// Hosted databases (Supabase, Neon, Render) need SSL; a local one usually doesn't.
function needSsl(url) {
  if (process.env.PGSSL === '0') return false;
  if (process.env.PGSSL === '1' || /sslmode=require/.test(url || '')) return true;
  return !/@(localhost|127\.0\.0\.1|\[::1\])[:/]/.test(url || '') && !/\.internal[:/]|@dpg-[^.]*[:/]/.test(url || '');
}

function pgStore() {
  const { Pool } = require('pg');
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: needSsl(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : false, max: 5 });
  pool.on('error', e => console.error('postgres:', e.message));
  const ready = pool.query('CREATE TABLE IF NOT EXISTS blitz_kv (k TEXT PRIMARY KEY, v JSONB NOT NULL, updated TIMESTAMPTZ DEFAULT now())');
  return {
    kind: 'postgres',
    async get(k) { await ready; const r = await pool.query('SELECT v FROM blitz_kv WHERE k=$1', [k]); return r.rows[0] ? r.rows[0].v : null; },
    async set(k, v) { await ready; await pool.query('INSERT INTO blitz_kv (k,v,updated) VALUES ($1,$2,now()) ON CONFLICT (k) DO UPDATE SET v=$2, updated=now()', [k, v]); },
    async del(k) { await ready; await pool.query('DELETE FROM blitz_kv WHERE k=$1', [k]); },
    async flush() { await pool.end().catch(() => {}); },
  };
}

module.exports = () => (process.env.DATABASE_URL ? pgStore() : fileStore());
