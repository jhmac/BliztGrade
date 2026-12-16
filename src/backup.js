// One-time backup of the whole shared Postgres (every table in it), as a .sql file
// that restores into any Postgres with: psql "<new database url>" -f backup.sql
// The server prints a one-time code to its log at startup; the download needs it and works for one hour.
const crypto = require('crypto');

module.exports = function backup(app) {
  if (!process.env.DATABASE_URL) return;
  const code = crypto.randomBytes(9).toString('base64url'), until = Date.now() + 60 * 60 * 1000;
  let used = false;
  console.log(`Database backup: open /api/db-backup?code=${code} within the next hour to download it (one use).`);

  app.get('/api/db-backup', async (req, res) => {
    const ok = req.query.code && crypto.timingSafeEqual(Buffer.from(String(req.query.code).padEnd(code.length).slice(0, code.length)), Buffer.from(code));
    if (!ok || used || Date.now() > until) return res.status(403).type('text').send('This backup link is wrong, used or expired.');
    used = true;
    const { Client } = require('pg');
    const db = new Client({ connectionString: process.env.DATABASE_URL, ssl: /localhost|127\.0\.0\.1/.test(process.env.DATABASE_URL) ? false : { rejectUnauthorized: false } });
    try {
      await db.connect();
      const lit = s => "'" + String(s).replace(/'/g, "''") + "'";
      const id = s => '"' + String(s).replace(/"/g, '""') + '"';
      const stamp = new Date().toISOString().slice(0, 16).replace(':', '');
      res.setHeader('Content-Type', 'application/sql; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="database-backup-${stamp}.sql"`);
      res.write(`-- Backup of the shared Render Postgres, ${new Date().toISOString()}\n-- Restore: psql "<new database url>" -f this-file.sql\nBEGIN;\n`);
      const seqs = (await db.query("SELECT sequence_name FROM information_schema.sequences WHERE sequence_schema='public'")).rows;
      for (const q of seqs) res.write(`CREATE SEQUENCE IF NOT EXISTS ${id(q.sequence_name)};\n`);
      const tables = (await db.query("SELECT c.oid, c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' ORDER BY c.relname")).rows;
      for (const t of tables) {
        const cols = (await db.query("SELECT a.attname, format_type(a.atttypid,a.atttypmod) AS type, a.attnotnull, pg_get_expr(d.adbin,d.adrelid) AS def FROM pg_attribute a LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum WHERE a.attrelid=$1 AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum", [t.oid])).rows;
        const cons = (await db.query("SELECT conname, pg_get_constraintdef(oid) AS def FROM pg_constraint WHERE conrelid=$1 AND contype IN ('p','u','c')", [t.oid])).rows;
        const parts = cols.map(c => `  ${id(c.attname)} ${c.type}${c.def ? ' DEFAULT ' + c.def : ''}${c.attnotnull ? ' NOT NULL' : ''}`).concat(cons.map(c => `  CONSTRAINT ${id(c.conname)} ${c.def}`));
        res.write(`\n-- ${t.relname}\nCREATE TABLE IF NOT EXISTS ${id(t.relname)} (\n${parts.join(',\n')}\n);\n`);
        const rows = (await db.query(`SELECT row_to_json(x) AS j FROM ${id(t.relname)} x`)).rows;
        for (const r of rows) res.write(`INSERT INTO ${id(t.relname)} SELECT * FROM json_populate_record(NULL::${id(t.relname)}, ${lit(JSON.stringify(r.j))});\n`);
        res.write(`-- ${rows.length} rows\n`);
      }
      for (const q of seqs) {
        const own = (await db.query("SELECT t.relname, a.attname FROM pg_depend d JOIN pg_class s ON s.oid=d.objid JOIN pg_class t ON t.oid=d.refobjid JOIN pg_attribute a ON a.attrelid=t.oid AND a.attnum=d.refobjsubid WHERE s.relname=$1 AND d.deptype IN ('a','i')", [q.sequence_name])).rows[0];
        if (own) res.write(`SELECT setval(${lit(q.sequence_name)}, COALESCE((SELECT MAX(${id(own.attname)}) FROM ${id(own.relname)}), 0) + 1, false);\n`);
      }
      res.end('COMMIT;\n');
    } catch (e) {
      console.error('backup:', e.message);
      if (!res.headersSent) res.status(500).type('text').send('Backup failed: ' + e.message); else res.end(`\n-- BACKUP FAILED: ${e.message}\n`);
    } finally { db.end().catch(() => {}); }
  });
};
