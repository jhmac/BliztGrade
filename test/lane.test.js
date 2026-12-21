// Kingdom Riot: rules file, battle simulation, and a real socket battle against the bot
const test = require('node:test');
const assert = require('node:assert');
const RULES = require('../public/lane/rules.js');
const SIM = require('../src/lane-sim');
const ANS = require('../src/answer');
const QB = require('../public/questions.js');

// A tiny seeded random so simulation tests always play out the same way
const seeded = (n = 1) => () => { n = (n * 16807) % 2147483647; return (n - 1) / 2147483646; };
const fixedQ = () => ({ cat: 'x', kind: 'mc', prompt: 'What is 2 + 2?', show: '', choices: ['3', '4', '5', '6'], ans: 1, why: 'Two and two make four.', w: { steps: ['Count 2', 'Count 2 more'] } });
const human = (opts = {}) => SIM.createMatch({ rng: seeded(7), makeQuestion: fixedQ, ...opts });
const run = (m, ms) => { for (let t = 0; t < ms; t += 50) SIM.step(m, 50); };
const past = (m, ev) => m.out.filter(o => o.ev === ev);

test('rules: every unit is complete and the numbers make sense', () => {
  assert.strictEqual(typeof RULES.GAME_NAME, 'string');
  assert.ok(RULES.DECK.length <= 4, 'at most 4 cards on screen');
  for (const t of RULES.DECK) {
    const U = RULES.UNITS[t];
    for (const k of ['name', 'role', 'cost', 'count', 'hp', 'dmg', 'rate', 'range', 'speed', 'hits']) assert.ok(U[k] !== undefined, `${t}.${k}`);
    assert.ok(U.cost >= 2 && U.cost <= 5, `${t} costs 2 to 5`);
    assert.ok(U.cost <= RULES.ENERGY_MAX);
  }
  assert.ok(RULES.ENERGY_CORRECT > RULES.ENERGY_WRONG, 'a slow right answer beats a fast wrong one');
  assert.ok(RULES.SPAWN_AT < RULES.SPIRE_AT && RULES.SPIRE_AT < RULES.BRIDGE[0]);
});

test('answer engine: right, wrong, fast, timeouts and streaks', () => {
  const q = fixedQ();
  const fast = ANS.grade({ q, ans: 1, clientMs: 2000, serverMs: 2100, limMs: 15000 });
  assert.deepStrictEqual([fast.ok, fast.fast], [true, true]);
  const slow = ANS.grade({ q, ans: 1, clientMs: 12000, serverMs: 12100, limMs: 15000 });
  assert.deepStrictEqual([slow.ok, slow.fast], [true, false]);
  const fakeFast = ANS.grade({ q, ans: 1, clientMs: 100, serverMs: 9000, limMs: 15000, lagMs: 1500 });
  assert.strictEqual(fakeFast.ms, 7500, 'a device cannot claim an answer faster than the network allows');
  assert.strictEqual(ANS.grade({ q, ans: 0, clientMs: 500, serverMs: 600, limMs: 15000 }).ok, false);
  assert.strictEqual(ANS.grade({ q, ans: null, clientMs: 0, serverMs: 16000, limMs: 15000 }).timeout, true);
  const t = ANS.tracker();
  for (const ok of [1, 1, 1, 0, 1]) ANS.record(t, { ok: !!ok, ms: 1000, fast: false });
  assert.deepStrictEqual([t.right, t.wrong, t.streak, t.best], [4, 1, 1, 3]);
  assert.match(ANS.reveal(q).correct, /4/);
});

