// Live head-to-head games. The server picks each question and decides each play.
const training = require('./training');
const QB = require('../public/questions.js');
const RULES = require('../public/rules.js');
const PLAYS = require('../public/plays.js');
const PROG = require('../public/progress.js');

const OPEN_EARLY = 30 * 60 * 1000;  // a game's lobby opens 30 min before kickoff
const DROP_LIMIT = 5 * 60 * 1000;   // gone 5 min during a live game = forfeit
const HUT = 700;                    // clients show the question, then start the clock 0.7 s later
const LAG = 1500;                   // network allowance when checking a reported answer time
const EMOTES = 6;                   // preset quick-chat lines, defined in the client
const R = QB.R, other = s => (s === 'a' ? 'b' : 'a');
const blankStats = () => ({ r: 0, t: 0, c: 0, ms: 0, td: 0, pen: 0, streak: 0, best: 0, cats: {} });

module.exports = function game(ctx) {
  const { io } = ctx;
  const rooms = new Map();          // gameId -> room
  const bySock = new Map();         // socket id -> { r, side, spec }

  const room = id => rooms.get(id) || null;
  const isLive = id => !!(rooms.get(id) && rooms.get(id).st);
  const liveInfo = id => { const r = rooms.get(id); return r && r.st ? { score: r.st.score, off: r.st.off, drive: r.st.drive, paused: !!r.paused, watchers: r.spec.size } : null; };
  function roomFor(L, g) {
    let r = rooms.get(g.id);
    if (!r) { r = { L, g, pick: { a: null, b: null }, sock: { a: null, b: null }, ready: { a: false, b: false }, seen: new Set(), away: { a: null, b: null }, spec: new Set(), st: null, timer: null, paused: false }; rooms.set(g.id, r); }
    return r;
  }
  const clockFor = (g, base) => (g.kind === 'final' ? Math.max(10, base - 8) : g.kind === 'semi' ? Math.max(12, base - 5) : g.kind === 'qf' ? Math.max(12, base - 3) : base);
  const toPlayers = r => io.to([r.sock.a, r.sock.b].filter(Boolean));
  const presence = r => io.to(r.g.id).emit('presence', { a: !!r.sock.a, b: !!r.sock.b, ready: r.ready, watchers: r.spec.size, paused: r.paused, pick: r.pick });
  const subsOf = L => (L.settings.subjects || ['math']).filter(x => QB.SUBJECTS[x]);
  // Which subject this play uses: a random turned-on subject, or in 'pick' mode player A's pick for the 1st half and B's for the 2nd
  function halfInfo(r) {
    const s = r.st; if (!s || r.g.subject || r.L.settings.subjMode !== 'pick') return null;
    const half = s.ot ? 2 : (s.drive.a + s.drive.b <= s.drives ? 0 : 1);
    const subj = half === 2 ? null : s.halfSubj[half];
    return { half, subj, name: subj ? (QB.SUBJECTS[subj] || {}).name || 'Math' : 'Both picks', by: half === 2 ? null : (half === 0 ? 'a' : 'b') };
  }
  const pubState = r => {
    const s = r.st; if (!s) return null;
    return { remaining:s.until ? Math.max(0,s.until-Date.now()) : null, bombRun: s.bombRun || 0, runRun: s.runRun || 0, off: s.off, y: s.y, down: s.down, fd: s.fd, score: s.score, drive: s.drive, drives: s.drives, ot: s.ot, phase: s.phase, toss: s.toss || null, halfDone: !!s.halfDone, blitz: s.blitz, clock: s.clock, qid: s.qid, play: s.play, paused: r.paused, half: halfInfo(r) };
  };
  const emitState = r => io.to(r.g.id).emit('state', pubState(r));
  const liveScore = r => io.to('L:' + r.L.code).emit('live', { gid: r.g.id, score: r.st.score, off: r.st.off });
  const later = (r, ms, fn) => { clearTimeout(r.timer); r.timer = setTimeout(() => { if (!r.paused) fn(); }, ms); };

  /* ---- the game ---- */
  function start(r) {
    if (r.st || r.g.status !== 'scheduled') return;
    const base = r.L.settings.clock || 20;
    r.st = { off: 'a', y: 25, down: 1, fd: 35, score: { a: 0, b: 0 }, drive: { a: 0, b: 0 }, drives: r.L.settings.drives || 2, ot: 0, phase: 'call', blitz: false, play: null, q: null, qid: 0, ans: {}, plays: 0, total: 0, clock: PROG.clockFor(clockFor(r.g, base), r.L.settings.diff), stats: { a: blankStats(), b: blankStats() }, big: null, last: null };
    if (r.g.minutes) {
      const s=r.st;
      s.until=Date.now()+r.g.minutes*60000;
      // Levels at kickoff decide who earns the underdog bonus. They load long before the game ends.
      ctx.progress.levels(r.L,r.L.players.filter(p=>[r.g.a,r.g.b].includes(p.id)))
        .then(levels=>{s.levels=levels}).catch(e=>console.error('progress',e.message));
      // Allow the last question to finish. Never start another after the deadline.
      r.deadline=setTimeout(()=>{
        if (r.st===s && (r.paused || s.phase!=='q')) finish(r);
      }, r.g.minutes*60000);
    }
    const subs = subsOf(r.L), fallback = () => QB.pick(subs.length ? subs : ['math']);
    r.st.halfSubj = [subs.includes(r.pick.a) ? r.pick.a : fallback(), subs.includes(r.pick.b) ? r.pick.b : fallback()];
    ctx.emitLeague(r.L);
    // Coin toss: the winner either takes the ball or defers. Either way the home player receives the opening kickoff.
    const won = Math.random() < 0.5 ? 'a' : 'b';
    r.st.toss = { won, call: Math.random() < 0.5 ? 'heads' : 'tails', choice: won === 'a' ? 'receive' : 'defer' };
    r.st.phase = 'toss'; r.st.off = 'a'; emitState(r);
    later(r, 6500, () => kickoff(r));
  }
  // Opening kickoff: both players get a warm-up question. The returner (offense) vs the coverage team (defense).
  function kickoff(r) { const s = r.st; if (!s) return; s.off = 'a'; s.play = 'kr'; s.y = 25; s.down = 1; s.fd = 35; ask(r, 'easy'); }
  function startDrive(r, team, y) {
    const s = r.st; s.off = team; s.y = y; s.down = 1; s.fd = Math.min(100, y + 10); s.drive[team]++; s.plays = 0; s.bombRun = 0; s.runRun = 0; s.pa = 0;
    callPhase(r);
  }
  function halftime(r, team, y) {
    const s = r.st; s.halfDone = true; s.phase = 'half'; s.acks = new Set(); s.next = () => startDrive(r, team, y);
    const box = x => ({ r: x.r, t: x.t, td: x.td, pen: x.pen });
    emitState(r); io.to(r.g.id).emit('half', { score: s.score, a: box(s.stats.a), b: box(s.stats.b) });
    later(r, 25000, () => advance(r));
  }
  function callPhase(r) { const s = r.st; s.phase = 'call'; s.play = null; s.blitz = false; emitState(r); later(r, 30000, () => onCall(r, s.off, 'pass')); }
  function patPhase(r) { const s = r.st; s.phase = 'pat'; s.play = null; emitState(r); later(r, 30000, () => onPat(r, s.off, 'kick')); }
  function onCall(r, side, play) {
    const s = r.st; if (!s || r.paused || s.phase !== 'call' || side !== s.off) return;
    const four = s.down === 4;
    // A named play from the playbook runs on its base play (run, pass or bomb)
    s.call = PLAYS.get(play) ? play : null; if (s.call) play = PLAYS.baseOf(play);
    if (play === 'punt' && four) return punt(r);
    if (play === 'fg' && !(four && s.y >= 60)) play = 'pass';
    if (!['run', 'pass', 'bomb', 'fg'].includes(play)) play = 'pass';
    // Mixing plays matters: repeated deep bombs face a defense playing deep; runs set up play-action
    if (play !== 'fg') { s.pa = play === 'run' ? 0 : s.runRun || 0; s.runRun = play === 'run' ? (s.runRun || 0) + 1 : 0; s.bombRun = play === 'bomb' ? (s.bombRun || 0) + 1 : 0; }
    s.play = play; ask(r, { run: 'easy', pass: 'med', bomb: 'hard', fg: 'med' }[play]);
  }
  function onPat(r, side, choice) {
    const s = r.st; if (!s || r.paused || s.phase !== 'pat' || side !== s.off) return;
    s.play = choice === 'two' ? 'two' : 'kick'; ask(r, s.play === 'two' ? 'hard' : 'easy');
  }
  function ask(r, tier) {
    const s = r.st, subs = subsOf(r.L), h = halfInfo(r);
    if (s.until && Date.now()>=s.until) return finish(r);
    const subj = r.g.subject || (h ? (h.subj || QB.pick(s.halfSubj)) : QB.pick(subs.length ? subs : ['math']));
    const q = QB.make(subj, PROG.tierFor(tier, r.L.settings.diff), s.lastCat); // the league's question level
    s.tier = tier; s.lastCat = q.cat; s.q = q; s.qid++; s.ans = {}; s.phase = 'q';
    s.lim = Math.max(6, s.clock - (s.play === 'bomb' ? 3 * Math.max(0, (s.bombRun || 1) - 1) : 0)) * (q.kind === 'ord' ? 2 : 1); s.qAt = Date.now();
    // Only the two players get the question now; watchers see it with the result, so nobody can feed answers
    toPlayers(r).emit('question', { qid: s.qid, q: QB.pub(q), lim: s.lim, hut: HUT, play: s.play, call: s.call && ['run', 'pass', 'bomb'].includes(s.play) ? PLAYS.get(s.call).n : null, blitz: s.blitz, off: s.off, cut: s.play === 'bomb' ? (s.pa >= 2 ? RULES.DEEP_PA : RULES.DEEP) : null });
    io.to([...r.spec]).emit('spec-q', { qid: s.qid, cat: QB.CAT[q.cat] || 'Study', play: s.play, blitz: s.blitz, off: s.off, lim: s.lim });
    later(r, s.lim * 1000 + HUT + LAG + 2000, () => resolve(r));
  }
  function onAnswer(r, side, m) {
    const s = r.st; if (!s || r.paused || s.phase !== 'q' || !m || m.qid !== s.qid || s.ans[side]) return;
    const limMs = s.lim * 1000, serverMs = Date.now() - s.qAt - HUT;
    // Trust the device's own timer (fair on slow Wi-Fi), but never more than the network can explain
    const ms = Math.round(Math.max(0, Math.min(limMs, Math.max(+m.ms || 0, serverMs - LAG))));
    s.ans[side] = { ok: m.ans != null && QB.check(s.q, m.ans), ms, none: m.ans == null };
    io.to(r.g.id).emit('answered', { side });
    if (s.ans.a && s.ans.b) resolve(r);
  }
  function tally(st, A, cat) {
    st.t++; const c = st.cats[cat] || (st.cats[cat] = [0, 0]); c[1]++;
    if (A.ok) { st.r++; st.c++; st.ms += A.ms; c[0]++; st.streak++; st.best = Math.max(st.best, st.streak); } else st.streak = 0;
  }
  // The heart of it: who was right, and by how much time
  function resolve(r) {
    const s = r.st; if (!s || s.phase !== 'q') return; clearTimeout(r.timer); s.phase = 'result';
    const lim = s.lim * 1000, off = s.off, def = other(off), none = { ok: false, ms: lim, none: true };
    const O = s.ans[off] || none, D = s.ans[def] || none;
    if (r.g.kind !== 'exh' || s.until) {
      for (const side of ['a','b']) {
        const player = r.L.players.find(p=>p.id===r.g[side]);
        if (player) training.record(player,s.q,!!s.ans[side]?.ok,s.tier);
      }
      ctx.leagues.save(r.L);
    }
    tally(s.stats[off], O, s.q.cat); tally(s.stats[def], D, s.q.cat);
    const gap = (D.ms - O.ms) / 1000; // > 0: offense was faster
    const lvl = g => (g < 1 ? 'sm' : g <= 3 ? 'med' : 'big');
    let kind = 'none', gain = 0, win = null, size = null, next;
    const play = s.play, bl = s.blitz;
    const res = { play, blitz: bl, off, a: s.ans.a || none, b: s.ans.b || none, gap: Math.round(Math.abs(gap) * 10) / 10 };
    if (O.ok && !D.ok) { win = 'off'; size = 'big'; } else if (!O.ok && D.ok) { win = 'def'; size = 'big'; }
    else if (O.ok && D.ok) { win = gap >= 0 ? 'off' : 'def'; size = lvl(Math.abs(gap)); }
    const fO = O.none ? 1 : O.ms / lim, fD = D.none ? 1 : D.ms / lim;
    const flag = key => { const e = RULES.enforce(key, s.y, s.fd, s.down); e.by = RULES.PEN[key].on === 'off' ? off : def; return e; };
    let pen = null;
    if (play === 'kr') {
      // Opening kickoff return: the returner's answer against the coverage team's
      const T = { off: { big: [38, 50], med: [30, 37], sm: [26, 30] }, def: { sm: [20, 25], med: [14, 19], big: [8, 13] } };
      let spotY = win ? R(...T[win][size]) : 25; kind = win ? 'kr' : 'touchback';
      if (win === 'off' && size === 'big' && fO < 0.15 && Math.random() < 0.15) kind = 'krtd';
      else if (!O.ok && !O.none && fO < RULES.RUSH && kind !== 'touchback') { pen = { key: 'ibb', n: RULES.PEN.ibb.n, on: 'off', sig: 'push', why: RULES.PEN.ibb.why, yds: -Math.min(10, Math.floor(spotY / 2)), by: off }; spotY += pen.yds; }
      if (kind === 'krtd') { s.score[off] += 6; s.stats[off].td++; s.drive[off]++; s.y = 100; gain = 100; next = () => patPhase(r); }
      else { gain = spotY; s.y = spotY; next = () => startDrive(r, off, spotY); }
      if (kind === 'krtd' || (win === 'off' && size === 'big')) { const sc = kind === 'krtd' ? 150 : spotY; if (!s.big || sc > s.big.score) s.big = { score: sc, who: r.g[off], text: kind === 'krtd' ? 'kickoff return touchdown' : `kickoff return to the ${spotY > 50 ? 'opponent ' + (100 - spotY) : spotY}` }; }
    } else if (play === 'fg') {
      // A rushed wrong answer or no answer on a field goal try: false start or delay, 5 yards back, kick again
      if (O.none || (!O.ok && fO < RULES.RUSH)) { pen = flag(O.none ? 'delay' : 'falseStart'); s.y = pen.y; kind = 'pen'; next = () => { s.phase = 'q'; s.play = 'fg'; ask(r, 'med'); }; }
      else {
        const good = O.ok && !(win === 'def' && size !== 'sm');
        if (good) { s.score[off] += 3; kind = 'fg'; } else kind = D.ok && O.ok ? 'blocked' : 'fgmiss';
        next = () => nextDrive(r, def, good ? 25 : Math.max(20, 100 - s.y));
      }
    } else if (play === 'kick' || play === 'two') {
      const pts = play === 'kick' ? 1 : 2, good = O.ok && !(win === 'def' && (play === 'two' || size !== 'sm'));
      if (good) s.score[off] += pts; kind = good ? 'pat' : 'patmiss'; gain = pts;
      next = () => nextDrive(r, def, 25);
    } else {
      if (win === 'off') {
        const T = { sm: { run: [2, 3], pass: [5, 8], bomb: [10, 16] }, med: { run: [4, 7], pass: [10, 16], bomb: [24, 34] }, big: { run: [9, 13], pass: [18, 26], bomb: [40, 55] } };
        gain = R(...T[size][play]); if (bl) gain = Math.round(gain * 1.5); kind = 'gain';
        const adj = PLAYS.adjust(s.call, gain, { y: s.y, toGo: s.fd - s.y, blitz: bl }); gain = adj.gain; if (adj.note) res.callNote = adj.note;
        if (play === 'pass' && s.pa >= 1) { gain += 4; res.pa = 'Play-action +4'; }
        if (play === 'bomb' && s.pa >= 2) { gain += 8; res.pa = 'Defense crept up +8'; }
        // A deep ball needs a fast answer: right but slow is broken up
        if (play === 'bomb' && fO > (s.pa >= 2 ? RULES.DEEP_PA : RULES.DEEP)) { kind = 'inc'; gain = 0; res.broken = Math.round(lim * (s.pa >= 2 ? RULES.DEEP_PA : RULES.DEEP) / 100) / 10; res.pa = null; }
      } else if (win === 'def') {
        if (size === 'sm') { kind = play === 'run' ? 'stuff' : 'inc'; gain = play === 'run' ? -R(0, 1) : 0; }
        else if (size === 'med') { kind = play === 'run' ? 'stuff' : 'sack'; gain = -(play === 'run' ? R(2, 4) : R(4, 7)); }
        else if (play === 'bomb') kind = 'int';
        else { kind = play === 'run' ? 'stuff' : 'sack'; gain = -(play === 'run' ? R(3, 5) : R(7, 10)); }
        if (bl && gain < 0) gain = Math.round(gain * 1.5);
      } else { kind = play === 'run' ? 'stuff' : 'inc'; gain = 0; }
      // Flags, decided by who was wrong and how fast
      const preO = O.none ? 'delay' : (!O.ok && fO < RULES.RUSH ? 'falseStart' : null);
      const preD = !D.none && !D.ok && fD < RULES.RUSH ? 'offside' : null;
      if (preO && preD) { pen = { key: 'offset', n: 'Offsetting penalties', sig: 'offset', offsetting: true, yds: 0, y: s.y, fd: s.fd, down: s.down, why: 'Both players guessed too fast. Nobody gains: replay the down.' }; kind = 'pen'; gain = 0; }
      else if (preO) { pen = flag(preO); kind = 'pen'; gain = 0; }
      else if (preD) {
        // Offside gives the offense a free play: keep the play if it beat 5 yards, otherwise take the flag
        if ((kind === 'gain' && gain >= 5)) pen = Object.assign(flag('offside'), { declined: true });
        else { pen = flag('offside'); kind = 'pen'; gain = 0; }
      } else if (win === 'def' && size !== 'sm' && kind !== 'int' && Math.random() < 0.3) { pen = flag(play === 'run' ? 'holdO' : play === 'bomb' ? 'opi' : 'grounding'); kind = 'pen'; gain = 0; }
      else if (!O.ok && !D.ok && !O.none && !D.none && play !== 'run' && Math.random() < 0.4) { pen = flag(D.ms < O.ms ? 'dpi' : 'holdO'); kind = 'pen'; gain = 0; }
      else if (win === 'off' && !D.ok && fO < RULES.QUICK && Math.random() < 0.4) pen = { bonus: true, key: play === 'run' ? 'facemask' : 'roughing' };
      s.plays++;
      if (kind === 'int') { res.turnover = 'int'; next = () => nextDrive(r, def, Math.max(20, Math.min(80, 100 - (s.y + 15)))); }
      else if (kind === 'pen') {
        if (!pen.offsetting) { s.y = pen.y; s.fd = pen.fd; s.down = pen.down; if (pen.first) res.first = true; }
        if (s.down > 4) { res.turnover = 'downs'; next = () => nextDrive(r, def, 100 - s.y); } else next = () => callPhase(r);
      } else {
        s.y = Math.max(1, Math.min(100, s.y + gain));
        if (s.y >= 100) { kind = 'td'; s.score[off] += 6; s.stats[off].td++; next = () => patPhase(r); if (pen && pen.bonus) pen = null; }
        else if (pen && pen.bonus) { pen = Object.assign(RULES.enforce(pen.key, s.y, s.fd, s.down), { bonus: true, by: def }); s.y = pen.y; s.fd = pen.fd; s.down = 1; res.first = true; next = () => callPhase(r); }
        else if (kind === 'gain' && s.y >= s.fd) { res.first = true; s.down = 1; s.fd = Math.min(100, s.y + 10); next = () => callPhase(r); }
        else { s.down++; if (s.down > 4) { res.turnover = 'downs'; next = () => nextDrive(r, def, 100 - s.y); } else next = () => callPhase(r); }
        if (!res.turnover && kind !== 'td' && s.plays >= 14) { res.turnover = 'stall'; next = () => nextDrive(r, def, 25); }
      }
      const pid = r.g[kind === 'int' ? def : off];
      const score = kind === 'int' ? 60 : kind === 'td' ? 100 + gain : gain;
      if ((kind === 'gain' || kind === 'td' || kind === 'int') && (!s.big || score > s.big.score)) {
        s.big = { score, who: pid, text: kind === 'int' ? 'interception' : `${gain}-yard ${play === 'run' ? 'run' : play === 'bomb' ? 'deep bomb' : 'pass'}${kind === 'td' ? ' touchdown' : ''}` };
      }
    }
    if (pen && pen.by && !pen.declined && !pen.offsetting) s.stats[pen.by].pen++;
    if (pen) { pen.call = pen.offsetting ? 'Offsetting penalties. Replay the down.' : pen.declined ? `${pen.n}. The offense declines: the play stands.` : pen.key === 'ibb' ? `${pen.n}. Ten yards from the end of the return.` : RULES.call(pen); res.pen = pen; }
    s.total++;
    Object.assign(res, { kind, gain, y: s.y, score: s.score, ans: s.q.ans, why: s.q.why, q: s.q, qid: s.qid });
    s.last = res; s.next = s.until && Date.now()>=s.until ? ()=>finish(r) : next; s.acks = new Set();
    io.to(r.g.id).emit('result', res); liveScore(r);
    later(r, s.until && Date.now()>=s.until ? 3500 : 15000, () => advance(r));
  }
  function onNext(r, side) { const s = r.st; if (!s || (s.phase !== 'result' && s.phase !== 'half')) return; s.acks.add(side); if (s.acks.has('a') && s.acks.has('b')) advance(r); }
  function advance(r) { const s = r.st; if (!s || (s.phase !== 'result' && s.phase !== 'half') || r.paused) return; clearTimeout(r.timer); const n = s.next; s.next = null; n(); }
  function punt(r) {
    const s = r.st, def = other(s.off), land = Math.min(95, s.y + R(35, 45));
    const res = { play: 'punt', kind: 'punt', off: s.off, gain: land - s.y, y: land, score: s.score, qid: s.qid };
    s.phase = 'result'; s.last = res; s.acks = new Set(); s.next = () => nextDrive(r, def, Math.max(5, 100 - land));
    io.to(r.g.id).emit('result', res); later(r, 8000, () => advance(r));
  }
  function nextDrive(r, team, y) {
    const s = r.st;
    if (s.until) return Date.now()>=s.until ? finish(r) : startDrive(r,team,y);
    if (team === 'a' && s.drive.a >= s.drives) {
      if (s.score.a === s.score.b && s.ot < 3) { s.ot++; s.drives++; } else return finish(r);
    }
    if (!s.halfDone && !s.ot && s.drives >= 2 && s.drive.a + s.drive.b === s.drives) return halftime(r, team, y);
    startDrive(r, team, y);
  }
  function finish(r, forfeitTo) {
    const s = r.st, g = r.g, L = r.L; clearTimeout(r.timer);
    if (forfeitTo) { g.status = 'forfeit'; g.w = forfeitTo; }
    else {
      g.status = 'final'; g.sa = s.score.a; g.sb = s.score.b;
      g.w = s.until && s.score.a===s.score.b && s.stats.a.r===s.stats.b.r ? null : s.score.a > s.score.b ? g.a : s.score.b > s.score.a ? g.b : (s.stats.a.r >= s.stats.b.r ? g.a : g.b);
    }
    if (s) {
      const box = x => ({ r: x.r, t: x.t, c: x.c, ms: x.ms, td: x.td, best: x.best, pen: x.pen });
      g.recap = { a: box(s.stats.a), b: box(s.stats.b), plays: s.total, big: s.big ? { who: s.big.who, text: s.big.text } : null };
      for (const side of ['a', 'b']) { const p = L.players.find(x => x.id === g[side]); if (p) ctx.leagues.addCats(p, s.stats[side].cats); }
    }
    if (g.kind === 'exh') g.challenge = 'played';
    // XP for each player. A forfeit pays for the answers given, but isn't a finished game.
    const xp = {}, finished = !forfeitTo;
    if (s) for (const side of ['a', 'b']) {
      const p = L.players.find(x => x.id === g[side]); if (!p) continue;
      const st = s.stats[side], won = g.w === g[side], lv = s.levels || {};
      xp[side] = PROG.xpFor({ right: st.r, won, diff: L.settings.diff, underdog: lv[g[side]] < lv[g[other(side)]], finished });
      if (finished || xp[side]) ctx.progress.award(ctx.progress.idOf(L, p), { xp: xp[side], game: finished ? { right: st.r, total: st.t, won } : null }).catch(e => console.error('progress', e.message));
    }
    io.to(g.id).emit('final', { status: g.status, sa: g.sa, sb: g.sb, w: g.w, recap: g.recap || null, xp });
    r.st = null; close(r);
    ctx.leagues.save(L); ctx.leagues.maybePlayoffs(L); ctx.emitLeague(L);
  }
  // Remove a room, telling anyone still in it why
  function close(r, why) {
    clearTimeout(r.deadline); clearTimeout(r.timer); rooms.delete(r.g.id);
    if (why) io.to(r.g.id).emit('forfeit', { status: r.g.status, w: r.g.w || null, why });
    for (const [id, j] of bySock) if (j.r === r) bySock.delete(id);
  }

  /* ---- pausing when someone drops, so a Wi-Fi blip doesn't cost plays ---- */
  function pause(r) {
    if (r.paused || !r.st) return;
    if (r.st.until && r.st.until<=Date.now()) return finish(r);
    r.paused = true; clearTimeout(r.timer);
    io.to(r.g.id).emit('paused', { a: !!r.sock.a, b: !!r.sock.b }); presence(r);
  }
  function resume(r) {
    if (!r.paused || !r.st || !r.sock.a || !r.sock.b) return;
    r.paused = false; const s = r.st;
    io.to(r.g.id).emit('resumed', {}); presence(r);
    if (s.phase === 'call') callPhase(r);
    else if (s.phase === 'pat') patPhase(r);
    else if (s.phase === 'q') ask(r, s.tier);           // a fresh question, with full time for both
    else if (s.phase === 'toss') later(r, 2000, () => kickoff(r));
    else if (s.phase === 'half') { emitState(r); later(r, 15000, () => advance(r)); }
    else if (s.phase === 'result') { s.acks = new Set(); emitState(r); io.to(r.g.id).emit('result', s.last); later(r, 15000, () => advance(r)); }
  }
  function leave(sock) {
    const j = bySock.get(sock.id); if (!j) return;
    bySock.delete(sock.id); sock.leave(j.r.g.id);
    const r = j.r;
    if (j.spec) { r.spec.delete(sock.id); presence(r); return; }
    if (r.sock[j.side] !== sock.id) return;
    r.sock[j.side] = null; r.ready[j.side] = false; r.away[j.side] = Date.now();
    presence(r);
    if (r.st) pause(r);
  }

  /* ---- sockets ---- */
  const online = new Map(); // league code -> Map(playerId -> socket count)
  ctx.online = code => new Set(online.get(code) ? [...online.get(code).keys()] : []);
  const pushOnline = code => io.to('L:' + code).emit('online', [...ctx.online(code)]);

  io.on('connection', sock => {
    const me = { leagues: new Map(), emoteAt: 0 }; // code -> playerId
    const fn = cb => (typeof cb === 'function' ? cb : () => {});
    const act = (h) => (...a) => { try { h(...a); } catch (e) { console.error('socket handler', e); } };
    const mine = () => { const j = bySock.get(sock.id); return j && !j.spec && j.r.sock[j.side] === sock.id ? j : null; };

    sock.on('watch-league', act(async (m = {}) => {
      const code = typeof m === 'string' ? m : m.code; if (typeof code !== 'string') return;
      const L = await ctx.leagues.get(code).catch(() => null); if (!L) return;
      sock.join('L:' + L.code);
      const p = ctx.leagues.byToken(L, typeof m === 'object' ? m.token : null);
      if (p && !me.leagues.has(L.code)) {
        me.leagues.set(L.code, p.id);
        const m2 = online.get(L.code) || new Map(); m2.set(p.id, (m2.get(p.id) || 0) + 1); online.set(L.code, m2); pushOnline(L.code);
      }
    }));
    sock.on('join-game', act(async (m = {}, cb) => {
      cb = fn(cb);
      const L = await ctx.leagues.get(m.code).catch(() => null); if (!L) return cb({ error: 'No league' });
      const p = ctx.leagues.byToken(L, m.token), g = L.games.find(x => x.id === m.gameId);
      if (!p || !g) return cb({ error: 'Not found' });
      const side = g.a === p.id ? 'a' : g.b === p.id ? 'b' : null;
      if (g.status !== 'scheduled') return cb({ error: 'done', status: g.status, w: g.w });
      leave(sock);
      if (!side) { // a watcher
        const r = rooms.get(g.id); if (!r || !r.st) return cb({ error: 'notlive' });
        r.spec.add(sock.id); bySock.set(sock.id, { r, side: null, spec: true }); sock.join(g.id); presence(r);
        return cb({ spec: true, state: pubState(r), last: r.st.phase === 'result' ? r.st.last : null, q: r.st.phase === 'q' ? { qid: r.st.qid, cat: QB.CAT[r.st.q.cat], play: r.st.play, off: r.st.off, lim: r.st.lim } : null });
      }
      if (g.kind === 'exh' && g.challenge !== 'accepted') return cb({ error: 'Waiting for the challenge to be accepted' });
      if (Date.now() < g.at - OPEN_EARLY) return cb({ error: 'early', at: g.at });
      const r = roomFor(L, g);
      const old = r.sock[side]; if (old && old !== sock.id) { const os = io.sockets.sockets.get(old); if (os) { os.emit('kicked'); leave(os); } }
      r.sock[side] = sock.id; r.away[side] = null; r.seen.add(p.id); bySock.set(sock.id, { r, side, spec: false }); sock.join(g.id);
      presence(r);
      const s = r.st;
      cb({ side, state: pubState(r), last: s && s.phase === 'result' ? s.last : null,
        question: s && s.phase === 'q' && !r.paused && !s.ans[side] ? { qid: s.qid, q: QB.pub(s.q), lim: Math.max(3, s.lim - (Date.now() - s.qAt) / 1000), hut: HUT, play: s.play, call: s.call && ['run', 'pass', 'bomb'].includes(s.play) ? PLAYS.get(s.call).n : null, blitz: s.blitz, off: s.off } : null });
      if (s && r.paused) resume(r);
    }));
    sock.on('leave-game', act(() => leave(sock)));
    sock.on('ready', act(() => {
      const j = mine(); if (!j || j.r.st) return; const r = j.r;
      r.ready[j.side] = true; presence(r);
      if (r.ready.a && r.ready.b && r.sock.a && r.sock.b) start(r);
    }));
    sock.on('pick-subject', act(subj => {
      const j = mine(); if (!j || j.r.st || typeof subj !== 'string') return;
      if (!subsOf(j.r.L).includes(subj)) return;
      j.r.pick[j.side] = subj; presence(j.r);
    }));
    sock.on('call', act(play => { const j = mine(); if (j && j.r.st) onCall(j.r, j.side, String(play)); }));
    sock.on('pat', act(choice => { const j = mine(); if (j && j.r.st) onPat(j.r, j.side, String(choice)); }));
    sock.on('blitz', act(on => { const j = mine(); if (j && j.r.st && !j.r.paused && j.r.st.phase === 'call' && j.side !== j.r.st.off) { j.r.st.blitz = !!on; io.to(j.r.g.id).emit('blitz', !!on); } }));
    sock.on('answer', act(m => { const j = mine(); if (j && j.r.st && m && typeof m === 'object') onAnswer(j.r, j.side, m); }));
    sock.on('next', act(() => { const j = mine(); if (j && j.r.st) onNext(j.r, j.side); }));
    sock.on('emote', act(i => {
      const j = bySock.get(sock.id); const now = Date.now();
      if (!j || !Number.isInteger(i) || i < 0 || i >= EMOTES || now - me.emoteAt < 1500) return;
      me.emoteAt = now; const pid = me.leagues.get(j.r.L.code) || (j.side ? j.r.g[j.side] : null);
      if (pid) io.to(j.r.g.id).emit('emote', { from: pid, i });
    }));
    sock.on('disconnect', act(() => {
      leave(sock);
      for (const [code, pid] of me.leagues) {
        const m2 = online.get(code); if (!m2) continue;
        const n = (m2.get(pid) || 1) - 1; n > 0 ? m2.set(pid, n) : m2.delete(pid); pushOnline(code);
      }
    }));
  });

  // Every 20 s: forfeit anyone gone too long from a live game
  setInterval(() => {
    const now = Date.now();
    for (const r of [...rooms.values()]) {
      if (!r.st) continue;
      const gone = ['a', 'b'].filter(x => !r.sock[x] && r.away[x] && now - r.away[x] > DROP_LIMIT);
      if (gone.length === 2) finish(r);                       // both gone: the score stands
      else if (gone.length === 1) finish(r, r.g[other(gone[0])]);
    }
  }, 20000).unref();

  return { room, isLive, liveInfo, start, finish, close, rooms };
};
