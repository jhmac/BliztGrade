const test = require('node:test');
const assert = require('node:assert');
const PROG = require('../public/progress.js');
const { startServer } = require('./helpers');

test('question levels shift every play one tier and change the clock', () => {
  assert.strictEqual(PROG.tierFor('easy', 'rookie'), 'easy');
  assert.strictEqual(PROG.tierFor('hard', 'rookie'), 'med');
  assert.strictEqual(PROG.tierFor('med', 'varsity'), 'med');
  assert.strictEqual(PROG.tierFor('easy', 'allam'), 'med');
  assert.strictEqual(PROG.tierFor('hard', 'allam'), 'hard');
  assert.strictEqual(PROG.tierFor('any', 'allam'), 'any', 'defense questions are unchanged');
  assert.strictEqual(PROG.tierFor('med', undefined), 'med', 'leagues saved before this change play Varsity');
  assert.strictEqual(PROG.clockFor(20, 'rookie'), 25);
  assert.strictEqual(PROG.clockFor(8, 'allam'), 6, 'never under 6 seconds');
});

test('levels, titles and XP', () => {
  assert.deepStrictEqual([0, 149, 150, 449, 450].map(x => PROG.levelOf(x).lv), [1, 1, 2, 2, 3]);
  assert.strictEqual(PROG.levelOf(0).title, 'Walk-On');
  assert.strictEqual(PROG.levelOf(1e7).title, 'Hall of Famer');
  const l = PROG.levelOf(200); assert.strictEqual(l.into + l.left, l.need);
  assert.strictEqual(PROG.xpFor({ right: 10, won: false, diff: 'rookie' }), 125);
  assert.ok(PROG.xpFor({ right: 10, won: true, diff: 'allam' }) > PROG.xpFor({ right: 10, won: true, diff: 'varsity' }));
});

test('study streak counts days in a row', () => {
  let p = null;
  for (const day of ['2027-01-05', '2027-01-05', '2027-01-06', '2027-01-07']) p = PROG.addGame(p, { xp: 50, day }).p;
  assert.strictEqual(p.streak, 3); assert.strictEqual(p.games, 4);
  p = PROG.addGame(p, { xp: 50, day: '2027-01-10' }).p;
  assert.strictEqual(p.streak, 1); assert.strictEqual(p.best, 3);
  assert.strictEqual(PROG.liveStreak(p, '2027-01-11'), 1);
  assert.strictEqual(PROG.liveStreak(p, '2027-01-13'), 0, 'a missed day ends the streak');
});

test('the server keeps XP per account and the commissioner sets the league question level', async t => {
  const S = await startServer(); t.after(S.stop);
  assert.strictEqual((await S.api('/api/me/progress')).body.lv, 1);
  const r = await S.api('/api/me/progress', { right: 12, total: 15, won: true, diff: 'allam' });
  assert.strictEqual(r.status, 200, JSON.stringify(r.body));
  assert.strictEqual(r.body.gained, PROG.xpFor({ right: 12, won: true, diff: 'allam' }));
  const cheat = await S.api('/api/me/progress', { right: 9999, total: 9999, won: true });
  assert.strictEqual(cheat.body.gained, PROG.xpFor({ right: 150, won: true }), 'one game counts at most 150 answers');
  assert.strictEqual((await S.api('/api/me/progress', { right: 0, total: 0 })).status, 400);
  const v = (await S.api('/api/me/progress')).body;
  assert.strictEqual(v.games, 2); assert.strictEqual(v.streak, 1);

  const { code, admin } = (await S.api('/api/league', { player: 'Ace', team: 'MSST' })).body;
  await S.api(`/api/league/${code}/settings`, { settings: { diff: 'rookie' } }, { 'x-admin-token': admin });
  assert.strictEqual((await S.api(`/api/league/${code}`)).body.settings.diff, 'rookie');
  await S.api(`/api/league/${code}/settings`, { settings: { diff: 'impossible' } }, { 'x-admin-token': admin });
  assert.strictEqual((await S.api(`/api/league/${code}`)).body.settings.diff, 'rookie', 'unknown levels are ignored');
});

