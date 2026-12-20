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