test('energy: right answers pay, fast ones pay a bonus, wrong ones lock you out', () => {
  const m = human();
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  const P = m.p.a;
  assert.ok(P.q, 'a question is waiting');
  assert.ok(!JSON.stringify(m.out).includes('"ans"'), 'the question message never carries the answer');
  const e0 = P.energy;
  // fast right answer
  SIM.answer(m, 'a', P.qid, 1, 1000);
  assert.ok(Math.abs(P.energy - Math.min(10, e0 + RULES.ENERGY_CORRECT + RULES.ENERGY_FAST_BONUS)) < 0.01);
  assert.ok(P.window, 'cards light up after a right answer');
  SIM.closeWindow(m, 'a');
  run(m, 1000);
  // slow right answer: no bonus
  P.energy = 0; P.q.at = m.time - 12000;
  SIM.answer(m, 'a', P.qid, 1, 12000);
  assert.ok(Math.abs(P.energy - RULES.ENERGY_CORRECT) < 0.01);
  SIM.closeWindow(m, 'a'); run(m, 1000);
  // fast wrong answer: nothing, plus a lockout, and the right answer is shown
  const before = P.energy;
  const r = SIM.answer(m, 'a', P.qid, 0, 500);
  assert.strictEqual(r.ok, false); assert.match(r.correct, /4/); assert.ok(r.why);
  assert.ok(Math.abs(P.energy - before) < 0.01, 'a wrong answer earns nothing');
  assert.ok(!P.q && P.lockUntil > m.time);
  assert.strictEqual(SIM.deploy(m, 'a', 'beetle', 'top').ok, false, 'no deploying without a right answer');
  assert.ok(P.lockUntil - m.time >= (RULES.LOCKOUT_SEC + RULES.LOCKOUT_GUESS_EXTRA_SEC) * 1000 - 1, 'a fast wrong guess pauses longer');
  run(m, RULES.LOCKOUT_MAX_SEC * 1000 + 100);
  assert.ok(P.q, 'the next question comes after the lockout');
  // an honest slow miss only costs the normal lockout
  P.q.at = m.time - 10000;
  SIM.answer(m, 'a', P.qid, 0, 10000);
  assert.ok(Math.abs(P.lockUntil - m.time - RULES.LOCKOUT_SEC * 1000) < 1, 'slow misses are never punished extra');
  run(m, RULES.LOCKOUT_SEC * 1000 + 100);
  assert.strictEqual(P.missed.length, 2, 'missed questions are kept for the review');
});

test('deploy: costs energy, needs the window, units march and fight', () => {
  const m = human({ scene: 'deploy' });
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  SIM.answer(m, 'a', m.p.a.qid, 1, 6000);
  const e = m.p.a.energy;
  const r = SIM.deploy(m, 'a', 'beetle', 'top');
  assert.ok(r.ok, r.err);
  assert.strictEqual(r.ids.length, 3, 'beetles come in threes');
  assert.ok(Math.abs(m.p.a.energy - (e - 2)) < 0.01);
  assert.strictEqual(SIM.deploy(m, 'a', 'dragon', 'top').ok, false, 'unknown units are refused');
  assert.strictEqual(SIM.deploy(m, 'a', 'rex', 'middle').ok, false, 'only the two bridges');
  const x0 = m.units.find(u => u.side === 'a').x;
  run(m, 1000);
  assert.ok(m.units.find(u => u.side === 'a').x > x0, 'units march on their own');
  const snap = SIM.snapshot(m, 'a');
  assert.ok(snap.u.length >= 3 && snap.s.length === 6);
});

test('a full bot-vs-bot battle always ends with a result', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const m = SIM.createMatch({ rng: seeded(seed), sides: { a: { kind: 'bot', level: 'normal' }, b: { kind: 'bot', level: 'hard' } } });
    let n = 0;
    while (!m.over && n < 20 * 60 * 6) { SIM.step(m, 50); n++; }
    assert.ok(m.over, 'the match finished');
    assert.ok(n <= 20 * (RULES.COUNTDOWN_SEC + RULES.MATCH_SEC + RULES.OVERTIME_SEC) + 2, 'never longer than 3 min + overtime');
    assert.ok(m.p.a.deployCount > 3 && m.p.b.deployCount > 3, 'both bots played units');
  }
});

test('guessing fast loses to studying: a 25% clicker vs a 72% bot', () => {
  const R2 = { ...RULES, BOT: { ...RULES.BOT, guess: { name: 'Guesser', accuracy: 0.25, think: [0.4, 0.9], tierBoost: 0 } } };
  let studied = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const m = SIM.createMatch({ rules: R2, rng: seeded(seed), sides: { a: { kind: 'bot', level: 'guess' }, b: { kind: 'bot', level: 'normal' } } });
    while (!m.over) SIM.step(m, 50);
    if (m.over.winner === 'b') studied++;
  }
  assert.ok(studied >= 8, `the studier won ${studied} of 10`);
});

