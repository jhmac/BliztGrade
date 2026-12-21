// Kingdom Riot on the server: practice battles against the bot over Socket.IO (namespace /lane).
// The server owns the clock, energy, units and towers, and checks every answer.
const crypto = require('crypto');
const RULES = require('../public/lane/rules.js');
const SIM = require('./lane-sim');
const { tok, limiter } = require('./util');

const MAX_MATCHES = 300;          // whole server, so a flood can't eat the CPU
const TICKET_MS = 5 * 60 * 1000;

module.exports = function lane(ctx) {
  const { app, io, QB, STARTER } = ctx;
  const matches = new Map();      // match id -> { m, sock, key, user, pausedAt }
  const tickets = new Map();      // ticket -> { user, until }
  const startLimit = limiter(30, 3600e3);

  // School mode: only the class's released assignments, named 'class:<assignment id>' (src/classroom.js gameSource)
  const school = !!ctx.classGames;
  const classId = id => { const m = typeof id === 'string' && id.match(/^class:([a-f0-9]{6,16})$/); return m ? m[1] : null; };
  // Which subjects a player can pick: the built-in list, plus any study pack they name by id
  const subjects = () => school ? [] : STARTER.LIST.filter(id => QB.SUBJECTS[id]).map(id => ({ id, name: QB.SUBJECTS[id].name }));
  async function subjectOk(id) {
    if (typeof id !== 'string') return false;
    if (STARTER.isBuiltIn(id)) return !!QB.SUBJECTS[id];
    const m = id.match(/^pack:([a-f0-9]{6,20})$/);
    if (!m) return false;
    await ctx.packs.load([m[1]]);
    return !!QB.SUBJECTS[id];
  }
  // Prefer questions that fit the slim answer bar; "put in order" ones only if that's all a pack has
  const makeQuestion = subject => (side, tier) => {
    let q = null;
    for (let i = 0; i < 8; i++) { q = QB.make(subject, tier, q && q.cat); if (q.kind !== 'ord') break; }
    return q;
  };

  /* ---- sign-in: the page trades its signed-in session for a short ticket the socket can use ---- */
  app.get('/api/lane/info', (req, res) => res.json({ name: RULES.GAME_NAME, subjects: subjects(), worlds: Object.keys(RULES.WORLDS).map(k => ({ id: k, name: RULES.WORLDS[k].name })), heroes: Object.keys(RULES.HEROES).map(k => ({ id: k, ...RULES.HEROES[k] })), bots: Object.keys(RULES.BOT).map(k => ({ id: k, name: RULES.BOT[k].name })) }));
  app.post('/api/lane/ticket', (req, res) => {
    let user = 'guest';
    if (ctx.authMode === 'clerk' || school) { user = ctx.userOf(req); if (!user) return ctx.bad(res, 'Sign in to play.', 401); }
    if (!startLimit(user === 'guest' ? 'ip:' + req.ip : user)) return ctx.bad(res, 'That\'s a lot of battles this hour. Take a break and try again soon.', 429);
    const t = tok(12); tickets.set(t, { user, until: Date.now() + TICKET_MS });
    res.json({ ticket: t });
  });
  setInterval(() => { const now = Date.now(); for (const [k, v] of tickets) if (v.until < now) tickets.delete(k); }, 60e3).unref();

  const nsp = io.of('/lane');
  const emitOut = (M) => {
    const m = M.m;
    if (M.src) track(M);
    for (const o of m.out) if (M.sock) M.sock.emit('lane:' + o.ev, o.data);
    m.out = [];
  };
  // Class games: remember which class question each prompt was, and send every graded answer to the readiness record
  function track(M) {
    for (const o of M.m.out) {
      if (o.side !== 'a') continue;
      if (o.ev === 'q') { const Q = M.m.p.a.q; if (Q && Q.q && Q.qid === o.data.qid) M.asked.set(Q.qid, Q.q); }
      else if (o.ev === 'result') {
        const q = M.asked.get(o.data.qid); M.asked.delete(o.data.qid);
        if (q && !o.data.timeout) M.src.record(q, o.data.ok).catch(e => console.error('lane record', e.message));
      }
    }
  }
  function end(id) { const M = matches.get(id); if (!M) return; matches.delete(id); if (M.sock) M.sock.data.match = null; }

  nsp.on('connection', sock => {
    sock.data.match = null;
    sock.on('lane:start', async (msg, ack) => {
      ack = typeof ack === 'function' ? ack : () => {};
      msg = msg && typeof msg === 'object' ? msg : {};
      const T = tickets.get(String(msg.ticket || ''));
      if (!T || T.until < Date.now()) return ack({ ok: false, err: 'Your sign-in ticket ran out. Refresh the page.' });
      tickets.delete(String(msg.ticket));
      if (matches.size >= MAX_MATCHES) return ack({ ok: false, err: 'The arena is full right now. Try again in a minute.' });
      let src = null;
      if (school) {
        // A school battle always studies one of the student's own open assignments
        if (!classId(msg.subject)) return ack({ ok: false, err: 'Open this game from your class page.' });
        try { src = await ctx.classGames.gameSource(T.user, classId(msg.subject), msg.tz); }
        catch (e) { return ack({ ok: false, err: e.status ? e.message : 'Could not load your class questions. Try again.' }); }
      }
      const subject = src ? null : (await subjectOk(msg.subject)) ? msg.subject : 'math';
      const level = RULES.BOT[msg.bot] ? msg.bot : 'normal';
      const scene = ['deploy', 'overtime', 'lowend', 'victory', 'review'].includes(msg.scene) ? msg.scene : null;
      if (sock.data.match) end(sock.data.match);
      const id = tok(8), key = tok(16);
      const m = SIM.createMatch({ id, scene, makeQuestion: src ? (side, tier) => src.make(tier) : makeQuestion(subject), sides: { a: { kind: 'human', name: 'You', deck: Array.isArray(msg.deck) ? msg.deck.slice(0, 8).map(String) : null, hero: String(msg.hero || '') }, b: { kind: 'bot', level } } });
      const M = { m, sock, key, user: T.user, subject, src, asked: new Map(), last: Date.now(), pausedAt: null };
      const subjectName = src ? src.title : QB.SUBJECTS[subject].name;
      matches.set(id, M); sock.data.match = id;
      ack({ ok: true, id, key, you: 'a', deck: m.p.a.deck, hero: m.p.a.hero, foeHero: m.p.b.hero, foe: m.p.b.name, subject: subjectName, rules: RULES.GAME_NAME });
      if (scene === 'review') {
        // A finished match with a few real missed questions, for checking the review screen
        for (let i = 0; i < 3; i++) { const q = m.makeQuestion('a', 'med'); const r = require('./answer').reveal(q); m.p.a.missed.push({ prompt: q.prompt, show: SIM.showOf(q), ...r }); }
        SIM.finish(m, 'b', 'castle'); emitOut(M); end(id);
      }
    });
    const mine = () => { const M = matches.get(sock.data.match); return M && M.sock === sock && !M.pausedAt ? M : null; };
    sock.on('lane:answer', msg => {
      const M = mine(); if (!M || !msg) return;
      const q = M.m.p.a.q; if (!q || !q.q) return;
      // Pass the question along so the answer is the right shape: an index, a sign, or an order list
      const ans = msg.ans === null || msg.ans === undefined ? null : msg.ans;
      if (ans !== null && !(Number.isInteger(ans) || ['<', '>', '='].includes(ans) || (Array.isArray(ans) && ans.length <= 8 && ans.every(Number.isInteger)))) return;
      SIM.answer(M.m, 'a', msg.qid, ans, +msg.ms || 0);
      emitOut(M);
    });
    sock.on('lane:deploy', (msg, ack) => {
      ack = typeof ack === 'function' ? ack : () => {};
      const M = mine(); if (!M || !msg) return ack({ ok: false, err: 'No battle' });
      const r = SIM.deploy(M.m, 'a', String(msg.unit), String(msg.lane));
      ack(r); emitOut(M);
    });
    sock.on('lane:power', (msg, ack) => {
      ack = typeof ack === 'function' ? ack : () => {};
      const M = mine(); if (!M) return ack({ ok: false });
      ack(SIM.usePower(M.m, 'a')); emitOut(M);
    });
    sock.on('lane:next', () => { const M = mine(); if (!M) return; SIM.closeWindow(M.m, 'a'); emitOut(M); });
    sock.on('lane:leave', () => { if (sock.data.match) end(sock.data.match); });
    // Lost Wi-Fi? The battle pauses for up to 30 seconds and picks up again when you're back.
    sock.on('lane:resume', (msg, ack) => {
      ack = typeof ack === 'function' ? ack : () => {};
      const M = msg && matches.get(String(msg.id));
      if (!M || !crypto.timingSafeEqual(Buffer.from(String(msg.key || '').padEnd(32).slice(0, 32)), Buffer.from(M.key))) return ack({ ok: false });
      if (M.sock && M.sock !== sock) M.sock.data.match = null;
      M.sock = sock; M.pausedAt = null; M.last = Date.now(); sock.data.match = M.m.id;
      ack({ ok: true, foe: M.m.p.b.name, subject: M.src ? M.src.title : QB.SUBJECTS[M.subject].name, q: M.m.p.a.q && M.m.p.a.q.q ? { qid: M.m.p.a.q.qid, lim: M.m.p.a.q.lim, left: M.m.p.a.q.lim - (M.m.time - M.m.p.a.q.at), q: QB.pub(M.m.p.a.q.q) } : null });
    });
    sock.on('disconnect', () => { const M = matches.get(sock.data.match); if (M && M.sock === sock) { M.sock = null; M.pausedAt = Date.now(); } });
  });

  // The question itself goes out with the 'q' message, in public form only (no answer)
  const pubOut = M => {
    for (const o of M.m.out) if (o.ev === 'q') { const Q = M.m.p[o.side].q; o.data.q = QB.pub(Q.q); }
  };

  // The heartbeat: 20 steps a second for every running battle
  const dt = 1000 / RULES.TICK_HZ;
  setInterval(() => {
    const now = Date.now();
    for (const [id, M] of matches) {
      if (M.pausedAt) { if (now - M.pausedAt > RULES.RECONNECT_SEC * 1000) end(id); continue; }
      try {
        SIM.step(M.m, dt);
        pubOut(M);
        emitOut(M);
        if (M.sock) M.sock.emit('lane:snap', SIM.snapshot(M.m, 'a'));
        SIM.flushEvents(M.m);
        if (M.m.over) end(id);
      } catch (e) { console.error('lane', e); end(id); }
    }
  }, dt).unref();

  return { count: () => matches.size };
};
