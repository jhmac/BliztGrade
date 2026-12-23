/* Chalk Court: 3-on-3 on one hoop, played by answering questions. You never steer anyone.
   Each possession is one question. How fast you answer, and whether you're right, decides the play your crew runs. */
import { CAST, PERKS, MY_CREW, RIVALS, REACH } from './roster.js';
import { Stage, px, py, near as size } from './stage.js';
const S = window.CourtSnd, fx = S.fx, HOOP = { x: 41, y: 15, z: 10 }, qs = new URLSearchParams(location.search);
/* ---------- numbers to tune ----------
   FAST: the share of the clock that counts as a fast answer (each point of Speed adds FAST_SPD). OPEN: where medium ends and slow begins.
   TOUGH: the chance a slow answer's shot drops (each point of Shot adds TOUGH_SHT). METER: what fills Big Chalk. */
const T = { Q_SECS: 22, FAST: .34, FAST_SPD: .02, OPEN: .76, TOUGH: .34, TOUGH_SHT: .07, SPEED: 10.2, SPD: 1.05, HOT: 1.16, THREE: 20, PEAK: .55, METER: { right: 13, fast: 11, dnk: 2 } };
/* The five rival crews, easiest first. score: how often they score when you miss on defense. three: how often that's worth 3. tough: their chance when you're right but slow.
   back: how often they score off your turnover. quick: how much they shrink your fast zone. */