test('overtime: a tie at the buzzer plays a minute of double energy', () => {
  const m = SIM.createMatch({ rng: seeded(3), scene: 'overtime', makeQuestion: fixedQ, sides: { a: { kind: 'human' }, b: { kind: 'bot' } } });
  m.p.b.bot.idle = true;
  run(m, RULES.COUNTDOWN_SEC * 1000 + 6500);
  assert.ok(m.ot, 'overtime started');
  assert.ok(past(m, 'overtime').length === 1);
  const P = m.p.a; P.energy = 0;
  SIM.answer(m, 'a', P.qid, 1, 9000);
  assert.ok(P.energy >= RULES.ENERGY_CORRECT * RULES.OVERTIME_ENERGY_MULT - 0.01, 'double energy in overtime');
});

test('victory: knocking down the castle wins, and the summary has the review', () => {
  const m = human({ scene: 'victory' });
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  SIM.answer(m, 'a', m.p.a.qid, 0, 500); // one miss for the review
  run(m, 30000);
  assert.ok(m.over, 'the match ended');
  assert.strictEqual(m.over.winner, 'a');
  const end = past(m, 'end')[0].data;
  assert.strictEqual(end.result, 'win');
  assert.strictEqual(end.review.length, 1);
  assert.ok(end.review[0].correct && end.review[0].why);
});

test('server: a practice battle over sockets (start, question, answer, deploy)', async t => {
  const { io } = require('socket.io-client');
  const { startServer } = require('./helpers');
  const S = await startServer(); t.after(S.stop);
  const info = await S.api('/api/lane/info');
  assert.strictEqual(info.body.name, RULES.GAME_NAME);
  assert.ok(info.body.subjects.length >= 2);
  const { ticket } = (await S.api('/api/lane/ticket', {})).body;
  const c = io(S.base + '/lane', { transports: ['websocket'] }); t.after(() => c.close());
  const once = ev => new Promise((ok, no) => { const tm = setTimeout(() => no(new Error('timed out: ' + ev)), 10000); c.once(ev, m => { clearTimeout(tm); ok(m); }); });
  const bad = await new Promise(ok => c.emit('lane:start', { ticket: 'nope' }, ok));
  assert.strictEqual(bad.ok, false, 'no ticket, no battle');
  const start = await new Promise(ok => c.emit('lane:start', { ticket, subject: 'math', scene: 'deploy' }, ok));
  assert.ok(start.ok, start.err);
  const again = await new Promise(ok => c.emit('lane:start', { ticket, subject: 'math' }, ok));
  assert.strictEqual(again.ok, false, 'a ticket works once');
  const snap = await once('lane:snap');
  assert.strictEqual(snap.s.length, 6);
  const q = await once('lane:q');
  assert.ok(q.q && q.q.prompt, 'question arrives');
  assert.strictEqual(q.q.ans, undefined, 'without its answer');
  // Try every choice until one is right (the server checks)
  let res = null;
  c.emit('lane:answer', { qid: q.qid, ans: q.q.kind === 'cmp' ? '<' : 0, ms: 3000 });
  res = await once('lane:result');
  assert.strictEqual(res.qid, q.qid);
  if (res.ok) {
    const d = await new Promise(ok => c.emit('lane:deploy', { unit: 'archer', lane: 'bottom' }, ok));
    assert.ok(d.ok, d.err);
    let seen = false;
    for (let i = 0; i < 10 && !seen; i++) { const s = await once('lane:snap'); seen = s.u.some(u => u[1] === 'archer' && u[2] === 'a'); }
    assert.ok(seen, 'the archer is on the field');
  } else {
    assert.ok(res.correct, 'a miss shows the right answer');
    const d = await new Promise(ok => c.emit('lane:deploy', { unit: 'archer', lane: 'bottom' }, ok));
    assert.strictEqual(d.ok, false);
  }
});

