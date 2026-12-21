// Who made the account and their OK to the privacy policy, with a stand-in for signed-in accounts (the real server uses Clerk)
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), http = require('http');
const { startServer } = require('./helpers');
const PRIVACY = require('../src/privacy');

async function stand(t, mode) {
  process.env.DATA_FILE = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bg-con-')), 'data.json');
  delete process.env.DATABASE_URL;
  if (mode) process.env.SIGNUP_MODE = mode; else delete process.env.SIGNUP_MODE;
  const express = require('express'), { Server } = require('socket.io'), { limiter } = require('../src/util');
  const app = express(); app.use(express.json());
  const server = http.createServer(app), io = new Server(server);
  const L = () => limiter(99, 1e6);
  const ctx = {
    app, io, QB: require('../public/questions.js'), store: require('../src/store')(),
    bad: (res, msg, code = 400) => res.status(code).json({ error: msg }),
    tokenOf: req => req.get('x-player-token') || '', authMode: 'clerk', userOf: req => req.get('x-test-user') || null,
    emitLeague: () => {}, limits: { create: L(), join: L(), build: L(), save: L(), buildUser: L(), challenge: L(), progress: L() },
  };
  ctx.consent = require('../src/consent')(ctx); ctx.progress = require('../src/progress')(ctx);
  ctx.packs = require('../src/packs')(ctx); ctx.leagues = require('../src/league')(ctx); ctx.game = require('../src/game')(ctx); require('../src/routes')(ctx);
  await new Promise(r => server.listen(0, r)); t.after(() => { io.close(); server.close(); delete process.env.SIGNUP_MODE; });
  const base = `http://127.0.0.1:${server.address().port}`;
  return async (p, body, user) => { const r = await fetch(base + p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...(user ? { 'x-test-user': user } : {}) }, body: body && JSON.stringify(body) }); return { status: r.status, body: await r.json() }; };
}

test('parent mode: nothing is kept until the account says who made it and agrees', async t => {
  const call = await stand(t);
  assert.strictEqual((await call('/api/me/consent', null, null)).status, 401, 'needs a sign-in');
  assert.deepStrictEqual((await call('/api/me/consent', null, 'u_parent')).body, { mode: 'parent', kinds: ['parent', 'teen'], done: false, kind: null });

  assert.strictEqual((await call('/api/league', { player: 'Coach', team: 'MSST' }, 'u_parent')).status, 403, 'no league before agreeing');
  assert.strictEqual((await call('/api/me/progress', { total: 5, right: 4 }, 'u_parent')).status, 403, 'no XP before agreeing');
  assert.strictEqual((await call('/api/packs/build', { text: 'a - b' }, 'u_parent')).status, 403, 'no uploads before agreeing');

  assert.strictEqual((await call('/api/me/consent', { kind: 'parent' }, 'u_parent')).status, 400, 'the boxes must be checked');
  assert.strictEqual((await call('/api/me/consent', { kind: 'kid', agree: true }, 'u_parent')).status, 400, 'a child cannot agree for themselves');
  const ok = await call('/api/me/consent', { kind: 'parent', agree: true }, 'u_parent');
  assert.strictEqual(ok.status, 200); assert.strictEqual(ok.body.kind, 'parent');
  assert.strictEqual((await call('/api/league', { player: 'Coach', team: 'MSST' }, 'u_parent')).status, 200, 'plays once agreed');

  await call('/api/me/delete', {}, 'u_parent');
  assert.strictEqual((await call('/api/me/consent', null, 'u_parent')).body.done, false, 'deleting my data deletes the record too');
});

test('13plus mode: only students 13 and older can agree', async t => {
  const call = await stand(t, '13plus');
  assert.strictEqual((await call('/api/me/consent', { kind: 'parent', agree: true }, 'u1')).status, 400);
  assert.strictEqual((await call('/api/me/consent', { kind: 'teen', agree: true }, 'u1')).status, 200);
});

test('local testing (no sign-in) is not blocked, and the config says the sign-up mode', async t => {
  const S = await startServer(); t.after(S.stop);
  assert.strictEqual((await S.api('/api/config')).body.signup, 'parent');
  assert.strictEqual((await S.api('/api/league', { player: 'Ace', team: 'MSST' })).status, 200);
  const page = await fetch(S.base + '/privacy').then(r => r.text());
  assert.match(page, /class="todo">CONTACT EMAIL/, 'unset settings show as red boxes');
});

test('the privacy page fills in its settings safely and matches the sign-up mode', () => {
  const h = PRIVACY.page({ OPERATOR_NAME: 'Blitz <Co>', CONTACT_EMAIL: 'help@example.com', PRIVACY_UPDATED: 'January 1, 2027' });
  assert.ok(h.includes('Blitz &lt;Co&gt;') && h.includes('mailto:help@example.com') && h.includes('January 1, 2027'));
  assert.ok(!/\{\{|class="todo"/.test(h), 'nothing left to fill in');
  assert.ok(h.includes('Children under 13'));
  assert.ok(PRIVACY.page({ SIGNUP_MODE: '13plus' }).includes('Players 13 and older only'));
});