const RV = [{ spd: .9, score: .64, three: .05, tough: .36, back: .10, quick: 0 }, { spd: .92, score: .72, three: .08, tough: .42, back: .16, quick: 0 }, { spd: .96, score: .86, three: .20, tough: .55, back: .44, quick: .03 }, { spd: 1, score: .94, three: .32, tough: .66, back: .68, quick: .07 }, { spd: 1.04, score: .98, three: .45, tough: .75, back: .88, quick: .11 }];
const save = (k, v) => { try { localStorage.setItem('cc-' + k, JSON.stringify(v)); } catch (e) { /* storage off */ } }, load = (k, d) => { try { const v = localStorage.getItem('cc-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const rnd = (a, b) => a + Math.random() * (b - a), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hoopD = p => Math.hypot(p.x - HOOP.x, p.y - HOOP.y);
const set = { crew: load('crew', ['tater', 'nana', 'zuri']), foe: load('foe2', 0), subject: load('subject', 'math'), diff: load('diff', null), len: load('len', 21), beat: load('beat2', 0) }, LAST = RIVALS.length - 1;
if (!Array.isArray(set.crew)) set.crew = []; const locked = id => CAST[id].from != null && set.beat <= CAST[id].from; set.crew = set.crew.filter(k => CAST[k] && !locked(k)).slice(0, 3);
if (!(set.foe >= 0 && set.foe <= Math.min(LAST, set.beat))) set.foe = 0; if (![11, 21].includes(set.len)) set.len = 21;
if (!set.diff) { try { set.diff = JSON.parse(localStorage.getItem('mb-diff')); } catch (e) { /* none */ } } if (!PROG.DIFF[set.diff]) set.diff = 'varsity';
let calm = load('calm', matchMedia('(prefers-reduced-motion: reduce)').matches);

/* ---------- study packs already on this device ---------- */
try { for (const m of JSON.parse(localStorage.getItem('mb-packs') || '[]')) { const pk = JSON.parse(localStorage.getItem('mb-pack-' + m.id) || 'null'); if (pk) QB.addPack(pk); } } catch (e) { /* skip */ }
if (!QB.SUBJECTS[set.subject]) set.subject = 'math';

/* ---------- state ---------- */
let G = null, P = [], B = {}, time = 0, stage = null, play = null;
const mk = (t, i, k) => ({ t, i, k, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, f: 1, ph: rnd(0, 6), run: 0, act: null, at: 0, dur: 1, think: 0, tx: 0, ty: 0, go: null, lag: 1 });
function setup(auto) {
  const R = RIVALS[set.foe], crew = set.crew.length === 3 ? set.crew : ['tater', 'nana', 'zuri'], subs = Object.keys(CAST).filter(k => CAST[k].from == null && !crew.includes(k) && !R.ids.includes(k)), them = R.ids.map(id => crew.includes(id) ? CAST[subs.pop()] : R.kids[id]);
  G = { auto, foe: R, lv: RV[R.lv], sc: [0, 0], goal: set.len, side: 1, turn: 0, poss: 0, phase: 'idle', hot: false, meter: 0, ctl: 0, right: 0, total: 0, streak: 0, best: 0, fast: 0, secs: 0, missed: [], n: 0, wait: 0, big: false, last: '' };
  play = null; P = [...crew.map((k, i) => mk(0, i, CAST[k])), ...them.map((k, i) => mk(1, i, k))]; place(0, 0); dress();
}
const team = t => t ? G.foe : MY_CREW, mates = t => P.filter(p => p.t === t), man = p => P[(1 - p.t) * 3 + p.i];
const holder = () => B.st === 'held' ? B.by : null, star = () => P[G.ctl], isStar = p => p.t === 0 && p.i === G.ctl;
const act = (p, a, dur, kind) => { p.act = a; p.at = 0; p.dur = dur; if (kind != null) p.kind = kind; };
const busy = p => p.act && p.act !== 'cheer', perk = (p, n) => p.k.perk === n;
const speed = p => (T.SPEED + T.SPD * p.k.spd) * (p.t ? G.lv.spd : 1) * (G.hot && !p.t ? T.HOT : 1) * (p.act === 'trick' ? 1.3 : 1);
function place(poss, lead) { // the player whose turn it is starts up top; whoever guards them starts in front of them
  G.poss = poss; G.ctl = lead; G.hot = false; const O = [[13, 15], [24, 5], [25, 25]], D = [[17, 14], [29, 8], [29, 22]];
  for (const p of P) { const [x, y] = (p.t === poss ? O : D)[(p.i - lead + 3) % 3]; Object.assign(p, { x, y, z: 0, vx: 0, vy: 0, vz: 0, act: null, run: 0, f: p.t === poss ? 1 : -1, tx: x, ty: y, think: rnd(.4, 2), go: null, lag: 1, stuff: null, jumpIn: null, big: false, oop: false, perfect: false }); }
  B = { st: 'held', by: P[poss * 3 + lead], x: 13, y: 15, z: 3, rot: 0 };
}

/* ---------- words, chalk dust ---------- */
let callT = 0;
function call(txt, foe) { if (G.auto) return; const c = $('#call'); c.textContent = txt; c.classList.toggle('foe', !!foe); c.classList.remove('on'); void c.offsetWidth; c.classList.add('on'); clearTimeout(callT); callT = setTimeout(() => c.classList.remove('on'), 1250); }
const splat = (x, y, z, n, v = 7, cols) => { if (stage && !G.auto && stage.W) stage.spatter(px(x, y), py(y, z), n, v, cols); }, kitOf = p => [p.k.kit[0], p.k.kit[0], p.k.kit[1], p.k.kit[2]], duo = i => [stage.W.splash[i % 7], stage.W.splash[(i + 1) % 7]], shakeIt = v => { if (stage && !calm) stage.shake = Math.max(stage.shake, v); };

/* ---------- what a player can do ---------- */
const give = p => { B = { st: 'held', by: p, x: p.x, y: p.y, z: 3, rot: 0 }; };
const loose = (win, x, y, z, vx, vy, vz) => { B = { st: 'loose', win, x, y, z, vx, vy, vz, rot: 0, age: 0 }; };
function throwTo(p, to, oop) { B = { st: 'pass', from: p, to, oop, x: p.x, y: p.y, z: 4.5, x0: p.x, y0: p.y, u: 0, dur: Math.max(.24, dist(p, to) / 40) * (oop ? 1.5 : 1), rot: 0 }; p.f = to.x >= p.x ? 1 : -1; fx.pass(); if (oop) call('Up top!'); }
function trick(p, dx, dy) { act(p, 'trick', .52, Math.random() * 3 | 0); const v = speed(p); p.cut = [dx, dy]; p.vx = dx * v; p.vy = dy * v; if (G.phase === 'live') fx.squeak(); }
function ankles(p) { const d = man(p); trick(p, .6, p.y > 15 ? -.8 : .8); act(d, 'stum', 1.5); splat(d.x, d.y, 1, 22, 9, kitOf(d)); fx.fall(); if (!p.t) call('Whoops!'); }
const dunkRange = p => 7 + p.k.dnk * 1.05 + (perk(p, 'moon') ? 2 : 0);
function shoot(p, will, pts) { act(p, 'aim', .95); Object.assign(p, { f: 1, will, pts, go: null }); p.vx *= .3; p.vy *= .3; }
function release(p) {
  const d = hoopD(p), at = stage && !G.auto && stage.hand(p.k.id, 'shoot', 6), hx = at ? at[0] : .6, hz = at ? at[1] + p.z : 7.8; act(p, 'follow', .4); p.air = 1; if (p.will === 'block') return blocked(p, man(p)); if (p.will && !p.t) { p.perfect = true; splat(p.x, p.y, 7.5, 9, 6); }
  B = { st: 'shot', from: p, x: p.x + hx, y: p.y, z: hz, x0: p.x + hx, y0: p.y, z0: hz, u: 0, dur: .72 + d * .017, h: 4.5 + d * .13, made: p.will, pts: p.pts, rot: 0 };
}
function blocked(p, b) { fx.block(); shakeIt(.35); splat(b.x, b.y, 8, 40, 13, kitOf(b)); call(b.t ? 'Blocked' : 'Not today!', b.t); loose(b.t, p.x + .5, p.y, 7.5, rnd(-16, -7), rnd(-9, 9), 9); }
function slam(p, pts, kind, stuff) {
  const big = kind === 'big'; act(p, 'dunk', big ? 1.25 : .62 + hoopD(p) * .014); Object.assign(p, { x0: p.x, y0: p.y, f: 1, go: null, big, oop: kind === 'oop', pts, stuff: stuff || null }); B = { st: 'dunk', by: p, x: p.x, y: p.y, z: 5, rot: 0 }; fx.squeak(); if (big) fx.big();
  p.dk = big ? 'dunkA' : Math.random() < .5 ? 'dunkA' : 'dunkB'; const r = REACH[p.k.id], o = p.dk === 'dunkA' ? 0 : 2; p.dx = r[o]; p.rise = Math.max(1, 10.45 - r[o + 1]); p.air = 0;
}
function boom(p, k) { // the paint goes off: your buckets in the court's colors, theirs smaller and in their own
  if (!stage || !stage.W || G.auto) return; const x = px(HOOP.x, 15), y = py(15, 9.6), mine = !p.t, cols = mine ? [...stage.W.splash, p.k.kit[0]] : [...kitOf(p), stage.W.splash[1]]; stage.swish(); if (k >= 1) stage.rimV = k > 1 ? -9 : -6; stage.burst(x, y, (mine ? 8.5 : 6) * (.55 + .45 * k), (mine ? 900 : 480) * (.35 + .65 * k) | 0, cols, k > 1 ? .7 : .5); stage.spatter(x, y, (mine ? 90 : 40) * k | 0, 15 + 5 * k, cols);
}
function kick(p, n = 5) { if (stage && stage.W && !G.auto) stage.fling(px(p.x, p.y), py(p.y) + .15, -Math.sign(p.vx || 1), .42, n, 2.1, [stage.W.splash[Math.random() * stage.W.splash.length | 0], p.k.kit[2], p.k.kit[0]], .3); }
function score(p, pts, how) {
  G.sc[p.t] += pts; G.phase = 'dead'; G.wait = how === 'dunk' ? 1.7 : 1.35; for (const m of mates(p.t)) if (m !== p) act(m, 'cheer', 1.6); fx.cheer(); const say = (a, b) => call(`${p.t ? b : a} +${pts}`, p.t);
  if (how === 'dunk') { fx.slam(); boom(p, p.big ? 2 : 1); shakeIt(p.big ? 1 : .55); say(p.big ? 'Big Chalk!' : p.oop ? 'Alley-oop!' : ['Slam!', 'Rim wrecker!', 'Boom!', 'Kaboom!'][Math.random() * 4 | 0], 'They slam it'); }
  else { fx.swish(); boom(p, pts === 3 ? .8 : .45); say(pts === 3 ? 'Three!' : ['Good!', 'Pure!', 'Bucket!'][Math.random() * 3 | 0], pts === 3 ? 'They hit a three' : 'They score'); }
  p.perfect = false; hud();
}

/* ---------- plays ----------
   Each play is a little script. "yield wait(s)" lets time pass; "yield until(test)" waits for something to happen. p.go = [x, y] sends a player somewhere. */
const wait = s => dt => (s -= dt) <= 0, until = (f, max = 2.4) => dt => f() || (max -= dt) <= 0, near = (p, r = 1.6) => () => !p.go || Math.hypot(p.x - p.go[0], p.y - p.go[1]) < r, wing = () => Math.random() < .5 ? -1 : 1;
const fresh = list => { const l = list.filter(v => v !== G.last); return G.last = l[Math.random() * l.length | 0]; }, helper = p => mates(p.t).filter(m => m !== p).sort((a, b) => hoopD(a) - hoopD(b))[0], done = () => until(() => false, 5);
function* drive(p, pts, kind) { p.go = [HOOP.x - 2, 15 + clamp(p.y - 15, -3, 3)]; yield until(() => hoopD(p) < dunkRange(p) + (kind === 'big' ? 2 : 0), 2.6); slam(p, pts, kind); yield done(); }
function* playSlam(p, pts) {
  const m = helper(p), v = fresh(['ankles', 'oop', 'give', 'spin']), s = wing(); man(p).lag = .62;
  if (v === 'ankles') { p.go = [p.x + 3, p.y]; yield wait(.2); ankles(p); yield wait(.42); }
  else if (v === 'spin') { p.go = [p.x + 5, p.y + s * 4]; yield wait(.35); trick(p, .8, -s * .5); p.kind = 0; yield wait(.4); }
  else { throwTo(p, m); p.go = v === 'oop' ? [HOOP.x - 9, 15 - Math.sign(m.y - 15 || 1) * 3] : [31, 15]; yield until(() => holder() === m); yield until(near(p, 3), 1.9); if (v === 'oop') { p.pts = pts; throwTo(m, p, true); yield done(); } throwTo(m, p); yield until(() => holder() === p); }
  yield* drive(p, pts);
}
function* playThree(p, will = true) { const s = p.y > 16 ? 1 : p.y < 14 ? -1 : wing(); man(p).lag = will ? .55 : 1; p.go = [21, 15 + s * 9]; if (will) { yield wait(.25); trick(p, .5, s * .8); p.kind = 2; } yield until(near(p), 1.9); shoot(p, will, 3); yield done(); }
function* playOpen(p, pts = 2) {
  const v = fresh(['pull', 'swing', 'kick']), s = wing(), m = helper(p); man(p).lag = .55;
  if (v === 'pull') { p.go = [27, 15 + s * 6]; yield wait(.3); trick(p, .7, s * .7); p.kind = 1; yield until(near(p), 1.8); }
  else if (v === 'swing') { throwTo(p, m); p.go = [30, 15 - Math.sign(m.y - 15 || 1) * 7]; yield until(() => holder() === m); yield until(near(p), 1.9); throwTo(m, p); yield until(() => holder() === p); }
  else { p.go = [26, 15]; m.go = [31, m.y > 15 ? 22 : 8]; man(m).lag = .5; yield until(near(p), 1.6); throwTo(p, m); yield until(() => holder() === m); p = m; }
  shoot(p, true, pts); yield done();
}
function* playTough(p, will, pts = 2, back) { // a hand in the face the whole way
  const s = wing(), d = man(p); p.go = pts === 3 ? [21, 15 + s * 9] : [30, 15 + s * 5]; d.lag = 1.15; yield until(near(p), 2); d.go = [p.x + 2.2, p.y + (15 - p.y) * .1]; yield wait(.12); d.jumpIn = .3; shoot(p, will, pts); if (will) yield done();
  yield until(() => B.st === 'loose', 2.5); if (back) { B.win = p.t; p.go = [HOOP.x - 7, 15]; yield until(() => holder(), 1.6); call('Puts it back!'); give(p); yield* drive(p, 2); } if (!p.t) call('Off the rim'); else call('They miss'); yield until(() => holder(), 1.5); yield wait(.35);
}
function* playStrip(p, breakaway) { // the defender takes it, and sometimes takes it all the way
  const d = man(p); p.go = [p.x + 4, p.y]; d.go = [p.x + 5.5, p.y]; yield wait(.3); trick(p, .4, .3); yield until(() => dist(p, d) < 4.4, .9); act(d, 'lunge', .34); fx.squeak(); yield wait(.17); fx.steal(); splat(p.x, p.y, 3, 30, 11, kitOf(d)); give(d); G.poss = d.t; d.go = null; p.go = null; call(d.t ? 'Stolen' : 'Stolen!', d.t); act(p, 'stum', 1.2); yield wait(.3);
  if (breakaway) { p.lag = .5; yield* drive(d, 2); } act(d, 'cheer', 1); yield wait(.95);
}
function* playStuffed(p) { const d = man(p), s = wing(); p.go = [32, 15 + s * 3]; d.lag = 1.15; yield until(near(p, 2), 2.2); if (Math.random() < .55) slam(p, 2, null, d); else { d.go = [p.x + 1.8, p.y]; yield wait(.1); d.jumpIn = .3; shoot(p, 'block', 2); } yield until(() => B.st === 'loose', 2.5); yield until(() => holder(), 1.5); yield wait(.4); }
function* playBig(p) { ankles(p); yield wait(.45); yield* drive(p, 4, 'big'); }
/* the answer picks the play. z: 0 fast, 1 medium, 2 slow */
function plan(ok, z, late) {
  const p = star(), h = man(p), L = G.lv, luck = Math.random();
  if (G.side === 0) {
    if (ok && G.big) { G.meter = 0; return playBig(p); }
    if (ok) { if (z === 1 && perk(p, 'moon') && luck < .5) z = 0; if (z === 0) return G.deep ? playThree(p) : playSlam(p, 3); if (z === 1) return playOpen(p); const will = luck < (perk(p, 'silk') ? .92 : T.TOUGH + p.k.sht * T.TOUGH_SHT); return playTough(p, will, perk(p, 'angle') ? 3 : 2, perk(p, 'glue')); }
    if (G.big) G.meter = 35; if (late) { fx.buzz(); call('Too slow!'); } if (luck < L.back) return playStrip(p, true); return Math.random() < .5 ? playStrip(p) : Math.random() < .5 ? playStuffed(p) : playTough(p, false);
  }
  if (ok) { if (z === 1 && perk(p, 'pick')) z = 0; if (z === 0) return playStrip(h, true); if (z === 1) return Math.random() < .7 ? playStuffed(h) : playStrip(h); return perk(p, 'wall') ? playStuffed(h) : playTough(h, luck < Math.max(.05, L.tough - p.k.def * .06)); }
  if (luck > L.score) return playTough(h, false); return Math.random() < L.three ? playThree(h) : Math.random() < .5 ? playSlam(h, 2) : playOpen(h);
}
function direct(dt) { if (!play || (play.hold && !play.hold(dt))) return; const n = play.it.next(); play.hold = n.value; if (n.done && G.phase === 'live') { play = null; G.phase = 'dead'; G.wait = .15; } }

/* ---------- where everyone moves ---------- */
const SPOTS = [[24, 4], [24, 26], [33, 4.5], [33, 25.5], [19, 6], [36, 9], [36, 21], [20, 24]];
function goTo(p, x, y, slack = .7) { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy); return d < slack ? [0, 0] : [dx / d * Math.min(1, d / 2), dy / d * Math.min(1, d / 2)]; }
function brain(p, dt) {
  const h = holder(), off = p.t === G.poss, asking = G.phase === 'ask'; p.think -= dt;
  if (p.jumpIn != null) { p.jumpIn -= dt; if (p.jumpIn <= 0) { p.jumpIn = null; if (!busy(p) && !p.z) act(p, 'jump', .62); } }
  if (p.go) return goTo(p, p.go[0], p.go[1], .3);
  if (B.st === 'loose' && p.t === B.win && mates(p.t).sort((a, b) => dist(a, B) - dist(b, B)).indexOf(p) < 2) return goTo(p, clamp(B.x + B.vx * .25, 2, 45), clamp(B.y + B.vy * .25, 2, 28), .2);
  if (B.st === 'pass' && B.to === p) return [0, 0];
  if (off) {
    if (h === p) { if (asking && p.think <= 0) { p.think = rnd(1.5, 3.2); act(p, 'trick', .6, 1 + (Math.random() * 2 | 0)); } return asking ? goTo(p, 13, 15) : [0, 0]; } // sizing up the defense while you think
    if (p.think <= 0) { p.think = rnd(1.6, 3.2); const s = SPOTS.filter(q => mates(p.t).every(m => m === p || Math.hypot(m.x - q[0], m.y - q[1]) > 8)); [p.tx, p.ty] = s[Math.random() * s.length | 0] || SPOTS[p.i]; if (asking) p.ty = Math.min(p.ty, 19); }
    const v = goTo(p, p.tx, p.ty), k = asking ? .55 : .8; return [v[0] * k, v[1] * k];
  }
  const m = man(p), on = h === m, u = Q ? 1 - Q.left / Q.secs : .5, gap = on ? (asking ? 5 - 2.2 * u : 3) : 5.2, dx = HOOP.x - m.x, dy = HOOP.y - m.y, d = Math.hypot(dx, dy) || 1; // the defender creeps in as your time runs down
  const v = goTo(p, m.x + dx / d * gap + m.vx * .12, m.y + dy / d * gap + m.vy * .12 - (on && asking ? 1.6 : 0), .5), k = .92 * p.lag; return [v[0] * k, v[1] * k];
}

/* ---------- one step of the game ---------- */
function step(dt) {
  time += dt; const live = G.phase === 'live', moving = live || G.phase === 'ask'; if (live) direct(dt);
  if (G.phase === 'dead') { G.wait -= dt; if (G.wait <= 0) return afterDead(); }
  for (const p of P) {
    let want = [0, 0];
    if (p.act) {
      p.at += dt;
      if (p.act === 'jump') p.z = Math.sin(clamp(p.at / p.dur, 0, 1) * Math.PI) * (2.6 + p.k.def * .16);
      if (p.act === 'aim') { p.z = Math.max(0, Math.sin(clamp((p.at - .22) / .75, 0, 1) * Math.PI)) * 2.1; if (p.at >= T.PEAK) release(p); }
      else if (p.act === 'dunk') flyDunk(p);
      else if (p.act === 'hang') { p.z = p.rise; if (p.at > p.dur) { p.act = null; p.vz = 0; } }
      else if (p.at >= p.dur) { p.act = null; if (p.z > 0) p.z = 0; }
      if (p.act === 'follow') p.z = Math.max(0, p.z - 9 * dt);
    } else if (p.z > 0) { p.vz -= 32 * dt; p.z = Math.max(0, p.z + p.vz * dt); if (!p.z) p.air = 0; if (!p.z) kick(p, 7); }
    if (moving && !(p.act && p.act !== 'trick')) want = brain(p, dt); if (p.act === 'trick') want = live && p.cut ? p.cut : [0, 0];
    if (p.act !== 'dunk' && p.act !== 'hang') {
      const v = speed(p), k = Math.min(1, dt * (p.act === 'jump' ? 1 : 9)); p.vx += (want[0] * v - p.vx) * k; p.vy += (want[1] * v - p.vy) * k; p.x = clamp(p.x + p.vx * dt, 1.5, 45); p.y = clamp(p.y + p.vy * dt, 1.5, 28.5);
      const sp = Math.hypot(p.vx, p.vy); p.run += (clamp(sp / 9, 0, 1) - p.run) * Math.min(1, dt * 12); p.ph += sp * dt * 1.12;
      if (holder() === p && live && !p.act) { const b = Math.sin(time * 8.5) > 0; if (b !== p.bs) { p.bs = b; fx.bounce(); } }
    }
  }
  const air = p => p.act === 'dunk' || p.act === 'hang';
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) { const a = P[i], b = P[j]; if (air(a) || air(b)) continue; const d = dist(a, b) || .01, m = a.act === 'stum' || b.act === 'stum' ? .6 : live && (a.go || b.go) ? 1.5 : 2.3; if (d < m) { const q = (m - d) / 2 / d, dx = (a.x - b.x) * q, dy = (a.y - b.y) * q; a.x += dx; a.y += dy; b.x -= dx; b.y -= dy; } }
  moveBall(dt);
}
function flyDunk(p) {
  const u = clamp(p.at / p.dur, 0, 1), peak = p.big ? 4.6 : p.oop ? 3 : 2.4, e = u * u * (3 - 2 * u); p.x = p.x0 + (HOOP.x - p.dx - p.x0) * e; p.y = p.y0 + (HOOP.y + .2 - p.y0) * e; p.z = p.rise * u + Math.sin(u * Math.PI) * peak; B.x = p.x; B.y = p.y; B.z = p.z + 6;
  if (p.stuff) { const d = p.stuff; if (u > .2 && !busy(d)) act(d, 'jump', .62); d.x += (p.x + 1.6 - d.x) * .14; d.y += (p.y - d.y) * .14; if (u > .62) { p.act = null; p.vz = 0; p.stuff = null; return blocked(p, d); } }
  if (u >= 1) { act(p, 'hang', .55); p.x = HOOP.x - p.dx; p.y = HOOP.y + .2; B = { st: 'drop', x: HOOP.x, y: HOOP.y, z: 9, vz: -14, rot: 0 }; score(p, p.pts, 'dunk'); }
}
function moveBall(dt) {
  B.rot = (B.rot || 0) + dt * 9;
  if (B.st === 'held') { B.x = B.by.x; B.y = B.by.y; }
  else if (B.st === 'pass') { B.u += dt / B.dur; const u = Math.min(1, B.u); B.x = B.x0 + (B.to.x - B.x0) * u; B.y = B.y0 + (B.to.y - B.y0) * u; B.z = 4.6 + Math.sin(u * Math.PI) * (B.oop ? 7 : 1.6) + (B.oop ? u * 4 : 0); if (u >= 1) { const p = B.to, oop = B.oop; give(p); if (oop) slam(p, p.pts, 'oop'); } }
  else if (B.st === 'shot') {
    B.u += dt / B.dur; const u = Math.min(1, B.u); B.x = B.x0 + (HOOP.x - B.x0) * u; B.y = B.y0 + (HOOP.y - B.y0) * u; B.z = B.z0 + (10.2 - B.z0) * u + 4 * B.h * u * (1 - u);
    if (u >= 1) { if (B.made) { const { from, pts } = B; B = { st: 'drop', x: HOOP.x, y: HOOP.y, z: 10, vz: -8, rot: 0 }; score(from, pts, 'shot'); } else { fx.rim(); if (stage) stage.rimV = -3; splat(HOOP.x, HOOP.y, 10, 16, 9); const a = rnd(Math.PI * .55, Math.PI * 1.45), v = rnd(6, 15); loose(1 - B.from.t, HOOP.x - 1, HOOP.y, 10.4, Math.cos(a) * v, Math.sin(a) * v, rnd(6, 13)); } }
  } else if (B.st === 'drop') { B.vz -= 32 * dt; B.z += B.vz * dt; if (B.z < .5) { B.z = .5; B.vz = Math.abs(B.vz) * .55; if (B.vz > 3) fx.bounce(); } }
  else if (B.st === 'loose') {
    B.age += dt; B.vz -= 32 * dt; B.x += B.vx * dt; B.y += B.vy * dt; B.z += B.vz * dt; if (B.z < .5) { B.z = .5; B.vz = Math.abs(B.vz) * .6; B.vx *= .8; B.vy *= .8; if (B.vz > 3) fx.bounce(); }
    if (B.x < 2 || B.x > 45) { B.x = clamp(B.x, 2, 45); B.vx *= -.6; } if (B.y < 2 || B.y > 28) { B.y = clamp(B.y, 2, 28); B.vy *= -.6; }
    if (G.phase === 'live' && B.age > .3) { const c = P.filter(p => p.t === B.win && !['stum', 'dunk', 'hang'].includes(p.act) && dist(p, B) < 2.6 && B.z < 7.2 + p.z)[0]; if (c) { c.act = null; give(c); G.poss = c.t; } }
  }
}
function afterDead() { if (Math.max(...G.sc) >= G.goal) return finish(); check(); }

/* ---------- questions ---------- */
let Q = null;
const TIERS = ['easy', 'med', 'easy', 'med', 'hard'], ZONES = [[['Slam', 3], ['Open shot', 2], ['Tough shot', '?']], [['Steal + slam', 2], ['Block'], ['Tough stop', '?']]];
function check() { // next possession: whose turn, how hard, how long, and what each speed earns
  G.side = 1 - G.side; const off = G.side === 0, i = (G.turn + (off ? 0 : 1)) % 3; if (!off) G.turn++; place(G.side, i); G.phase = 'ask'; const p = star(); opening(p); G.big = off && G.meter >= 100; G.deep = p.k.sht > p.k.dnk;
  const tier = G.big ? 'hard' : TIERS[G.n++ % 5], q = QB.make(set.subject, PROG.tierFor(tier, set.diff), G.lastCat); G.lastCat = q.cat; const who = p.k.n;
  const words = [q.prompt, q.show, ...(q.choices || []), ...(q.items || []).map(x => x.h)].join(' ').replace(/<[^>]*>/g, ' ').trim().split(/\s+/).length, need = clamp(.84 + words * .012 + (q.kind === 'ord' ? .3 : 0) + (tier === 'hard' ? .12 : 0), .9, 1.7); // longer questions get more time to read
  const secs = Math.round(PROG.clockFor(T.Q_SECS, set.diff) * need) + (perk(p, 'old') ? 4 : 0), z = ZONES[G.side].map(x => x.slice()); if (off && G.deep) z[0][0] = 'Deep three'; if (off && perk(p, 'angle')) z[2][1] = '3?';
  const fast = clamp(T.FAST + p.k.spd * T.FAST_SPD + (perk(p, 'gear') ? .1 : 0) - G.lv.quick, .22, .6); hud();
  ask(q, { p, secs, cuts: G.big ? [1] : [fast, T.OPEN, 1], zones: G.big ? [['Big Chalk slam', 4]] : z, title: G.big ? 'Big Chalk' : off ? `${who}\u2019s ball` : `${who} on defense`, why: G.big ? `Hard question for ${who}` : off ? 'Faster answer, bigger play' : 'Faster answer, better stop' });
}
function opening(p) { if (!stage || !stage.W || G.auto) return; stage.fade(1.2); const x = px(p.x, p.y), y = py(p.y, 3.4); setTimeout(() => { if (Q && Q.p === p) { stage.burst(x, y, 4.4, 380, [...kitOf(p), ...duo(G.n * 2)], .45); stage.spatter(x, y, 24, 9, kitOf(p)); } }, 1250); }
function ask(q, o) {
  Q = { q, ...o, left: o.secs, order: [], on: true, z: -1 }; S.duck(true); $('#q').hidden = false; $('#qr').hidden = true; $('#qk').textContent = o.title; $('#qw').textContent = o.why; $('#qface').src = `people/${o.p.k.id}.webp`; $('#qp').innerHTML = q.prompt;
  $('#qz').innerHTML = o.zones.map(([n, v], i) => `<span style="flex:${((o.cuts[i] - (o.cuts[i - 1] || 0)) * 100).toFixed(1)}">${n}${v != null ? ` <b>${v}</b>` : ''}</span>`).join(''); zone();
  $('#qs').innerHTML = q.kind === 'cmp' ? `${q.a.h} <span class="sign">?</span> ${q.b.h}` : q.show || '';
  const box = $('#qa'), list = q.kind === 'cmp' ? ['&lt;', '=', '&gt;'] : q.kind === 'ord' ? q.items.map(x => x.h) : q.choices, longest = Math.max(...list.map(h => h.replace(/<[^>]*>|&\w+;/g, ' ').trim().split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0))), whole = Math.max(...list.map(h => h.replace(/<[^>]*>/g, '').length)); box.className = q.kind === 'cmp' ? 'cmp' : q.txt ? 'txt' : longest > 6 || whole > 12 ? 'words' : '';
  box.innerHTML = list.map(h => `<button>${h}</button>`).join(''); [...box.children].forEach((b, i) => { b.onclick = () => choose(i); }); $('#q').scrollTop = 0; $('#q').focus({ preventScroll: true });
}
function zone() { // the ball rolls along the bar; the part it's on is what a right answer earns now
  const u = clamp(1 - Q.left / Q.secs, 0, 1), z = Math.max(0, Q.cuts.findIndex(c => u < c)); $('#qball').style.setProperty('--u', u.toFixed(4)); if (z !== Q.z) { Q.z = z; [...$('#qz').children].forEach((s, i) => { s.className = i === z ? 'on' : i < z ? 'past' : ''; }); } return z;
}
function choose(i) {
  if (!Q || !Q.on) return; const { q } = Q, bs = [...$('#qa').children]; if (!bs[i]) return; fx.tap();
  if (q.kind === 'ord') { const at = Q.order.indexOf(i); if (at >= 0) Q.order.splice(at, 1); else Q.order.push(i); bs.forEach((b, k) => { const n = Q.order.indexOf(k); if (n >= 0) b.dataset.n = n + 1; else delete b.dataset.n; }); if (Q.order.length === q.items.length) answer(Q.order.slice()); return; }
  answer(q.kind === 'cmp' ? ['<', '=', '>'][i] : i, i);
}
function answer(a, i) {
  zone(); Q.on = false; const { q, p } = Q, ok = a != null && QB.check(q, a), used = Q.secs - Q.left, bs = [...$('#qa').children]; bs.forEach(b => { b.disabled = true; }); G.total++; Q.late = a == null;
  if (q.kind === 'mc') bs[q.ans].classList.add('ok'); if (q.kind === 'cmp') bs[['<', '=', '>'].indexOf(q.ans)].classList.add('ok'); if (!ok && i != null) bs[i].classList.add('no');
  if (ok) {
    const quick = Q.z === 0 && !G.big; fx.right(); G.right++; G.secs += used; G.streak++; G.best = Math.max(G.best, G.streak); if (quick) G.fast++; if (q.kind === 'ord') bs.forEach(b => b.classList.add('ok'));
    if (!G.big) G.meter = clamp(G.meter + (T.METER.right + (quick ? T.METER.fast * (perk(p, 'remix') ? 2.5 : 1) : 0) + (G.side ? 0 : p.k.dnk * T.METER.dnk)) * (mates(0).some(m => perk(m, 'brain')) ? 1.5 : 1), 0, 100);
    $('#qw').textContent = `${used.toFixed(1)} seconds: ${Q.zones[Q.z][0].toLowerCase()}`; setTimeout(endAsk, 700, true, Q);
  } else { fx.wrong(); G.streak = 0; G.missed.push(q); $('#qr').hidden = false; $('#qrt').textContent = a == null ? 'Time\u2019s up. Here\u2019s how it works:' : 'Not quite. Here\u2019s how it works:'; $('#qrw').innerHTML = q.why || ''; $('#qok').focus({ preventScroll: true }); $('#q').scrollTop = 1e4; }
}
function endAsk(ok, tok) { if (!Q || (tok && tok !== Q)) return; const { z, late } = Q; Q = null; $('#q').hidden = true; S.duck(false); if (document.activeElement) document.activeElement.blur(); for (const p of P) if (p.act) p.act = null; G.hot = ok; G.phase = 'live'; play = { it: plan(ok, z, late), hold: null }; hud(); }
$('#qok').onclick = () => endAsk(false);

