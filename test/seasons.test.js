// Weekly seasons for games other than football: pairing, scoring, privacy, and a real league battle
const test = require('node:test');
const assert = require('node:assert/strict');
const QB = require('../public/questions.js');
const WEEK = 7 * 864e5;

function setup(n = 4) {
  const L = { code: 'TEST', admin: 'x', settings: { subjects: ['math'], playoff: 2 }, games: [], packs: [], packMeta: [],
    players: Array.from({ length: n }, (_, i) => ({ id: String(i + 1), name: 'P' + (i + 1), token: 't' + (i + 1) })) };
  const ctx = { QB, online: () => new Set(), emitLeague() {}, game: { isLive: () => false, room: () => null, liveInfo: () => null },
    store: { get: async () => structuredClone(L), set: async () => {} }, packs: { load: async () => {} } };
  ctx.leagues = require('../src/league')(ctx); ctx.seasons = require('../src/seasons')(ctx);
  return ctx.leagues.get('TEST').then(live => ({ L: live, ctx, S: ctx.seasons }));
}
const play = async (S, pid, points, right = 5) => (await S.source('lane', { code: 'TEST', token: 't' + pid, subject: 'math' })).finish({ points, right });

test('a season pairs players each week, counts the best 3 battles and crowns a champion', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  const { L, ctx, S } = await setup(2);
  assert.match(S.start(L, 'chess', 2), /No such game/);
  assert.match(S.start(L, 'lane', 0), /weeks/);
  assert.equal(S.start(L, 'lane', 2), null);
  assert.match(S.start(L, 'lane', 2), /already running/);
  for (const p of [5, 30, 10, 40]) await play(S, 1, p);
  assert.deepEqual(await play(S, 2, 45), { week: 1, best: 3, total: 45 });
  let v = S.view(L, L.players[0])[0].season;
  assert.deepEqual([v.pairs[0].a, v.pairs[0].b].map(x => x.points).sort((a, b) => a - b), [45, 80], 'best 3 of 4 add up');
  assert.equal(v.standings[0].w, 0, 'the week in progress is not in the standings');
  t.mock.timers.tick(WEEK);
  ctx.leagues.tick(L);
  v = S.view(L, L.players[0])[0].season;
  assert.equal(v.week, 2);
  assert.deepEqual(v.standings.map(r => [r.id, r.w, r.l]), [['1', 1, 0], ['2', 0, 1]]);
  t.mock.timers.tick(WEEK);
  ctx.leagues.tick(L);
  v = S.view(L, L.players[0])[0].season;
  assert.deepEqual([v.ended, v.champion], [true, '1']);
  assert.deepEqual(v.standings.map(r => [r.w, r.l]), [[1, 1], [0, 2]], 'a week nobody plays is a loss for both');
  assert.match((await S.source('lane', { code: 'TEST', token: 't1', subject: 'math' })).error, /No season/);
  assert.equal(S.start(L, 'lane', 1), null, 'the next season can start');
});

test('ties, byes, ending early and a season nobody played', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 1e12 });
  const { L, ctx, S } = await setup(3);
  S.start(L, 'lane', 3);
  const [[a, b]] = L.seasons.lane.rounds[0];
  await play(S, a, 30); await play(S, b, 30);
  t.mock.timers.tick(WEEK); ctx.leagues.tick(L);
  assert.deepEqual(S.view(L, L.players[0])[0].season.standings.map(r => r.t), [1, 1, 0], 'the player with the bye has no result');
  assert.equal(S.stop(L, 'lane'), null);
  assert.equal(L.seasons.lane.done, 1, 'the week in progress is dropped');
  S.start(L, 'lane', 1);
  t.mock.timers.tick(WEEK * 5); ctx.leagues.tick(L);
  assert.equal(L.seasons.lane.champion, null);
});