test('decks: pick 4 different units; bad decks fall back to the starter deck', () => {
  assert.deepStrictEqual(SIM.cleanDeck(RULES, ['koi', 'mender', 'beetle', 'elder']), ['koi', 'mender', 'beetle', 'elder']);
  assert.deepStrictEqual(SIM.cleanDeck(RULES, ['koi', 'koi', 'beetle', 'elder']), RULES.DECK, 'no doubles');
  assert.deepStrictEqual(SIM.cleanDeck(RULES, ['koi', 'dragon', 'beetle', 'elder']), RULES.DECK, 'no made-up units');
  const m = human({ scene: 'deploy', sides: { a: { kind: 'human', deck: ['koi', 'mender', 'beetle', 'elder'] }, b: { kind: 'bot' } } });
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  SIM.answer(m, 'a', m.p.a.qid, 1, 6000);
  assert.strictEqual(SIM.deploy(m, 'a', 'archer', 'top').ok, false, 'only units in your deck');
  assert.ok(SIM.deploy(m, 'a', 'koi', 'top').ok);
});

test('flyers: ground fighters cannot hit a Koi Dragon, archers can', () => {
  const m = human(); m.p.b.bot.idle = true; m.p.a.bot = null;
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  m.units = [];
  const fakeSpawn = (side, type, x) => { const U = RULES.UNITS[type]; const u = { id: m.nextId++, type, side, lane: 'top', x, hp: U.hp, max: U.hp, cd: 0, role: U.role, flying: !!U.flying, slot: 0 }; m.units.push(u); return u; };
  const koi = fakeSpawn('b', 'koi', 50), beetle = fakeSpawn('a', 'beetle', 49);
  koi.hp = koi.max = 1e6; // keep it alive so we can watch who hits it
  for (let i = 0; i < 20; i++) SIM.step(m, 50);
  assert.strictEqual(koi.hp, 1e6, 'beetles cannot reach a flyer');
  assert.ok(beetle.hp < RULES.UNITS.beetle.hp, 'but the flyer can hit beetles');
  const archer = fakeSpawn('a', 'archer', 40);
  for (let i = 0; i < 40; i++) SIM.step(m, 50);
  assert.ok(koi.hp < 1e6, 'archers shoot flyers');
  assert.ok(archer);
});

test('menders heal hurt friends and stay behind', () => {
  const m = human(); m.p.b.bot.idle = true;
  run(m, RULES.COUNTDOWN_SEC * 1000 + 50);
  m.units = [];
  const mk = (type, x) => { const U = RULES.UNITS[type]; const u = { id: m.nextId++, type, side: 'a', lane: 'bottom', x, hp: U.hp, max: U.hp, cd: 0, role: U.role, slot: 0 }; m.units.push(u); return u; };
  const tank = mk('elder', 30), mend = mk('mender', 27);
  tank.hp = 500;
  for (let i = 0; i < 40; i++) SIM.step(m, 50);
  assert.ok(tank.hp > 500, 'the tank got healed');
  assert.ok(mend.x < tank.x, 'the mender stays behind the tank');
});

test('heroes: the power charges after 3 right in a row and each power works', () => {
  const setup = hero => { const m = human({ sides: { a: { kind: 'human', hero }, b: { kind: 'bot' } } }); m.p.b.bot.idle = true; run(m, RULES.COUNTDOWN_SEC * 1000 + 50); return m; };
  const right = m => { const P = m.p.a; P.q.at = m.time - 8000; const r = SIM.answer(m, 'a', P.qid, 1, 8000); SIM.closeWindow(m, 'a'); run(m, 800); return r; };
  const wrong = m => { const P = m.p.a; P.q.at = m.time - 8000; const r = SIM.answer(m, 'a', P.qid, 0, 8000); run(m, 6000); return r; };
  // charging
  let m = setup('sol');
  assert.strictEqual(SIM.usePower(m, 'a').ok, false, 'not charged at the start');
  right(m); right(m); assert.strictEqual(m.p.a.charged, false);
  right(m); assert.strictEqual(m.p.a.charged, true, 'charged after 3 in a row');
  m.p.a.energy = 1; SIM.usePower(m, 'a');
  assert.ok(Math.abs(m.p.a.energy - (1 + RULES.SURGE_ENERGY)) < 0.2, 'Energy Surge adds energy');
  assert.strictEqual(m.p.a.charged, false, 'used up');
  // a miss resets the run
  m = setup('sol'); right(m); right(m); wrong(m); right(m); assert.strictEqual(m.p.a.charged, false);
  // shield
  m = setup('kaia'); right(m); right(m); right(m); SIM.usePower(m, 'a');
  const r = wrong(m);
  assert.ok(r.shielded && m.p.a.ans.streak === 3, 'Answer Shield forgives a miss and keeps the streak');
  assert.ok(r.lock < RULES.LOCKOUT_SEC * 1000, 'no full lockout');
  // double
  m = setup('bramble'); right(m); right(m); right(m); SIM.usePower(m, 'a');
  m.p.a.energy = 0; const d = right(m);
  assert.ok(d.doubled && d.gain === RULES.ENERGY_CORRECT * 2, 'Double Strike doubles the next right answer');
  // warp
  m = setup('zephyr'); right(m); right(m); right(m);
  const lim0 = m.p.a.q.lim; SIM.usePower(m, 'a');
  assert.strictEqual(m.p.a.q.lim, lim0 + RULES.WARP_EXTRA_SEC * 1000, 'Time Warp adds time to the question on screen');
});