/* ---------- screens ---------- */
function hud() { if (!G || G.auto) return; $('#sA').textContent = G.sc[0]; $('#sB').textContent = G.sc[1]; $('#goalT').textContent = G.goal; const full = G.meter >= 100; $('#bigBar').style.width = G.meter + '%'; $('#bigB').classList.toggle('rdy', full); $('#bigT').textContent = full ? 'Big Chalk is next!' : 'Big Chalk'; }
function start() {
  S.wake(); if (set.crew.length !== 3) { $('#err').textContent = 'Pick three players first.'; return; } $('#err').textContent = ''; setup(false); document.body.classList.remove('lobby'); $('#hud').hidden = $('#bigB').hidden = $('#pauseB').hidden = false; $('#end').hidden = $('#pause').hidden = true; $('#nB').textContent = G.foe.n; $('#call').classList.remove('on'); document.documentElement.style.setProperty('--foe', G.foe.glow); if (stage) { stage.wipe(); stage.cut = true; } S.music(true); hud(); check();
}
function lobby() {
  Q = null; play = null; S.music(false); $('#q').hidden = $('#end').hidden = $('#pause').hidden = $('#hud').hidden = $('#bigB').hidden = $('#pauseB').hidden = true; document.body.classList.add('lobby'); document.body.classList.remove('paused'); paused = false; setup(true); if (stage) stage.cut = true; drawLobby();
}
const jsonHead = { 'content-type': 'application/json' };
async function reportXp(won) {
  const { right, total } = G, el = $('#xp'), local = PROG.xpFor({ right: G.right, won, diff: set.diff }); el.textContent = `+${local} XP`;
  if (typeof AUTH === 'undefined' || !total) return; const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  try { const r = await fetch('/api/me/progress', { method: 'POST', headers: { ...jsonHead, ...await authHeader() }, body: JSON.stringify({ right, total, won, diff: set.diff, day }) }); if (!r.ok) throw 0; const j = await r.json(); el.textContent = j.levelUp ? `Level up! You're now level ${j.lv}: ${j.title}` : `+${j.gained} XP. ${j.left} to ${j.next}`; } catch (e) { el.textContent = `+${local} XP (not saved this time)`; }
}
function finish() {
  G.phase = 'over'; S.music(false); const won = G.sc[0] > G.sc[1], last = set.foe === LAST; const fresh = won && set.beat <= set.foe; if (won) { fx.cheer(); if (set.beat <= set.foe) { set.beat = set.foe + 1; save('beat2', set.beat); } } else fx.buzz();
  play = null; $('#hud').hidden = $('#bigB').hidden = $('#pauseB').hidden = true; $('#end').hidden = false; $('#endH').textContent = won ? (last ? 'Court champs!' : 'You win!') : 'So close!'; $('#endS').textContent = `${G.sc[0]} to ${G.sc[1]} against the ${bare(G.foe.n)}`;
  $('#stats').innerHTML = [[`${G.right}/${G.total}`, 'right answers'], [G.best, 'best streak'], [G.fast, 'fast answers'], [G.right ? (G.secs / G.right).toFixed(1) + 's' : '-', 'average time']].map(([a, b]) => `<div><b>${a}</b>${b}</div>`).join('');
  $('#nextB').hidden = !won || last; const join = won && fresh && !G.foe.home; $('#joined').hidden = !join; if (join) $('#joined').innerHTML = `<div>${G.foe.ids.map(id => `<img src="people/${id}.webp" alt="">`).join('')}</div><p><b>${G.foe.ids.map(id => CAST[id].n).join(', ').replace(/, ([^,]*)$/, ' and $1')}</b> want in. They can play for your crew now.</p>`; $('#rev').innerHTML = G.missed.length ? '<h2>Look these over</h2>' + G.missed.slice(-8).map(q => `<div><b>${q.prompt}</b> ${q.kind === 'cmp' ? `${q.a.h} ? ${q.b.h}` : q.show || ''}<br>${q.why || ''}</div>`).join('') : ''; $('#end').scrollTop = 0; reportXp(won);
}
let paused = false; const pause = v => { if (!G || G.auto || G.phase === 'over') return; paused = v; $('#pause').hidden = !v; document.body.classList.toggle('paused', v); };
$('#pauseB').onclick = () => pause(true); $('#resB').onclick = () => pause(false); $('#quitB').onclick = $('#backB').onclick = lobby; $('#againB').onclick = start; $('#goB').onclick = start;
$('#nextB').onclick = () => { set.foe = Math.min(LAST, set.foe + 1); save('foe2', set.foe); start(); };
addEventListener('visibilitychange', () => { if (document.hidden) pause(true); });
$('#soundB').onclick = () => { S.wake(); S.set(!S.on()); toggles(); }; $('#motionB').onclick = () => { calm = !calm; save('calm', calm); toggles(); };
function toggles() { $('#soundB').textContent = `Sound: ${S.on() ? 'on' : 'off'}`; $('#motionB').textContent = `Reduce motion: ${calm ? 'on' : 'off'}`; document.body.classList.toggle('calm', calm); }

