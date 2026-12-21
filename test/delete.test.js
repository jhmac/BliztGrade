// Delete my data, with a stand-in for signed-in accounts (the real server uses Clerk)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');

test('delete my data removes or anonymizes the player and unlinks the account', async t => {
  process.env.DATA_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bg-del-')), 'data.json');
  delete process.env.DATABASE_URL;
  const express = require('express'), { Server } = require('socket.io'), { limiter } = require('../src/util');
  const app = express(); app.use(express.json());
  const server = http.createServer(app), io = new Server(server);
  const ctx = {
    app, io, QB: require('../public/questions.js'), store: require('../src/store')(),
    bad: (res, msg, code = 400) => res.status(code).json({ error: msg }),
    tokenOf: req => req.get('x-player-token') || '', authMode: 'clerk', userOf: req => req.get('x-test-user') || null,
    emitLeague: () => {}, limits: { create: limiter(99, 1e6), join: limiter(99, 1e6), build: limiter(99, 1e6), save: limiter(99, 1e6), buildUser: limiter(99, 1e6), challenge: limiter(99, 1e6) },
  };
  ctx.progress = require('../src/progress')(ctx); ctx.packs = require('../src/packs')(ctx); ctx.leagues = require('../src/league')(ctx); ctx.game = require('../src/game')(ctx); require('../src/routes')(ctx);
  await new Promise(r => server.listen(0, r)); t.after(() => { io.close(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const call = async (p, body, user, extra = {}) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(user ? { 'x-test-user': user } : {}), ...extra }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };

  // Two leagues: one still open (no schedule), one with a schedule
  const open = (await call('/api/league', { player: 'Coach', team: 'MSST' }, 'u_parent')).body;
  const sched = (await call('/api/league', { player: 'Coach2', team: 'MSST' }, 'u_parent')).body;
  assert.strictEqual((await call(`/api/league/${open.code}/join`, { player: 'Kid', team: 'ALA' }, 'u_kid')).status, 200);
  const kidB = (await call(`/api/league/${sched.code}/join`, { player: 'Kid', team: 'ALA' }, 'u_kid')).body;
  await call(`/api/league/${sched.code}/schedule`, { slots: [Date.now() + 864e5, Date.now() + 2 * 864e5], rounds: 1 }, null, { 'x-admin-token': sched.admin });

  const del = await call('/api/me/delete', {}, 'u_kid');
  assert.strictEqual(del.status, 200);
  assert.deepStrictEqual([del.body.leagues, del.body.removed, del.body.anonymized], [2, 1, 1]);

  const L1 = await ctx.leagues.get(open.code), L2 = await ctx.leagues.get(sched.code);
  assert.ok(!L1.players.some(p => p.name === 'Kid'), 'removed from the open league');
  const ghost = L2.players.find(p => p.name === 'Former player');
  assert.ok(ghost && !ghost.user && ghost.token !== kidB.token, 'anonymized in the scheduled league, and the old device key stops working');
  assert.strictEqual(L2.games.filter(g => g.kind === 'reg').length, 1, 'the schedule still stands');
  assert.deepStrictEqual((await call('/api/my-leagues', null, 'u_kid')).body.leagues, [], 'the account no longer finds any league');
  assert.strictEqual((await call(`/api/league/${open.code}`, null, 'u_parent')).status, 200, 'other people are not affected');
});