test('school mode: battles use only the class assignment, and graded answers go to the readiness record', async t => {
  const express = require('express'), http = require('http'), { Server } = require('socket.io');
  const { io: client } = require('socket.io-client');
  const app = express(); app.use(express.json());
  const server = http.createServer(app), io = new Server(server);
  io.use((_s, next) => next(new Error('Not available'))); // as server.js does in school mode
  const recorded = [], asked = [];
  const classGames = { gameSource: async (uid, aid) => {
    if (uid !== 'kid' || aid !== 'abc123') throw Object.assign(new Error('That game is not open yet'), { status: 404 });
    return { title: 'Fractions week', make: () => { const q = fixedQ(); Object.defineProperty(q, 'src', { value: { mk: 'abc123:q1' } }); asked.push(q); return q; },
      record: async (q, ok) => { recorded.push([q.src.mk, ok]); } };
  } };
  const ctx = { app, io, QB, STARTER: require('../public/starter.js'), authMode: 'clerk', userOf: req => req.get('x-user') || null, bad: (res, msg, code = 400) => res.status(code).json({ error: msg }), classGames };
  const L = require('../src/lane')(ctx);
  await new Promise(ok => server.listen(0, ok)); t.after(() => { io.close(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const ticket = async user => (await (await fetch(base + '/api/lane/ticket', { method: 'POST', headers: user ? { 'x-user': user } : {} })).json());
  assert.ok((await ticket(null)).error, 'signed-out students get no ticket');
  assert.deepStrictEqual((await (await fetch(base + '/api/lane/info')).json()).subjects, [], 'no built-in subjects in school mode');
  const main = client(base, { transports: ['websocket'], reconnection: false }); t.after(() => main.close());
  const err = await new Promise(ok => main.on('connect_error', ok));
  assert.match(err.message, /Not available/, 'the friends-league namespace is closed');
  const c = client(base + '/lane', { transports: ['websocket'] }); t.after(() => c.close());
  const once = ev => new Promise((ok, no) => { const tm = setTimeout(() => no(new Error('timed out: ' + ev)), 10000); c.once(ev, m => { clearTimeout(tm); ok(m); }); });
  const math = await new Promise(async ok => c.emit('lane:start', { ticket: (await ticket('kid')).ticket, subject: 'math' }, ok));
  assert.strictEqual(math.ok, false, 'built-in subjects are off');
  const other = await new Promise(async ok => c.emit('lane:start', { ticket: (await ticket('kid')).ticket, subject: 'class:fff000' }, ok));
  assert.strictEqual(other.ok, false); assert.match(other.err, /not open/);
  const start = await new Promise(async ok => c.emit('lane:start', { ticket: (await ticket('kid')).ticket, subject: 'class:abc123' }, ok));
  assert.ok(start.ok, start.err);
  assert.strictEqual(start.subject, 'Fractions week');
  const q = await once('lane:q');
  assert.strictEqual(q.q.prompt, 'What is 2 + 2?'); assert.strictEqual(q.q.ans, undefined);
  c.emit('lane:answer', { qid: q.qid, ans: 1, ms: 3000 });
  const res = await once('lane:result');
  assert.strictEqual(res.ok, true);
  await new Promise(r => setTimeout(r, 50));
  assert.deepStrictEqual(recorded, [['abc123:q1', true]]);
  assert.strictEqual(L.count(), 1);
});