function radio(el, list, key, after) { el.innerHTML = ''; for (const [id, label] of list) { const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(set[key] === id)); b.textContent = label; b.onclick = () => { fx.tap(); set[key] = id; save(key, id); [...el.children].forEach(o => o.setAttribute('aria-checked', String(o === b))); if (after) after(); }; el.append(b); } }
const bare = n => n.replace(/^The /, '');
function drawLobby() {
  const need = typeof AUTH !== 'undefined' && AUTH.mode === 'clerk' && !signedIn(); $('#signin').hidden = !need; $('#setup').hidden = need; toggles();
  const kids = $('#kids'), sync = () => { $('#pickN').textContent = `${set.crew.length} of 3`; $('#goB').disabled = set.crew.length !== 3; [...kids.children].forEach(b => b.setAttribute('aria-pressed', String(set.crew.includes(b.dataset.k)))); const k = CAST[set.last] || CAST[set.crew[0]] || CAST.zuri, no = locked(k.id); $('#who').innerHTML = `<img src="people/${k.id}.webp" alt="Painting of ${k.n}"${no ? ' class="off"' : ''}><h3>${k.n} <em>${k.aka}</em></h3><p>${k.bio}</p><p class="perk"><b>${PERKS[k.perk][0]}</b> ${PERKS[k.perk][1]}</p><div class="st">${[['Speed', k.spd], ['Shot', k.sht], ['Dunk', k.dnk], ['Defense', k.def]].map(([n, v]) => `<i>${n}</i><u role="img" aria-label="${v} of 5">${'<s></s>'.repeat(v)}${'<s class="o"></s>'.repeat(5 - v)}</u>`).join('')}</div>${no ? `<p class="lock">Beat the ${bare(RIVALS[k.from].n)} and ${k.n} will play for you.</p>` : ''}`; };
  kids.innerHTML = ''; for (const [id, k] of Object.entries(CAST)) { const b = document.createElement('button'), no = locked(id); b.dataset.k = id; b.className = no ? 'no' : ''; b.style.backgroundImage = `url(people/${id}.webp)`; b.innerHTML = `<b>${k.n.split(' ').length > 1 && id !== 'fig' ? k.n.replace(/^(Coach|Big) /, '').split(' ')[0] : k.n}</b>`; b.setAttribute('aria-label', `${k.n}, ${k.aka}${no ? ', not on your side yet' : ''}`); b.onclick = () => { fx.tap(); set.last = id; if (!locked(id)) { const c = set.crew; if (c.includes(id)) c.splice(c.indexOf(id), 1); else { if (c.length >= 3) c.shift(); c.push(id); } save('crew', c); if (c.length === 3) { setup(true); } } sync(); }; kids.append(b); }
  sync(); const el = $('#foes'); el.innerHTML = '';
  RIVALS.forEach((R, i) => { const b = document.createElement('button'), lock = i > set.beat; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(i === set.foe)); b.disabled = lock; b.style.backgroundImage = `url(art/${R.id}.webp)`; const n = document.createElement('b'), t = document.createElement('span'); n.textContent = R.court; t.textContent = lock ? `Beat the ${bare(RIVALS[i - 1].n)}` : `vs ${R.n}`; b.append(n, t); b.onclick = () => { fx.tap(); set.foe = i; save('foe2', i); [...el.children].forEach((o, j) => o.setAttribute('aria-checked', String(j === i))); setup(true); }; el.append(b); });
  const sel = $('#subj'); sel.innerHTML = ''; for (const [id, x] of Object.entries(QB.SUBJECTS)) { const o = document.createElement('option'); o.value = id; o.textContent = x.name; sel.append(o); } sel.value = set.subject; sel.onchange = () => { set.subject = sel.value; save('subject', sel.value); };
  radio($('#lvl'), Object.values(PROG.DIFF).map(d => [d.id, d.n]), 'diff'); radio($('#len'), [[11, '11 points'], [21, '21 points']], 'len');
}
$('#signB').onclick = () => { if (typeof openSignIn === 'function') openSignIn(); };