test('on the live site, progress needs a signed-in account', async t => {
  const S = await startServer({ RENDER: '1' }); t.after(S.stop);
  assert.strictEqual((await S.api('/api/me/progress')).status, 401);
});

// The progress module on its own, with leagues saved by the old version (study XP kept per league and subject)
function progressWith(saved, leagues) {
  const data = JSON.parse(JSON.stringify(saved));
  const store = { get: async k => (data[k] ? JSON.parse(JSON.stringify(data[k])) : null), set: async (k, v) => { data[k] = JSON.parse(JSON.stringify(v)); } };
  const ctx = { store, online: () => new Set(), game: {}, packs: { load: async () => {} }, QB: require('../public/questions') };
  for (const L of leagues) data['league:' + L.code] = L;
  ctx.leagues = require('../src/league')(ctx);
  return { data, progress: require('../src/progress')(ctx) };
}
const league = (code, players, more = {}) => ({ code, players, games: [], packs: [], packMeta: [], settings: { subjects: ['math'] }, ...more });
const learned = (...xps) => Object.fromEntries(xps.map((xp, i) => ['s' + i, { xp, topics: {}, misses: [], history: [], rank: -1, score: 0 }]));

test('old league study XP joins the account once, from every league, even with games ending together', async () => {
  const { data, progress } = progressWith(
    { 'prog:kid': { xp: 200, games: 3, wins: 1, right: 9, total: 12, streak: 2, best: 4, last: '2026-12-20' }, 'user:kid': { codes: ['AAAAA', 'BBBBB', 'GONE1'] }, 'owner:kid': { codes: ['BBBBB'] } },
    [league('AAAAA', [{ id: 'p1', user: 'kid', learning: learned(100, 40) }, { id: 'p2', user: 'pal', learning: learned(999) }]),
      league('BBBBB', [{ id: 'p3', learning: learned(60) }], { owner: 'kid', ownerPlayer: 'p3' })]);
  await Promise.all([progress.award('kid', { xp: 10 }), progress.get('kid'), progress.award('kid', { xp: 50, game: { right: 2, total: 3, won: true } })]);
  const p = await progress.get('kid');
  assert.strictEqual(p.xp, 200 + 100 + 40 + 60 + 10 + 50);
  assert.deepStrictEqual([p.games, p.wins, p.right, p.best], [4, 2, 11, 4], 'only the finished game counts as a game');
  assert.strictEqual(data['league:AAAAA'].players[0].learning.s0.xp, 100, 'the old numbers are left alone');
});

test('a league player with no account keeps XP too, and a new player starts at zero', async () => {
  const { data, progress } = progressWith({}, [league('CCCCC', [{ id: 'p1', learning: learned(150) }, { id: 'p2' }])]);
  const L = data['league:CCCCC'];
  assert.deepStrictEqual(await progress.levels(L, L.players), { p1: 2, p2: 1 });
  assert.strictEqual((await progress.get('CCCCC:p1')).xp, 150);
  assert.strictEqual(await progress.get('nobody'), null);
});

test('league drills raise the one level the league page shows', async t => {
  const S = await startServer(); t.after(S.stop);
  const { code, token } = (await S.api('/api/league', { player: 'Ace', team: 'MSST' })).body, me = { 'x-player-token': token };
  const drill = body => S.api(`/api/league/${code}/drill`, { subject: 'math', ...body }, me);
  assert.strictEqual((await S.api(`/api/league/${code}`, null, me)).body.progress.xp, 0);
  let earned = 0;
  for (let i = 0; i < 40 && !earned; i++) {
    const { key, q } = (await drill({ mode: 'warm' })).body;
    const r = (await drill({ key, value: q.kind === 'mc' ? 0 : q.kind === 'cmp' ? '<' : q.items.map((_, k) => k) })).body;
    earned = r.earned;
    if (earned) assert.strictEqual(r.progress.xp, 10);
  }
  assert.strictEqual(earned, 10);
  assert.strictEqual((await S.api(`/api/league/${code}`, null, me)).body.progress.xp, 10);
  assert.strictEqual((await S.api(`/api/league/${code}`)).body.progress, null, 'private to the player');
});