test('matchups follow mastery, answers count toward it, and nobody sees another player\'s', async () => {
  const { L, ctx, S } = await setup(4);
  S.start(L, 'lane', 1); S.stop(L, 'lane'); S.start(L, 'lane', 1);
  for (const pid of [1, 2, 3, 4]) {
    const src = await S.source('lane', { code: 'TEST', token: 't' + pid, subject: 'math' });
    for (let i = 0; i < 6; i++) await src.record({ subject: 'math', cat: 'bench', prompt: 'q' + i }, pid === 1 || pid === 3);
  }
  assert.equal(L.players[0].learning.math.score, 100);
  S.stop(L, 'lane'); S.start(L, 'lane', 1);
  assert.deepEqual(L.seasons.lane.rounds[0].map(p => p.slice().sort().join('')).sort(), ['13', '24'], 'similar mastery plays each other');
  const seen = JSON.stringify(ctx.leagues.view(L, L.players[1], false).seasons);
  assert.ok(!/learning|score"|rank|token/.test(seen));
  assert.deepEqual(ctx.leagues.view(L, null, false).seasons, [], 'only members see a season');
});

test('entry needs a member key and an active subject; a deleted player is not matched again', async () => {
  const { L, S } = await setup(3);
  assert.match((await S.source('lane', { code: 'TEST', token: 't1', subject: 'math' })).error, /No season/);
  S.start(L, 'lane', 1);
  assert.ok((await S.source('lane', { code: 'TEST', token: 'nope', subject: 'math' })).error);
  assert.ok((await S.source('lane', { code: 'TEST', token: 't1', subject: 'pack:abc' })).error);
  assert.ok((await S.source('lane')).error);
  L.players[2].gone = true;
  S.stop(L, 'lane'); S.start(L, 'lane', 1);
  assert.deepEqual(L.seasons.lane.rounds[0].flat().sort(), ['1', '2']);
});

test('server: the commissioner starts a season and a league battle ignores cheats', async t => {
  const { io } = require('socket.io-client');
  const { startServer } = require('./helpers');
  const S = await startServer(); t.after(S.stop);
  const { code, token, admin } = (await S.api('/api/league', { player: 'Ace', team: 'MSST' })).body;
  const bo = (await S.api(`/api/league/${code}/join`, { player: 'Bo', team: 'ALA' })).body;
  const url = `/api/league/${code}/season/lane/start`;
  assert.equal((await S.api(url, { weeks: 4 }, { 'x-player-token': bo.token })).status, 403);
  assert.equal((await S.api(url, { weeks: 4 }, { 'x-admin-token': admin })).status, 200);
  assert.equal((await S.api(`/api/league/${code}/players/${bo.playerId}/remove`, {}, { 'x-admin-token': admin })).status, 400, 'no removing players mid-season');
  assert.equal((await S.api('/api/lane/ticket', { league: { code, token: 'nope', subject: 'math' } })).status, 400);
  const { ticket } = (await S.api('/api/lane/ticket', { league: { code, token, subject: 'math' } })).body;
  const c = io(S.base + '/lane', { transports: ['websocket'] }); t.after(() => c.close());
  let snaps = 0; c.on('lane:snap', () => snaps++);
  const asked = new Promise(ok => c.once('lane:q', ok)), graded = new Promise(ok => c.once('lane:result', ok));
  // The "victory" test scene and the easy rival would hand out free trophies
  const start = await new Promise(ok => c.emit('lane:start', { ticket, subject: 'grammar', bot: 'easy', scene: 'victory' }, ok));
  assert.ok(start.ok, start.err);
  assert.equal(start.foe, require('../public/lane/rules.js').BOT.normal.name);
  assert.equal(start.subject, QB.SUBJECTS.math.name);
  const q = await asked;
  assert.equal(q.q.subject, 'math');
  assert.ok(snaps > 0);
  c.emit('lane:answer', { qid: q.qid, ans: q.q.kind === 'mc' ? 0 : q.q.kind === 'cmp' ? '<' : q.q.items.map((_, i) => i), ms: 3000 });
  await graded;
  const v = (await S.api(`/api/league/${code}`, null, { 'x-player-token': token })).body;
  assert.equal(v.training[0].count, 1, 'the answer counts toward mastery');
  assert.equal(v.seasons[0].season.pairs[0].a.n + v.seasons[0].season.pairs[0].b.n, 0, 'an unfinished battle does not count');
});