/* ---------- keyboard: 1 to 6 answer, P or Escape pauses ---------- */
addEventListener('keydown', e => { if (!G || G.auto || e.metaKey || e.ctrlKey) return; if (Q && Q.on && !paused && /^Digit[1-6]$/.test(e.code)) return choose(+e.code[5] - 1); if (e.code === 'Escape' || e.code === 'KeyP') pause(!paused); });

/* ---------- the painted stage ----------
   Every player is a stack of finished paintings, one per moment of each move. This picks the right one, then throws the paint. */
let lastKey = '', wardrobe = 0, cast = [], slowT = 0;
async function dress() { // six players for a game, three for the front page. Their paintings load the first time they're needed.
  if (!stage) return; const list = P.filter(p => !G.auto || p.t === 0), court = G.foe.id, key = G.auto + list.map(p => p.k.id).join() + court; if (key === lastKey) return; lastKey = key; const n = ++wardrobe, ids = list.map(p => p.k.id); if (!G.auto && !ids.every(id => stage.has(id))) cast = [];
  document.body.classList.toggle('wait', !ids.every(id => stage.has(id)) || stage.want !== court || !stage.bg); stage.told = u => { $('#wait').textContent = `Mixing the paint\u2026 ${Math.round(u * 100)}%`; };
  try { await Promise.all([stage.world(court), stage.bring(ids)]); $('#err').textContent = ''; } catch (e) { if (n === wardrobe) { lastKey = ''; document.body.classList.remove('wait'); $('#err').textContent = 'Some of the paintings didn\u2019t load. Check your connection, then tap a player to try again.'; if (!G.auto) lobby(); } return; }
  if (n !== wardrobe) return; cast = list; document.body.classList.remove('wait'); if (G.auto) { stage.wipe(); stage.cut = true; posed = 0; stage.bring([...new Set([...ids, ...G.foe.ids])]).catch(() => { /* tried again at tip-off */ }); }
}
const pick = (n, u) => Math.max(0, Math.min(n - 1, Math.floor(u * n)));
function pose(p) { // [move, frame]
  const have = holder() === p, u = p.act ? clamp(p.at / p.dur, 0, .999) : 0, off = p.t === G.poss, m = man(p), sp = Math.hypot(p.vx, p.vy), run = Math.floor(p.ph * 1.16) % 8, slow = Math.floor(time * 12 + p.i * 3);
  switch (p.act) {
    case 'aim': return ['shoot', Math.min(6, Math.floor(p.at / T.PEAK * 7))]; case 'follow': return ['shoot', 7 + pick(5, u)]; case 'dunk': return [p.dk, pick(p.dk === 'dunkA' ? 18 : 14, u)]; case 'hang': return ['hang', Math.floor(p.at * 7) % 4]; case 'jump': return ['jump', pick(8, u)]; case 'lunge': return ['lunge', pick(5, u)]; case 'stum': return ['stum', pick(9, u)]; case 'cheer': return ['cheer', Math.floor(p.at * 12) % 10]; case 'trick': return have ? ['cross', pick(7, u)] : ['runR', run];
  }
  if (p.z > .05) return p.air ? ['shoot', 11] : ['hang', 0]; if (B.st === 'pass' && B.from === p && B.u * B.dur < .34) return ['pass', 2 + pick(2, B.u * B.dur / .34)];
  if (have) return sp > 3 ? ['dribR', run] : ['drib', Math.floor(time * 13) % 8]; if (B.st === 'loose' || off || p.x < m.x - 1.5) return sp > 2.6 ? [p.vx > -1 ? 'runR' : 'runL', run] : [off ? 'ready' : 'guard', Math.floor(slow * .6) % 6];
  if (sp > 9.5) return [p.vx > 0 ? 'runR' : 'runL', run]; return sp > 1.6 ? ['slide', Math.floor(p.ph * .9) % 6] : ['guard', Math.floor(slow * .6) % 6];
}
function flick(p, dt) { // color comes off anyone moving hard
  const sp = Math.hypot(p.vx, p.vy), fly = p.act === 'dunk', X = px(p.x, p.y), Y = py(p.y, p.z), vx = fly ? 13 : p.vx, vy = fly ? (p.z - (p.pz ?? p.z)) / Math.max(dt, .008) * .6 : 0; p.pz = p.z; p.em = (p.em || 0) + dt; if (G.phase !== 'live' && !fly) return; const W = stage.W.splash, own = holder() === p || fly, gap = fly ? .034 : own ? .055 : .26; if (p.em < gap || (!fly && sp < 7)) return; p.em = 0;
  if (!own) { kick(p, 1); return; }
  const cols = fly ? [...kitOf(p), W[Math.random() * W.length | 0], W[Math.random() * W.length | 0]] : [p.k.kit[0], p.k.kit[1], W[Math.random() * W.length | 0]], n = fly ? (p.big ? 14 : 11) : 7, len = fly ? 3.8 : 3;
  stage.fling(X - Math.sign(vx) * .5, Y + rnd(1.4, 4.4), -vx, -vy - 1.2, n, len * size(p.y), cols, .36); stage.spatter(X - Math.sign(vx) * .7, Y + 2.4, fly ? 6 : 2, 6, cols, .35); if (!fly) kick(p, 3);
}
let posed = 0; const SHOW = [['ready', 1.15], ['drib', 1.32], ['guard', 1.15]];
function draw(dt) {
  const c = stage, tall = innerHeight > innerWidth; c.calm = calm; if (!c.bg || !c.brush) return;
  if (G.auto) { // the front page: your three, big, on the court you picked
    const w = tall ? 15 : 27, cx = tall ? 24 : 21; c.aim(dt, tall ? { x: cx, b: -3.6, w, r: .56 } : { x: cx, b: -3.7, w, r: 1 }, 2.4); const X = tall ? [19.4, 24, 28.6] : [21.4, 26.4, 31.4], y = [13, 19, 13]; if (cast.length === 3 && posed < 3 && c.time > .1) { posed += dt * 4; for (let i = 0; i < 3; i++) if (Math.floor(posed) > i && !(cast[i].lit === wardrobe)) { cast[i].lit = wardrobe; c.burst(px(X[i], y[i]), py(y[i], 3.9), i === 1 ? 6.2 : 5.4, 620, [...kitOf(cast[i]), ...duo(i * 2)], .6); c.spatter(px(X[i], y[i]), py(y[i], 4), 30, 11, kitOf(cast[i])); } }
    c.begin(dt); if (cast.length === 3) for (const i of [0, 2, 1]) { c.shadow(X[i], y[i], 0, 5 * SHOW[i][1]); const [mv, k] = SHOW[i], n = c.count(cast[i].k.id, mv); c.person(cast[i].k.id, mv, Math.floor(c.time * (mv === 'drib' ? 13 : 7) + i * 2) % n, X[i], y[i], 0, k); } c.end(); return;
  }
  const star_ = P[G.ctl], d = P.find(p => p.act === 'dunk' || (p.act === 'hang' && G.phase !== 'ask')), h = holder(), ask_ = G.phase === 'ask'; let f;
  if (d) f = tall ? { x: d.x * .6 + 16.4, b: -3.5, w: 13, r: 1 } : { x: d.x * .62 + 14.8, b: d.big ? -1 + d.z * .22 : -2.4, w: d.big ? 20 : 22, r: 1 }; else if (ask_) f = tall ? { x: star_.x + 1.2, b: -3.4, w: 14.5, r: .47 } : { x: star_.x + 6.6, b: -3.5, w: 25, r: 1 }; else { const x = h ? h.x : B.x; f = tall ? { x: x + 1.5, b: -4, w: 13, r: 1 } : { x: x * .8 + 6.5, b: -3.6, w: 25, r: 1 }; }
  if (d) { const s = innerWidth / innerHeight; f.w = Math.max(f.w, Math.min(34, 14.6 * s)); f.b = Math.max(f.b, 13.4 - f.w / s, py(d.y, d.z) + 9.5 - f.w / s); } // always room for the rim and for whoever is up there
  c.aim(dt, f, d ? 4.2 : ask_ ? 3.2 : 3.6); if (!paused && cast.length) for (const p of P) flick(p, dt);
  c.begin(dt); if (cast.length !== 6) { c.end(); return; }
  for (const p of P) { c.shadow(p.x, p.y, p.z, 3.5); if (G.phase !== 'over') { const me = p === star_; c.ring(p.x, p.y, p.t ? G.foe.glow : MY_CREW.glow, me ? 4.6 : 3.4, me ? .95 : .5); } } const loose_ = ['pass', 'shot', 'drop', 'loose'].includes(B.st); if (loose_) c.shadow(B.x, B.y, B.z, 1.1);
  const L = P.map(p => ({ y: p.act === 'dunk' || p.act === 'hang' ? 15.4 : p.y, p })); L.push({ y: 15, hoop: 0 }, { y: 15.3, hoop: 1 }); if (loose_) L.push({ y: B.st === 'drop' && B.z > 8 ? 15.1 : B.y, ball: 1 }); L.sort((a, b) => a.y - b.y);
  for (const o of L) { if (o.hoop != null) c.hoop(o.hoop); else if (o.ball) c.ball(B.x, B.y, Math.max(.44, B.z), B.rot || 0); else { const [mv, i] = pose(o.p); c.person(o.p.k.id, mv, i, o.p.x, o.p.y, o.p.z); } } c.end();
}

