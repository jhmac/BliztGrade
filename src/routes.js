// League REST API. Players send their key in the X-Player-Token header, the commissioner in X-Admin-Token.
const crypto = require('crypto');
const { tok, clean, niceName, wrap, cleanAvatar } = require('./util');
const PROG = require('../public/progress.js');

const TEAM_IDS = ['ALA', 'ARK', 'AUB', 'FLA', 'UGA', 'UK', 'LSU', 'MSST', 'MIZ', 'OU', 'MISS', 'SCAR', 'TENN', 'TEX', 'TAMU', 'VAN', 'ILL', 'IU', 'IOWA', 'MD', 'MICH', 'MSU', 'MINN', 'NEB', 'NU', 'OSU', 'ORE', 'PSU', 'PUR', 'RUT', 'UCLA', 'USC', 'UW', 'WIS'];
const MAX_PLAYERS = 16;

module.exports = function routes(ctx) {
  const { app, store, leagues: lg, limits, QB } = ctx;
  const bad = ctx.bad;
  const nameErr = n => (!n ? 'Type a nickname' : !niceName(n) ? 'Please pick a different nickname' : null);

  // Load the league, and who is asking
  const load = (need) => wrap(async (req, res, next) => {
    const L = await lg.get(req.params.code); if (!L) return bad(res, 'No league with that code', 404);
    req.L = L; req.me = lg.byToken(L, ctx.tokenOf(req)); req.admin = (!!req.get('x-admin-token') && req.get('x-admin-token') === L.admin) || (!!L.owner && ctx.userOf(req) === L.owner);
    if (need === 'player' && !req.me) return bad(res, 'You are not in this league', 403);
    if (need === 'admin' && !req.admin) return bad(res, 'Only the commissioner can do that', 403);
    next();
  });
  const changed = L => { lg.save(L); ctx.emitLeague(L); };

  app.post('/api/league', wrap(async (req, res) => {
    // Only a signed-in commissioner can start a league
    if (ctx.authMode === 'off') return bad(res, 'Commissioner sign-in is not set up on this server yet.', 503);
    const owner = ctx.userOf(req);
    if (ctx.authMode === 'clerk' && !owner) return bad(res, 'Sign in with your email first. Only the commissioner needs an account.', 401);
    if (!limits.create(req.ip)) return bad(res, 'Too many new leagues from here. Try again later.', 429);
    const { name, player, team, settings = {}, av } = req.body || {};
    const nick = clean(player, 16), e = nameErr(nick); if (e) return bad(res, e);
    if (!TEAM_IDS.includes(team)) return bad(res, 'Pick a team');
    let code; do code = Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[crypto.randomInt(32)]).join(''); while (await store.get('league:' + code));
    const p = { id: tok(4), name: nick, team, token: tok(), av: cleanAvatar(av) };
    const L = await lg.create({
      code, name: clean(name, 30) || 'Friends League', created: Date.now(), admin: tok(), owner: owner || null, ownerPlayer: p.id, locked: false, players: [p], games: [], packs: [], packMeta: [],
      settings: { drives: settings.drives === 4 ? 4 : 2, clock: [15, 20, 25, 30].includes(settings.clock) ? settings.clock : 20, playoff: [2, 4, 8].includes(settings.playoff) ? settings.playoff : 4, subjects: ['math'] },
    });
    if (owner) { p.user = owner; await remember('owner:' + owner, L.code); await remember('user:' + owner, L.code); }
    res.json({ code: L.code, playerId: p.id, token: p.token, admin: L.admin });
  }));
  // Leagues a signed-in user created or plays in, so they come back on any device
  async function remember(key, code) { const c = ((await store.get(key)) || {}).codes || []; if (!c.includes(code)) { c.push(code); await store.set(key, { codes: c.slice(-60) }); } }
  app.get('/api/my-leagues', wrap(async (req, res) => {
    const uid = ctx.userOf(req); if (!uid) return bad(res, 'Sign in first', 401);
    const out = [], codes = [...new Set([...(((await store.get('owner:' + uid)) || {}).codes || []), ...(((await store.get('user:' + uid)) || {}).codes || [])])];
    for (const code of codes) {
      const L = await lg.get(code); if (!L) continue;
      const own = L.owner === uid, p = L.players.find(x => x.user === uid) || (own ? L.players.find(x => x.id === L.ownerPlayer) : null);
      if (!own && !p) continue;
      out.push({ code, name: L.name, role: own ? 'commissioner' : 'player', admin: own ? L.admin : null, playerId: p ? p.id : null, token: p ? p.token : null, team: p ? p.team : null, nick: p ? p.name : null, players: L.players.length, locked: !!L.locked, created: L.created, games: L.games.filter(g => g.kind !== 'exh').length, played: L.games.filter(g => g.kind !== 'exh' && ['final', 'forfeit', 'double'].includes(g.status)).length });
    }
    res.set('Cache-Control', 'no-store').json({ leagues: out });
  }));
  // A parent or player can delete what Blitz Grade keeps about their account.
  // Before a league has its schedule, the player is removed. After, they stay in past results as "Former player"
  // with a plain look, so other kids' standings still add up. Their account is unlinked from every league.
  app.post('/api/me/delete', wrap(async (req, res) => {
    const uid = ctx.userOf(req); if (!uid) return bad(res, 'Sign in first', 401);
    const codes = [...new Set([...(((await store.get('owner:' + uid)) || {}).codes || []), ...(((await store.get('user:' + uid)) || {}).codes || [])])];
    let removed = 0, anonymized = 0;
    for (const code of codes) {
      const L = await lg.get(code); if (!L) continue;
      for (const p of L.players.filter(x => x.user === uid || (L.owner === uid && x.id === L.ownerPlayer))) {
        const live = L.games.some(g => (g.a === p.id || g.b === p.id) && ctx.game.isLive(g.id));
        if (!L.locked && !live && !ctx.seasons.has(L) && p.id !== L.ownerPlayer) {
          L.players = L.players.filter(x => x !== p); L.games = L.games.filter(g => g.a !== p.id && g.b !== p.id); removed++;
        } else {
          p.name = 'Former player'; p.user = null; p.token = tok(); p.av = cleanAvatar({}); p.gone = true; delete p.cats; delete p.practice; delete p.learning; anonymized++;
        }
      }
      if (L.owner === uid) { L.owner = null; L.admin = tok(); }
      changed(L);
    }
    await store.del('owner:' + uid); await store.del('user:' + uid); await store.del('prog:' + uid);
    res.json({ ok: true, leagues: codes.length, removed, anonymized });
  }));
  // XP, level and study streak for the signed-in account. Local testing uses one shared "dev" account.
  const progUser = req => ctx.userOf(req) || (ctx.authMode === 'dev' ? 'dev' : null);
  app.get('/api/me/progress', wrap(async (req, res) => {
    const uid = progUser(req); if (!uid) return bad(res, 'Sign in first', 401);
    res.set('Cache-Control', 'no-store').json(ctx.progress.view(await ctx.progress.get(uid)));
  }));
  // A finished solo or practice game, reported by the device (league games are counted by the server)
  app.post('/api/me/progress', wrap(async (req, res) => {
    const uid = progUser(req); if (!uid) return bad(res, 'Sign in first', 401);
    if (!limits.progress(uid)) return bad(res, 'Slow down! Try again later.', 429);
    const b = req.body || {}, total = Math.max(0, Math.min(150, Math.floor(+b.total || 0))), right = Math.max(0, Math.min(total, Math.floor(+b.right || 0)));
    if (!total) return bad(res, 'No questions answered');
    const r = await ctx.progress.award(uid, { right, total, won: b.won === true, diff: b.diff, day: b.day });
    res.json({ gained: r.gained, levelUp: r.levelUp, ...ctx.progress.view(r.p) });
  }));
  app.post('/api/league/:code/join', load(), wrap(async (req, res) => {
    if (!limits.join(req.ip)) return bad(res, 'Too many tries. Wait a bit.', 429);
    const L = req.L, { player, team, av } = req.body || {};
    // Everyone has an account: joining needs a signed-in user, and the same account gets the same player back on any device
    const uid = ctx.userOf(req);
    if (ctx.authMode === 'off') return bad(res, 'Sign-in is not set up on this server yet.', 503);
    if (ctx.authMode === 'clerk' && !uid) return bad(res, 'Sign in first to join a league.', 401);
    const mine = uid && L.players.find(x => x.user === uid);
    if (mine) return res.json({ code: L.code, playerId: mine.id, token: mine.token, again: true });
    if (L.locked) return bad(res, 'This league already has its schedule, so it can\'t take new players.');
    if (L.players.length >= MAX_PLAYERS) return bad(res, `This league is full (${MAX_PLAYERS} players)`);
    const nick = clean(player, 16), e = nameErr(nick); if (e) return bad(res, e);
    if (!TEAM_IDS.includes(team)) return bad(res, 'Pick a team');
    if (L.players.some(p => p.team === team)) return bad(res, 'Someone already picked that team');
    if (L.players.some(p => p.name.toLowerCase() === nick.toLowerCase())) return bad(res, 'That nickname is taken in this league');
    const p = { id: tok(4), name: nick, team, token: tok(), av: cleanAvatar(av), user: uid || null };
    L.players.push(p); changed(L); if (uid) await remember('user:' + uid, L.code);
    res.json({ code: L.code, playerId: p.id, token: p.token });
  }));
  app.get('/api/league/:code', load(), (req, res) => {
    lg.tick(req.L);
    res.set('Cache-Control', 'no-store').json(lg.view(req.L, req.me, req.admin));
  });
  // Change your own nickname or avatar
  app.post('/api/league/:code/me', load('player'), (req, res) => {
    const L = req.L, p = req.me, b = req.body || {};
    if (b.name != null) {
      const nick = clean(b.name, 16), e = nameErr(nick); if (e) return bad(res, e);
      if (L.players.some(x => x !== p && x.name.toLowerCase() === nick.toLowerCase())) return bad(res, 'That nickname is taken in this league');
      p.name = nick;
    }
    if (b.av) p.av = cleanAvatar(b.av);
    changed(L); res.json({ ok: true });
  });

  /* ---- commissioner ---- */
  app.post('/api/league/:code/schedule', load('admin'), (req, res) => {
    const L = req.L;
    if (L.players.length < 2) return bad(res, 'Need at least 2 players');
    if (L.locked) return bad(res, 'There is already a schedule. Reset it first.');
    const e = lg.makeSchedule(L, req.body.slots, req.body.rounds, req.body.balanced === true); if (e) return bad(res, e);
    changed(L); res.json({ ok: true });
  });
  app.post('/api/league/:code/schedule/reset', load('admin'), (req, res) => {
    const e = lg.resetSchedule(req.L); if (e) return bad(res, e);
    changed(req.L); res.json({ ok: true });
  });
  app.post('/api/league/:code/game/:gid/time', load('admin'), (req, res) => {
    const g = req.L.games.find(x => x.id === req.params.gid);
    if (!g || g.status !== 'scheduled' || g.kind === 'exh' || ctx.game.isLive(g.id)) return bad(res, 'That game cannot be moved');
    if (!Number.isFinite(req.body.at)) return bad(res, 'Pick a date and time');
    g.at = req.body.at; changed(req.L); res.json({ ok: true });
  });
  // Weekly seasons for the other games (src/seasons.js)
  app.post('/api/league/:code/season/:game/:action(start|stop)', load('admin'), (req, res) => {
    const { game, action } = req.params;
    const e = action === 'start' ? ctx.seasons.start(req.L, game, (req.body || {}).weeks) : ctx.seasons.stop(req.L, game);
    if (e) return bad(res, e);
    changed(req.L); res.json({ ok: true });
  });
  app.post('/api/league/:code/settings', load('admin'), (req, res) => {
    const L = req.L, s = req.body.settings || {};
    if (s.name != null) L.name = clean(s.name, 30) || L.name;
    if (s.drives === 2 || s.drives === 4) L.settings.drives = s.drives;
    if (s.subjMode === 'random' || s.subjMode === 'pick') L.settings.subjMode = s.subjMode;
    if ([15, 20, 25, 30].includes(s.clock)) L.settings.clock = s.clock;
    if (PROG.DIFF[s.diff]) L.settings.diff = s.diff;
    if ([2, 4, 8].includes(s.playoff) && !L.games.some(g => g.stage != null)) { L.settings.playoff = s.playoff; if (L.locked) L.bracket = lg.bracketSize(L); }
    if (Array.isArray(s.subjects)) {
      const ok = s.subjects.filter(x => typeof x === 'string' && QB.SUBJECTS[x] && (ctx.STARTER.isBuiltIn(x) || L.packs.includes(x.slice(5))));
      if (ok.length) L.settings.subjects = [...new Set(ok)];
    }
    changed(L); res.json({ ok: true });
  });
  app.post('/api/league/:code/players/:pid/remove', load('admin'), (req, res) => {
    const L = req.L, p = L.players.find(x => x.id === req.params.pid);
    if (!p) return bad(res, 'No such player');
    if (L.locked) return bad(res, 'Reset the schedule before removing players');
    if (ctx.seasons.running(L)) return bad(res, 'End the season before removing players');
    if (p === L.players[0]) return bad(res, 'The commissioner can\'t be removed');
    L.players = L.players.filter(x => x !== p); L.games = L.games.filter(g => g.a !== p.id && g.b !== p.id);
    changed(L); res.json({ ok: true });
  });
  app.post('/api/league/:code/packs/remove', load('admin'), (req, res) => {
    const L = req.L, id = String(req.body.id || '');
    for (const p of L.players) if (p.learning) delete p.learning['pack:' + id];
    L.packs = L.packs.filter(x => x !== id); L.packMeta = L.packMeta.filter(x => x.id !== id);
    L.settings.subjects = L.settings.subjects.filter(x => x !== 'pack:' + id); if (!L.settings.subjects.length) L.settings.subjects = ['math'];
    changed(L); res.json({ ok: true });
  });

  /* ---- players ---- */
  const training = require('./training');
  app.post('/api/league/:code/drill', load('player'), (req,res) => {
    const {subject,mode,key,value} = req.body || {};
    const result = key ? training.answer(req.L,req.me,key,value)
      : training.issue(req.L,req.me,subject,mode,req.body.play);
    if (!result) return bad(res,'Round unavailable. Open the training center again.');
    if (key) lg.save(req.L);
    res.set('Cache-Control','no-store').json(result);
  });
  app.post('/api/league/:code/practice', load('player'), (req, res) => {
    const p = req.me; p.practice = p.practice || { games: 0 }; p.practice.games++;
    lg.addCats(p, req.body.cats); lg.save(req.L); res.json({ ok: true });
  });
  app.post('/api/league/:code/challenge', load('player'), (req, res) => {
    if (!limits.challenge(req.me.id)) return bad(res, 'Slow down! Try again in a minute.', 429);
    const [g, e] = lg.challenge(req.L, req.me.id, String(req.body.to || ''), req.body.minutes, req.body.subject); if (e) return bad(res, e);
    ctx.io.to('L:' + req.L.code).emit('challenge', { gid: g.id, from: g.a, to: g.b });
    changed(req.L); res.json({ gid: g.id });
  });
  app.post('/api/league/:code/challenge/:gid/:answer', load('player'), (req, res) => {
    const L = req.L, g = L.games.find(x => x.id === req.params.gid && x.kind === 'exh' && x.status === 'scheduled');
    if (!g || ![g.a, g.b].includes(req.me.id)) return bad(res, 'That challenge is gone');
    const ans = req.params.answer;
    if (ans === 'accept' && g.b === req.me.id && g.challenge === 'pending') { g.challenge = 'accepted'; g.at = Date.now(); ctx.io.to('L:' + L.code).emit('challenge-accepted', { gid: g.id, a: g.a, b: g.b }); }
    else if (ans === 'decline' || ans === 'cancel') { if (ctx.game.isLive(g.id)) return bad(res, 'That game already started'); L.games = L.games.filter(x => x !== g); const r = ctx.game.room(g.id); if (r) ctx.game.close(r, 'cancelled'); }
    else return bad(res, 'Bad answer');
    changed(L); res.json({ ok: true });
  });
};
