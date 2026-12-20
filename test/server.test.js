const test = require('node:test');
const assert = require('node:assert');
const { io } = require('socket.io-client');
const { startServer } = require('./helpers');
const PLAYS = require('../public/plays.js');

const once = (s, ev, ms = 15000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timed out waiting for ' + ev)), ms); s.once(ev, m => { clearTimeout(t); ok(m); }); });
const emitAck = (s, ev, m) => new Promise(ok => s.emit(ev, m, ok));

test('league: create, join, schedule, and a live head-to-head game plays out', async t => {
  const S = await startServer(); t.after(S.stop);
  const made = await S.api('/api/league', { name: 'Test League', player: 'Ace', team: 'MSST', settings: { clock: 15 } });
  assert.strictEqual(made.status, 200, JSON.stringify(made.body));
  const { code, token: ta, admin } = made.body;

  const bad = await S.api(`/api/league/${code}/join`, { player: 'Shitty', team: 'ALA' });
  assert.strictEqual(bad.status, 400, 'nickname filter works');
  const taken = await S.api(`/api/league/${code}/join`, { player: 'Bo', team: 'MSST' });
  assert.strictEqual(taken.status, 400, 'teams are unique');
  const joined = await S.api(`/api/league/${code}/join`, { player: 'Bo', team: 'ALA' });
  assert.strictEqual(joined.status, 200);
  const tb = joined.body.token;

  const now = Date.now();
  const notAdmin = await S.api(`/api/league/${code}/schedule`, { slots: [now, now], rounds: 1 }, { 'x-player-token': tb });
  assert.strictEqual(notAdmin.status, 403, 'only the commissioner schedules');
  const sch = await S.api(`/api/league/${code}/schedule`, { slots: [now, now + 864e5], rounds: 1 }, { 'x-admin-token': admin });
  assert.strictEqual(sch.status, 200, JSON.stringify(sch.body));

  const view = (await S.api(`/api/league/${code}`, null, { 'x-player-token': ta })).body;
  assert.ok(!JSON.stringify(view).includes(tb), 'other players\' keys are never sent');
  assert.ok(!JSON.stringify(view).includes(admin), 'the commissioner key is never sent');
  const g = view.games.find(x => x.kind === 'reg');
  assert.ok(g, 'a regular-season game exists');

  const A = io(S.base, { transports: ['websocket'] }), B = io(S.base, { transports: ['websocket'] });
  t.after(() => { A.close(); B.close(); });
  const tok = { [view.players.find(p => p.name === 'Ace').id]: ta, [view.players.find(p => p.name === 'Bo').id]: tb };
  const sockFor = { [g.a]: A, [g.b]: B };
  for (const pid of [g.a, g.b]) {
    const r = await emitAck(sockFor[pid], 'join-game', { code, token: tok[pid], gameId: g.id });
    assert.ok(r.side, JSON.stringify(r));
  }
  const tossed = once(A, 'state');
  A.emit('ready'); B.emit('ready');
  assert.strictEqual((await tossed).phase, 'toss', 'the game starts with a coin toss');

  // Play the opening kickoff and a few downs: the server sends each player the same question,
  // takes both answers, and decides the play.
  let results = 0;
  const answer = s => s.on('question', q => {
    assert.strictEqual(q.q.ans, undefined, 'the answer is not in the question');
    const pickAns = q.q.kind === 'mc' ? 0 : q.q.kind === 'cmp' ? '<' : q.q.items.map((_, i) => i);
    setTimeout(() => s.emit('answer', { qid: q.qid, ans: pickAns, ms: 1200 }), 50);
  });
  let named = 0;
  A.on('question', q => { if (q.call) named++; });
  answer(A); answer(B);
  A.on('state', st => { if (st.phase === 'call') { const off = st.off === 'a' ? sockFor[g.a] : sockFor[g.b]; off.emit('call', PLAYS.suggest(st.down, st.fd - st.y, st.y)[0]); } });
  await new Promise((ok, no) => {
    const timer = setTimeout(() => no(new Error('no plays resolved')), 25000);
    A.on('result', res => {
      assert.ok(res.kind, 'every play has a result');
      results++; A.emit('next'); B.emit('next');
      if (results >= 3) { clearTimeout(timer); ok(); }
    });
  });
  assert.ok(results >= 3);
  assert.ok(named >= 1, 'players see the name of the play that was called');
});

test('study material: pasted vocabulary becomes a saved pack', async t => {
  const S = await startServer(); t.after(S.stop);
  const b = await S.api('/api/packs/build', { text: 'Product - the result of multiplying\nSum - the total when adding\nQuotient - the answer to division' });
  assert.strictEqual(b.status, 200, JSON.stringify(b.body));
  assert.strictEqual(b.body.draft.items.length, 3);
  const s = await S.api('/api/packs', { pack: b.body.draft });
  assert.strictEqual(s.status, 200);
  const g = await S.api('/api/packs/' + s.body.id);
  assert.strictEqual(g.body.items.length, 3);
});

test('on the live site without sign-in, nobody can upload, save material or create leagues', async t => {
  const S = await startServer({ RENDER: '1' }); t.after(S.stop);
  assert.strictEqual((await S.api('/api/packs/build', { text: 'Product - the result of multiplying\nSum - the total' })).status, 401);
  assert.strictEqual((await S.api('/api/packs', { pack: { items: [] } })).status, 401);
  assert.strictEqual((await S.api('/api/league', { player: 'Ace', team: 'MSST' })).status, 503);
});

test('delete my data needs a signed-in account', async t => {
  const S = await startServer(); t.after(S.stop);
  assert.strictEqual((await S.api('/api/me/delete', {})).status, 401);
});

test('commissioner can turn on built-in subjects, but not made-up ones', async t => {
  const S = await startServer(); t.after(S.stop);
  const { code, admin } = (await S.api('/api/league', { player: 'Ace', team: 'MSST' })).body;
  const r = await S.api(`/api/league/${code}/settings`, { settings: { subjects: ['geo', 'pack:st-science', 'pack:nope', 'evil'] } }, { 'x-admin-token': admin });
  assert.strictEqual(r.status, 200);
  const v = (await S.api(`/api/league/${code}`)).body;
  assert.deepStrictEqual(v.settings.subjects, ['geo', 'pack:st-science']);
});
