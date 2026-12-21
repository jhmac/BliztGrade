// Leagues: loading and saving, standings, schedule, playoffs, forfeits, and what clients see
const { tok } = require('./util');

const training = require('./training');
const NO_SHOW = 10 * 60 * 1000;       // 10 min after kickoff, a missing player forfeits
const CHALLENGE_TTL = 15 * 60 * 1000; // an exhibition challenge expires after 15 min
const STAGES = { 2: ['Championship'], 4: ['Semifinal', 'Championship'], 8: ['Quarterfinal', 'Semifinal', 'Championship'] };
const SEEDS = { 2: [[1, 2]], 4: [[1, 4], [2, 3]], 8: [[1, 8], [4, 5], [2, 7], [3, 6]] };
const done = g => ['final', 'forfeit', 'double'].includes(g.status);
const counts = g => g.kind === 'reg'; // only regular-season games count in the standings

module.exports = function leagues(ctx) {
  const { store, QB } = ctx;
  const cache = new Map(), loading = new Map(), timers = new Map();

  // One copy of each league in memory, even if several requests load it at once
  async function get(code) {
    code = String(code || '').toUpperCase();
    if (!/^[A-Z0-9]{4,6}$/.test(code)) return null;
    if (cache.has(code)) return cache.get(code);
    if (loading.has(code)) return loading.get(code);
    const p = (async () => {
      const L = await store.get('league:' + code);
      if (L) { migrate(L); cache.set(code, L); await ctx.packs.load(L.packs); }
      return L;
    })().finally(() => loading.delete(code));
    loading.set(code, p);
    return p;
  }
  // Bring leagues saved by older versions up to date
  function migrate(L) {
    L.settings = Object.assign({ drives: 2, clock: 20, subjects: ['math'], playoff: 4, subjMode: 'random' }, L.settings || {});
    L.games = L.games || []; L.packs = L.packs || []; L.packMeta = L.packMeta || [];
    for (const p of L.players) p.av = p.av || { skin: 0, num: 7, visor: 'none', cleat: '#1a1a1a', sleeve: 'skin', celebrate: 'jump' };
    const semis = L.games.filter(g => g.kind === 'semi' && g.stage == null), fin = L.games.find(g => g.kind === 'final' && g.stage == null);
    if (semis.length || fin) {
      L.bracket = L.bracket || (semis.length ? 4 : 2);
      semis.forEach((g, i) => { g.stage = 0; g.slot = i; });
      if (fin) { fin.stage = semis.length ? 1 : 0; fin.slot = 0; }
    }
  }
  function save(L) {
    clearTimeout(timers.get(L.code));
    timers.set(L.code, setTimeout(() => { timers.delete(L.code); store.set('league:' + L.code, L).catch(e => console.error('save failed', L.code, e.message)); }, 200));
  }
  async function flushAll() {
    for (const [code, t] of timers) { clearTimeout(t); timers.delete(code); const L = cache.get(code); if (L) await store.set('league:' + code, L).catch(() => {}); }
  }
  async function create(L) { migrate(L); cache.set(L.code, L); await store.set('league:' + L.code, L); return L; }
  const all = () => cache.values();
  const byToken = (L, token) => (token ? L.players.find(p => p.token === token) || null : null);

  /* ---- standings: win %, then head-to-head, then point difference ---- */
  function standings(L) {
    const s = Object.fromEntries(L.players.map(p => [p.id, { id: p.id, w: 0, l: 0, pf: 0, pa: 0, streak: '', res: [] }]));
    const h2h = {};
    const games = L.games.filter(g => counts(g) && done(g) && s[g.a] && s[g.b]).sort((x, y) => x.at - y.at);
    for (const g of games) {
      if (g.status === 'double') { s[g.a].l++; s[g.b].l++; s[g.a].res.push('L'); s[g.b].res.push('L'); continue; }
      const w = g.w, l = w === g.a ? g.b : g.a;
      s[w].w++; s[l].l++; s[w].res.push('W'); s[l].res.push('L'); h2h[w + l] = (h2h[w + l] || 0) + 1;
      if (g.status === 'final') { s[g.a].pf += g.sa; s[g.a].pa += g.sb; s[g.b].pf += g.sb; s[g.b].pa += g.sa; }
    }
    const rows = Object.values(s).map(r => {
      const gp = r.w + r.l; let n = 0; const last = r.res[r.res.length - 1];
      for (let i = r.res.length - 1; i >= 0 && r.res[i] === last; i--) n++;
      return { id: r.id, w: r.w, l: r.l, pf: r.pf, pa: r.pa, gp, pct: gp ? r.w / gp : 0.5, streak: last ? last + n : '' };
    });
    const name = id => (L.players.find(p => p.id === id) || {}).name || '';
    return rows.sort((x, y) => y.pct - x.pct || y.w - x.w || (h2h[y.id + x.id] || 0) - (h2h[x.id + y.id] || 0) || (y.pf - y.pa) - (x.pf - x.pa) || y.pf - x.pf || name(x.id).localeCompare(name(y.id)));
  }

  /* ---- schedule ---- */
  function roundRobin(ids) {
    const t = [...ids]; if (t.length % 2) t.push(null);
    const n = t.length, rounds = [];
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; if (a && b) pairs.push(r % 2 ? [b, a] : [a, b]); }
      rounds.push(pairs); t.splice(1, 0, t.pop());
    }
    return rounds;
  }
  function bracketSize(L) {
    const n = L.players.length, want = L.settings.playoff || 4;
    for (const x of [8, 4, 2]) if (x <= n && x <= want) return x;
    return n >= 2 ? 2 : 0;
  }
  // slots = kickoff times: one per round, then one per playoff stage
  function makeSchedule(L, slots, rounds, balanced=false) {
    const rr = roundRobin(L.players.map(p => p.id)), R = Math.max(1, Math.min(rr.length, +rounds || rr.length));
    const need = R + STAGES[bracketSize(L) || 2].length;
    if (!Array.isArray(slots) || slots.length < need || slots.some(x => !Number.isFinite(x))) return `Need ${need} game times`;
    L.games = L.games.filter(g => g.kind === 'exh' && g.status === 'scheduled');
    L.balanced = balanced;
    L.pairedThrough = 0;
    rr.slice(0, R).forEach((pairs, r) => (balanced ? training.pair(L,r,L.games.filter(counts)) : pairs).forEach(([a, b]) => L.games.push({ id: tok(6), round: `Week ${r + 1}`, kind: 'reg', a, b, at: slots[r], status: 'scheduled' })));
    L.playoffSlots = slots.slice(R); L.bracket = bracketSize(L); L.locked = true; L.champion = null;
    save(L); return null;
  }
  function resetSchedule(L) {
    if (L.games.some(g => g.kind !== 'exh' && (done(g) || ctx.game.isLive(g.id)))) return 'Games have already been played';
    L.games = L.games.filter(g => g.kind === 'exh'); L.locked = false; L.bracket = null; L.playoffSlots = []; L.champion = null;
    save(L); return null;
  }

  /* ---- playoffs: top 2, 4 or 8, seeded by the standings ---- */
  function maybePlayoffs(L) {
    if (!L.locked || L.champion) return false;
    const reg = L.games.filter(counts);
    if (!reg.length) return false;
    if (!reg.every(done)) {
      if (!L.balanced) return false;
      const weeks = [...new Set(reg.map(g=>g.round))];
      const next = weeks.findIndex(w=>reg.some(g=>g.round===w && !done(g)));
      if (next<=L.pairedThrough) return false;
      L.pairedThrough = next;
      const games = reg.filter(g=>g.round===weeks[next]);
      // Never move an individually rescheduled game, an open lobby or an occupied room.
      if (games.every(g=>!done(g) && !ctx.game.room(g.id) && g.at===games[0].at && g.at>Date.now()+30*60e3)) {
        const pairs = training.pair(L,next,reg.filter(g=>weeks.indexOf(g.round)<next));
        games.forEach((g,i)=>{ [g.a,g.b] = pairs[i]; });
      }
      return true;
    }
    if (!L.bracket) L.bracket = bracketSize(L);
    const S = L.bracket, names = STAGES[S], po = L.games.filter(g => g.stage != null);
    const lastAt = Math.max(...L.games.map(g => g.at));
    const at = i => (L.playoffSlots && L.playoffSlots[i]) || lastAt + (i + 1) * 864e5;
    const mk = (stage, slot, a, b, sa, sb) => {
      if (sb < sa) [a, b, sa, sb] = [b, a, sb, sa]; // better seed is the home team
      return { id: tok(6), round: names[stage], kind: stage === names.length - 1 ? 'final' : stage === names.length - 2 ? 'semi' : 'qf', stage, slot, a, b, seedA: sa, seedB: sb, at: at(stage), status: 'scheduled' };
    };
    const advance = g => (g.status === 'double' ? [g.a, g.seedA] : g.w === g.a ? [g.a, g.seedA] : [g.b, g.seedB]);
    let changed = false;
    if (!po.length) {
      const st = standings(L);
      SEEDS[S].forEach(([x, y], slot) => L.games.push(mk(0, slot, st[x - 1].id, st[y - 1].id, x, y)));
      changed = true;
    } else {
      for (let stage = 0; stage < names.length; stage++) {
        const gs = po.filter(g => g.stage === stage).sort((a, b) => a.slot - b.slot);
        if (!gs.length || !gs.every(done)) break;
        if (stage === names.length - 1) { L.champion = advance(gs[0])[0]; changed = true; break; }
        if (po.some(g => g.stage === stage + 1)) continue;
        for (let i = 0; i < gs.length; i += 2) { const [a, sa] = advance(gs[i]), [b, sb] = advance(gs[i + 1]); L.games.push(mk(stage + 1, i / 2, a, b, sa, sb)); }
        changed = true; break;
      }
    }
    if (changed) save(L);
    return changed;
  }

  /* ---- no-shows and expired challenges ---- */
  function tick(L) {
    const now = Date.now(); let changed = false;
    for (const g of [...L.games]) {
      if (g.status !== 'scheduled' || ctx.game.isLive(g.id)) continue;
      const room = ctx.game.room(g.id);
      if (g.kind === 'exh') {
        if (now > g.at + CHALLENGE_TTL) { L.games.splice(L.games.indexOf(g), 1); changed = true; if (room) ctx.game.close(room, 'expired'); }
        continue;
      }
      if (now <= g.at + NO_SHOW) continue;
      const on = room ? ['a', 'b'].filter(x => room.sock[x]) : [];
      if (on.length === 2) { ctx.game.start(room); continue; } // both here, someone never tapped Ready
      const seen = room ? [...room.seen] : [];
      if (on.length === 1) { g.status = 'forfeit'; g.w = g[on[0]]; }
      else if (seen.length === 1) { g.status = 'forfeit'; g.w = seen[0]; }
      else g.status = 'double';
      changed = true;
      if (room) ctx.game.close(room, 'forfeit');
    }
    if (maybePlayoffs(L)) changed = true;
    if (changed) { save(L); ctx.emitLeague(L); }
    return changed;
  }

  /* ---- exhibition challenges (don't count) ---- */
  function challenge(L, from, to, minutes=15, subject=L.settings.subjects[0]) {
    if (from === to || !L.players.some(p => p.id === to)) return [null, 'Pick another player'];
    if (!Number.isInteger(minutes) || minutes<1 || minutes>60) return [null,'Choose 1 to 60 minutes'];
    if (!L.settings.subjects.includes(subject) || !QB.SUBJECTS[subject]) return [null,'Choose an active subject'];
    if (!ctx.online(L.code).has(to)) return [null,'That player is offline'];
    const busy = L.games.find(g => (g.kind === 'exh' || ctx.game.isLive(g.id)) && g.status === 'scheduled' && [g.a, g.b].some(x => x === from || x === to));
    if (busy) return [null, 'One of you already has a challenge waiting'];
    const g = { id: tok(6), round: 'Study challenge', minutes, subject, kind: 'exh', a: from, b: to, at: Date.now(), status: 'scheduled', challenge: 'pending' };
    L.games.push(g); save(L); return [g, null];
  }

  function addCats(p, cats) {
    p.cats = p.cats || {};
    for (const [k, v] of Object.entries(cats || {})) {
      if (!QB.CAT[k] || !Array.isArray(v)) continue;
      const c = p.cats[k] || (p.cats[k] = [0, 0]);
      c[0] += Math.max(0, Math.min(500, +v[0] || 0)); c[1] += Math.max(0, Math.min(500, +v[1] || 0));
    }
  }

  // The account behind a league player, if there is one. The commissioner's player may only be linked through the league.
  const accountOf = (L, p) => p.user || (p.id === L.ownerPlayer && L.owner) || null;
  // Codes of every league an account created or plays in
  async function codesOf(uid) {
    const lists = await Promise.all(['owner:', 'user:'].map(k => store.get(k + uid)));
    return [...new Set(lists.flatMap(x => (x && x.codes) || []))];
  }

  // What a client sees: never tokens or the commissioner key.
  // progress is the viewer's own XP and level; levels is { player id: level } (see src/progress.js)
  function view(L, me, isAdmin, { progress = null, levels = {} } = {}) {
    const online = ctx.online(L.code);
    return {
      code: L.code, name: L.name, created: L.created, settings: L.settings, locked: !!L.locked, champion: L.champion || null,
      training: me ? training.report(L,me) : [], progress, balanced: !!(L.locked && L.balanced),
      bracket: L.bracket || bracketSize(L),
      players: L.players.map(p => ({ id: p.id, name: p.name, team: p.team, av: p.av,
        level: me && online.has(p.id) ? levels[p.id] : undefined,
        cats: p===me ? p.cats || {} : {}, practice: p===me ? p.practice || { games: 0 } : {}, online: online.has(p.id) })),
      games: L.games.map(g => {
        const live = ctx.game.liveInfo(g.id);
        return { id: g.id, round: g.round, minutes:g.minutes, subject:g.subject, kind: g.kind, stage: g.stage, slot: g.slot, a: g.a, b: g.b, at: g.at, seedA: g.seedA, seedB: g.seedB, status: live ? 'live' : g.status, sa: g.sa, sb: g.sb, w: g.w, recap: g.recap || null, challenge: g.challenge || null, live };
      }),
      packs: L.packMeta, standings: standings(L), me: me ? me.id : null, isAdmin: !!isAdmin, now: Date.now(),
    };
  }

  return { get, create, save, flushAll, all, byToken, standings, makeSchedule, resetSchedule, maybePlayoffs, tick, challenge, addCats, accountOf, codesOf, view, bracketSize, done, NO_SHOW, STAGES };
};
