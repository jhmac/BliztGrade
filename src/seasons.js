// Weekly seasons: how games other than football run inside a friends league.
// Same league, same invited players, no new way to meet anyone. Each week players are paired by subject mastery,
// everyone plays the game on their own time, and the better total of a player's best battles wins the matchup.
//
// To add a game: list it in GAMES, then have its server code call source() when a player starts and use what it
// returns (make a question, record an answer, finish with a score). See src/lane.js.
// This file never touches XP. Answers go to training.record(), which owns mastery and study XP for every game.
const QB = require('../public/questions.js');
const LANE = require('../public/lane/rules.js');
const training = require('./training');

const WEEK = 7 * 864e5;
const BEST = 3;        // battles that count each week
const MAX_WEEKS = 12;
const GAMES = {
  lane: { name: LANE.GAME_NAME, url: '/lane/', unit: 'trophies' },
};

module.exports = function seasons(ctx) {
  const seasonOf = (L, game) => (L.seasons && Object.hasOwn(L.seasons, game) ? L.seasons[game] : null);
  const running = L => Object.values(L.seasons || {}).some(S => !S.ended);
  const has = L => Object.keys(L.seasons || {}).length > 0;
  const weekOf = S => Math.floor((Date.now() - S.start) / WEEK);
  // Weeks that are over and count in the standings
  const played = S => (S.ended ? S.done : Math.min(S.weeks, weekOf(S)));

  function start(L, game, weeks) {
    if (!Object.hasOwn(GAMES, game)) return 'No such game';
    if (!Number.isInteger(weeks) || weeks < 1 || weeks > MAX_WEEKS) return `Choose 1 to ${MAX_WEEKS} weeks`;
    if (L.players.length < 2) return 'Need at least 2 players';
    const S = seasonOf(L, game);
    if (S && !S.ended) return 'This season is already running';
    L.seasons = { ...L.seasons, [game]: { start: Date.now(), weeks, rounds: [], scores: {}, ended: false, done: 0, champion: null } };
    tick(L);
    return null;
  }
  // Ends a season early. The week in progress doesn't count.
  function stop(L, game) {
    const S = seasonOf(L, game);
    if (!S || S.ended) return 'No season is running';
    finish(L, S);
    return null;
  }
  function finish(L, S) {
    S.done = played(S); S.ended = true;
    const top = standings(L, S)[0];
    S.champion = top && top.w + top.t > 0 ? top.id : null;
  }
  // Pairs each new week from current mastery, and closes a season when its last week is over
  function tick(L) {
    let changed = false;
    for (const S of Object.values(L.seasons || {})) {
      if (S.ended) continue;
      const active = { ...L, players: L.players.filter(p => !p.gone) };
      while (S.rounds.length < Math.min(S.weeks, weekOf(S) + 1)) {
        S.rounds.push(training.pair(active, S.rounds.length, S.rounds.flat().map(([a, b]) => ({ a, b }))));
        changed = true;
      }
      if (weekOf(S) >= S.weeks) { finish(L, S); changed = true; }
    }
    return changed;
  }

  /* ---- scores ---- */
  // One player's week: total of their best battles ([points, right answers]), and how many they played
  function weekScore(S, pid, w) {
    const x = (S.scores[pid] || {})[w] || { n: 0, best: [] };
    return { n: x.n, points: x.best.reduce((s, b) => s + b[0], 0), right: x.best.reduce((s, b) => s + b[1], 0) };
  }
  function addScore(S, pid, points, right) {
    const w = weekOf(S), mine = S.scores[pid] || (S.scores[pid] = {}), x = mine[w] || (mine[w] = { n: 0, best: [] });
    x.n++;
    x.best = [...x.best, [points, right]].sort((a, b) => b[0] - a[0] || b[1] - a[1]).slice(0, BEST);
    return { week: w + 1, best: BEST, total: weekScore(S, pid, w).points };
  }
  // Win rate first, then points, then right answers. If neither player showed up, both take the loss.
  function standings(L, S) {
    const rows = new Map(L.players.map(p => [p.id, { id: p.id, w: 0, l: 0, t: 0, points: 0, right: 0 }]));
    for (let w = 0; w < played(S); w++) {
      for (const [pid, r] of rows) { const x = weekScore(S, pid, w); r.points += x.points; r.right += x.right; }
      for (const [a, b] of S.rounds[w] || []) {
        const A = rows.get(a), B = rows.get(b); if (!A || !B) continue;
        const x = weekScore(S, a, w), y = weekScore(S, b, w), d = x.points - y.points || x.right - y.right;
        if (!x.n && !y.n) { A.l++; B.l++; } else if (d > 0) { A.w++; B.l++; } else if (d < 0) { B.w++; A.l++; } else { A.t++; B.t++; }
      }
    }
    const rate = r => (r.w + r.l + r.t ? (r.w + r.t / 2) / (r.w + r.l + r.t) : -1);
    return [...rows.values()].sort((x, y) => rate(y) - rate(x) || y.points - x.points || y.right - x.right);
  }

  /* ---- playing ---- */
  // Checks a player's league entry, then returns what a game needs to run it: make(tier) a question,
  // record(q, ok) an answer, finish({ points, right }) the battle. Returns { error } if they can't play.
  async function source(game, { code, token, subject } = {}) {
    const L = await ctx.leagues.get(code), me = L && ctx.leagues.byToken(L, token);
    if (!me) return { error: 'Open this game from your league page.' };
    const live = () => { const S = seasonOf(L, game); return S && !S.ended ? S : null; };
    ctx.leagues.tick(L);
    if (!live()) return { error: 'No season is running for this game right now.' };
    if (!L.settings.subjects.includes(subject) || !QB.SUBJECTS[subject]) return { error: 'Pick a subject on your league page first.' };
    const player = () => L.players.find(p => p.id === me.id && !p.gone);
    let tier = 'any', last = null;
    return {
      title: QB.SUBJECTS[subject].name,
      make(t) { const q = QB.make(subject, tier = t, last); last = q.cat; return q; },
      async record(q, ok) { const p = player(); if (p) { training.record(p, q, ok, tier); ctx.leagues.save(L); } },
      finish({ points, right }) {
        ctx.leagues.tick(L);
        const S = live(); if (!S || !player()) return null;
        const r = addScore(S, me.id, points, right);
        ctx.leagues.save(L); ctx.emitLeague(L);
        return r;
      },
    };
  }

  // What league members see. Mastery stays private: matchups use it, but nobody is shown another player's.
  function view(L, me) {
    if (!me) return [];
    return Object.entries(GAMES).map(([id, g]) => {
      const S = seasonOf(L, id), base = { id, ...g, best: BEST, maxWeeks: MAX_WEEKS, season: null };
      if (!S) return base;
      const w = Math.min(S.weeks, weekOf(S) + 1) - 1, score = pid => { const { n, points } = weekScore(S, pid, w); return { id: pid, n, points }; };
      const pairs = S.ended ? [] : (S.rounds[w] || []).map(([a, b]) => ({ a: score(a), b: score(b) }));
      return { ...base, season: { week: w + 1, weeks: S.weeks, endsAt: S.start + (w + 1) * WEEK, ended: S.ended, champion: S.champion, pairs, standings: standings(L, S) } };
    });
  }

  return { start, stop, tick, running, has, source, view };
};
