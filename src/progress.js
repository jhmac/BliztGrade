// Player progress (XP, level, study streak): the only place XP is kept. One record per player, key "prog:<id>".
// The id is the signed-in account, or "<league code>:<player id>" for a league player with no account.
const PROG = require('../public/progress.js');

module.exports = function progress(ctx) {
  const { store } = ctx;
  const queue = new Map(); // one write at a time per player, so two games ending together both count
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: process.env.DAY_TZ || 'America/Chicago' });
  // A device may send its own date (kids play in their own time zone), but only within a day of the server's
  const dayFrom = d => (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Math.abs(Date.parse(d) - Date.parse(today())) <= 864e5 ? d : today());
  const idOf = (L, p) => ctx.leagues.accountOf(L, p) || `${L.code}:${p.id}`;

  function inTurn(id, fn) {
    const run = (queue.get(id) || Promise.resolve()).then(fn), tail = run.catch(() => {});
    queue.set(id, tail);
    tail.then(() => { if (queue.get(id) === tail) queue.delete(id); });
    return run;
  }
  // Leagues used to keep their own study XP on each player (learning[subject].xp). It is added to the player's
  // record once, marked by "studyMerged". The old numbers stay in the league, unused.
  async function oldStudyXp(id) {
    const guest = id.includes(':') ? id.split(':') : null;
    let xp = 0;
    for (const code of guest ? [guest[0]] : await ctx.leagues.codesOf(id)) {
      const L = await ctx.leagues.get(code);
      for (const p of L ? L.players : []) if (idOf(L, p) === id) for (const d of Object.values(p.learning || {})) xp += d.xp || 0;
    }
    return xp;
  }
  async function load(id) {
    const p = await store.get('prog:' + id);
    if (p && p.studyMerged) return p;
    const old = await oldStudyXp(id);
    if (!p && !old) return null;
    const merged = Object.assign(PROG.addXp(p, old).p, { studyMerged: true });
    await store.set('prog:' + id, merged);
    return merged;
  }
  const get = id => inTurn(id, () => load(id));
  // Add XP. Pass game: { right, total, won, day } when a finished game earned it, so it counts for games and the streak.
  const award = (id, { xp, game }) => inTurn(id, async () => {
    const p = await load(id);
    const r = game ? PROG.addGame(p, { ...game, xp, day: dayFrom(game.day) }) : PROG.addXp(p, xp);
    r.p.studyMerged = true;
    await store.set('prog:' + id, r.p);
    return r;
  });
  const view = p => {
    const lv = PROG.levelOf(p ? p.xp : 0);
    return Object.assign(lv, { games: p ? p.games : 0, wins: p ? p.wins : 0, streak: PROG.liveStreak(p, today()), best: p ? p.best : 0 });
  };
  // { player id: level } for some of a league's players
  async function levels(L, players) {
    return Object.fromEntries(await Promise.all(players.map(async p => [p.id, view(await get(idOf(L, p))).lv])));
  }
  return { get, award, view, levels, idOf };
};