/* ---------- loop ---------- */
let last = 0, acc = 0, held = false;
function fit() { if (stage) { stage.resize(innerWidth, innerHeight, devicePixelRatio || 1); stage.cut = true; } }
addEventListener('resize', fit);
function tick(dt) { if (!paused && !document.body.classList.contains('wait')) { if (Q && Q.on) { Q.left -= dt; zone(); if (Q.left <= 0) answer(null); } const dk = P.find(p => p.act === 'dunk'), k = !dk || calm ? 1 : dk.big ? .5 : .74; if (G.auto) time += dt; else { acc += dt * k; while (acc >= 1 / 60) { acc -= 1 / 60; if (G.phase === 'over') time += 1 / 60; else step(1 / 60); } } } }
function frame(now) { if (held) return; const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (G && stage) { tick(dt); draw(paused ? 0 : dt); } requestAnimationFrame(frame); }
window.onAuthChange = () => { if (G && G.auto) drawLobby(); };
async function boot() {
  setup(true); drawLobby(); if (typeof AUTH !== 'undefined') AUTH.ready.then(() => { if (G.auto) drawLobby(); });
  try { stage = new Stage($('#cv')); } catch (e) { $('#err').textContent = 'This browser can\u2019t show the painted court. Try a newer one.'; $('#goB').disabled = true; return; }
  fit(); $('#cv').addEventListener('webglcontextlost', e => { e.preventDefault(); location.reload(); }); try { await stage.basics(); } catch (e) { $('#err').textContent = 'The paint didn\u2019t load. Check your connection and reload the page.'; return; } lastKey = ''; await dress(); document.body.classList.add('ready'); requestAnimationFrame(frame);
}
window.__COURT__ = { get g() { return G; }, get p() { return P; }, get b() { return B; }, get q() { return Q && Q.q; }, get Q() { return Q; }, get play() { return play; }, answer, endAsk, plan, set play(v) { play = v; }, get stage() { return stage; }, pose, step, T, choose, hold(v) { held = v; if (!v) requestAnimationFrame(frame); }, run(sec, shots) { for (let i = 0; i < sec * 60; i++) tick(1 / 60); if (shots) for (let i = 0; i < shots; i++) draw(1 / 30); }, draw };
boot();
