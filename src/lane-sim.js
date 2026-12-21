// Kingdom Riot battle simulation. Pure game logic: no sockets, no timers.
// The server calls step() 20 times a second; tests can call it as fast as they like.
// Side 'a' is on the left (marches toward 100), side 'b' on the right (marches toward 0).
const RULES = require('../public/lane/rules.js');
const ANS = require('./answer');

const other = s => (s === 'a' ? 'b' : 'a');
const dirOf = s => (s === 'a' ? 1 : -1);
const posFor = (side, x) => (side === 'a' ? x : 100 - x);

// A deck is 4 different units. Bots get a random one; anyone else who sends a bad deck gets the starter deck.
function cleanDeck(R, deck, rng) {
  const all = Object.keys(R.UNITS);
  if (Array.isArray(deck)) {
    const d = [...new Set(deck.filter(t => typeof t === 'string' && R.UNITS[t]))];
    if (d.length === R.DECK_SIZE) return d;
  }
  if (rng) { const pool = all.slice(); const d = []; while (d.length < R.DECK_SIZE && pool.length) d.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]); return d; }
  return R.DECK.slice();
}

function createMatch(opts = {}) {
  const R = opts.rules || RULES;
  const rng = opts.rng || Math.random;
  const m = {
    R, rng, world: typeof opts.world === 'string' && Object.hasOwn(R.WORLDS, opts.world) ? opts.world : R.WORLD, id: opts.id || 'm', scene: opts.scene || null,
    time: 0,                      // ms since the match was created
    phase: 'countdown',           // countdown -> live -> (overtime) -> over
    clock: R.MATCH_SEC * 1000,    // ms left on the match clock
    ot: false, over: null, nextId: 100,
    strikes: [], units: [], structs: [], events: [], out: [],
    makeQuestion: opts.makeQuestion || null,
    p: {},
  };
  for (const side of ['a', 'b']) {
    const o = (opts.sides && opts.sides[side]) || { kind: side === 'a' ? 'human' : 'bot' };
    m.p[side] = {
      side, kind: o.kind, name: o.name || (o.kind === 'bot' ? R.BOT[o.level || 'normal'].name : 'You'),
      energy: R.ENERGY_START, tier: 'easy', ans: ANS.tracker(),
      q: null, qid: 0, window: null, lockUntil: 0, nextQAt: null,
      missed: [], deployed: {}, deployCount: 0,
      deck: cleanDeck(R, o.deck, o.kind === 'bot' ? rng : null),
      hero: R.HEROES[o.hero] ? o.hero : (o.kind === 'bot' ? Object.keys(R.HEROES)[Math.floor(rng() * Object.keys(R.HEROES).length)] : null),
      charged: false, heroRun: 0, shield: false, double: false, warpUntil: 0, powersUsed: 0,
      bot: o.kind === 'bot' ? { level: o.level || 'normal', answerAt: null, willBeRight: false, actAt: null } : null,
    };
  }
  let sid = 1;
  for (const side of ['a', 'b']) {
    for (const lane of R.LANES) m.structs.push({ id: sid++, side, kind: 'spire', lane, x: posFor(side, R.SPIRE_AT), hp: R.SPIRE.hp, max: R.SPIRE.hp, cd: 0, awake: true, ...R.SPIRE });
    m.structs.push({ id: sid++, side, kind: 'castle', lane: null, x: posFor(side, R.CASTLE_AT), hp: R.CASTLE.hp, max: R.CASTLE.hp, cd: 0, awake: !R.CASTLE_WAKES_ON_SPIRE_LOSS, ...R.CASTLE });
  }
  applyScene(m);
  return m;
}

/* ---------- test scenes ---------- */
function applyScene(m) {
  const R = m.R, A = m.p.a;
  switch (m.scene) {
    case 'deploy': A.energy = 7; A.tier = 'easy'; break;
    case 'overtime': m.clock = 6000; break;
    case 'victory':
      for (const s of m.structs) if (s.side === 'b') { s.hp = s.kind === 'castle' ? 40 : 0; if (s.hp <= 0) s.dead = true; s.awake = false; }
      A.energy = R.ENERGY_MAX; m.p.b.bot && (m.p.b.bot.idle = true);
      break;
    case 'lowend': m.lowend = true; break;
    default: break;
  }
}

/* ---------- messages to players ---------- */
const send = (m, side, ev, data) => { if (m.p[side].kind === 'human') m.out.push({ side, ev, data }); };
const evt = (m, e) => m.events.push(e);

/* ---------- questions ---------- */
function limitFor(m, q, P) { return (m.R.QUESTION_SEC * (q && q.kind === 'ord' ? 2 : 1) + (P && m.time < P.warpUntil ? m.R.WARP_EXTRA_SEC : 0)) * 1000; }

function ask(m, side) {
  const P = m.p[side]; if (m.over) return;
  P.nextQAt = null; P.qid++;
  if (P.kind === 'bot') {
    const B = m.R.BOT[P.bot.level], think = B.think[0] + m.rng() * (B.think[1] - B.think[0]);
    const tierAdj = (B.tierBoost ?? 0.1) * ({ easy: 1, med: 0, hard: -1 }[P.tier] || 0);
    P.q = { qid: P.qid, at: m.time, lim: limitFor(m, null, P) };
    P.bot.answerAt = m.time + Math.min(think * 1000, P.q.lim - 200);
    P.bot.willBeRight = m.rng() < B.accuracy + tierAdj;
    return;
  }
  const q = m.makeQuestion(side, P.tier);
  P.q = { qid: P.qid, q, at: m.time, lim: limitFor(m, q, P) };
  send(m, side, 'q', { qid: P.qid, lim: P.q.lim, tier: P.tier });
}

const showOf = q => (q.kind === 'cmp' ? `${q.a.h} ___ ${q.b.h}` : q.show || '');

// Called for a human answer (ans = the player's pick, null = time ran out) or a bot's decision
function answer(m, side, qid, ans, clientMs, botRight) {
  const P = m.p[side], Q = P.q;
  if (m.over || m.phase === 'countdown' || !Q || Q.qid !== qid) return null;
  const R = m.R, serverMs = m.time - Q.at;
  let r;
  if (P.kind === 'bot') r = { ok: !!botRight, ms: Math.min(serverMs, Q.lim), timeout: false, fast: !!botRight && serverMs <= Q.lim * R.FAST_FRACTION };
  else r = ANS.grade({ q: Q.q, ans, clientMs, serverMs, limMs: Q.lim, lagMs: R.ANSWER_LAG_MS, fastFraction: R.FAST_FRACTION });
  // Answer Shield: a wrong answer is forgiven (no pause, streak kept), but still goes in the review
  const shielded = !r.ok && P.shield;
  const keepStreak = P.ans.streak;
  ANS.record(P.ans, r, R.ADAPT_WINDOW);
  if (shielded) { P.shield = false; P.ans.streak = keepStreak; }
  P.q = null;
  const mult = m.ot ? R.OVERTIME_ENERGY_MULT : 1;
  let gain = 0, lock = 0, guess = false, doubled = false;
  if (r.ok) {
    P.guessRun = 0;
    gain = (R.ENERGY_CORRECT + (r.fast ? R.ENERGY_FAST_BONUS : 0)) * mult;
    if (P.double) { P.double = false; doubled = true; gain *= 2; }
    P.energy = Math.min(R.ENERGY_MAX, P.energy + gain);
    P.window = { until: m.time + R.DEPLOY_WINDOW_SEC * 1000, used: 0 };
  } else if (shielded) {
    P.lockUntil = m.time + R.NEXT_QUESTION_DELAY_MS + 600;
    lock = P.lockUntil - m.time;
  } else {
    gain = R.ENERGY_WRONG * mult;
    P.energy = Math.min(R.ENERGY_MAX, P.energy + gain);
    // A quick miss looks like a guess: it pauses longer, and longer again for each quick miss in a row.
    // An honest slow miss always costs just the normal lockout.
    guess = !r.timeout && r.ms <= Q.lim * R.FAST_FRACTION;
    P.guessRun = guess ? (P.guessRun || 0) + 1 : 0;
    lock = Math.min(R.LOCKOUT_MAX_SEC, R.LOCKOUT_SEC + (guess ? R.LOCKOUT_GUESS_EXTRA_SEC + (P.guessRun - 1) * R.LOCKOUT_GUESS_STREAK_SEC : 0)) * 1000;
    P.lockUntil = m.time + lock;
  }
  P.tier = ANS.tierFor(P.ans, R.ADAPT_UP, R.ADAPT_DOWN, P.tier);
  // Hero power: charges after a run of right answers
  if (P.hero) {
    if (r.ok) P.heroRun++; else if (!shielded) P.heroRun = 0;
    if (!P.charged && P.heroRun >= R.HERO_CHARGE_STREAK) { P.charged = true; P.heroRun = 0; send(m, side, 'hero', { charged: true }); evt(m, { k: 'charged', side }); }
  }
  const msg = { qid, ok: r.ok, fast: r.fast, timeout: r.timeout, gain, streak: P.ans.streak, energy: P.energy, window: r.ok ? R.DEPLOY_WINDOW_SEC * 1000 : 0, lock, guess, shielded, doubled };
  if (!r.ok && Q.q) {
    const rv = ANS.reveal(Q.q);
    Object.assign(msg, rv);
    P.missed.push({ prompt: Q.q.prompt, show: showOf(Q.q), ...rv });
  }
  send(m, side, 'result', msg);
  evt(m, { k: 'ans', side, ok: r.ok, fast: r.fast });
  return msg;
}

// Use the hero's power once it is charged
function usePower(m, side) {
  const R = m.R, P = m.p[side];
  if (m.over || m.phase === 'countdown' || !P.hero || !P.charged) return { ok: false, err: 'Not charged yet' };
  const power = R.HEROES[P.hero].power;
  P.charged = false; P.powersUsed++;
  if (power === 'shield') P.shield = true;
  else if (power === 'double') P.double = true;
  else if (power === 'warp') {
    P.warpUntil = m.time + R.WARP_LASTS_SEC * 1000;
    if (P.q) P.q.lim += R.WARP_EXTRA_SEC * 1000; // the question on screen gets the extra time too
  } else if (power === 'surge') P.energy = Math.min(R.ENERGY_MAX, P.energy + R.SURGE_ENERGY);
  evt(m, { k: 'power', side, power });
  const out = { ok: true, power, energy: P.energy, lim: P.q ? P.q.lim : null };
  send(m, side, 'hero', { charged: false, used: power, lim: out.lim });
  return out;
}

// Close the deploy window (player tapped "Next question" or "Save energy")
function closeWindow(m, side) {
  const P = m.p[side]; if (!P.window) return;
  P.window = null; P.nextQAt = m.time + m.R.NEXT_QUESTION_DELAY_MS;
  send(m, side, 'window', { open: false });
}

/* ---------- deploying ---------- */
function deploy(m, side, type, lane) {
  const R = m.R, P = m.p[side], U = R.UNITS[type];
  if (m.over || m.phase === 'countdown') return { ok: false, err: 'Not yet' };
  if (!U || !P.deck.includes(type)) return { ok: false, err: 'That unit isn\'t in your deck' };
  if (!R.LANES.includes(lane)) return { ok: false, err: 'Pick a route' };
  if (!P.window || m.time > P.window.until) return { ok: false, err: 'Answer a question first' };
  if (P.energy + 1e-9 < U.cost) return { ok: false, err: 'Not enough energy' };
  if (m.units.filter(u => u.side === side).length + U.count > R.MAX_UNITS_PER_SIDE) return { ok: false, err: 'Too many units on the field' };
  P.energy -= U.cost; P.window.used++;
  P.deployed[type] = (P.deployed[type] || 0) + 1; P.deployCount++;
  const ids = [];
  for (let i = 0; i < U.count; i++) ids.push(spawn(m, side, type, lane, i, U.count));
  evt(m, { k: 'deploy', side, type, lane, ids });
  // Out of energy for anything? The window closes on its own and the next question comes.
  const cheapest = Math.min(...P.deck.map(t => R.UNITS[t].cost));
  if (P.energy + 1e-9 < cheapest) closeWindow(m, side);
  return { ok: true, ids, energy: P.energy };
}

function spawn(m, side, type, lane, i = 0, n = 1) {
  const U = m.R.UNITS[type];
  // Three files. The middle soldier leads the wedge, with space behind each file.
  const file = n > 1 ? [0,-1,1][i % 3] : 0;
  const home = file * 2.8;
  let start = m.R.SPAWN_AT - Math.floor(i/3)*3.7 - Math.abs(file)*1.15;
  for (const friend of m.units) {
    if (friend.side === side && friend.lane === lane && !!U.flying === friend.flying &&
        Math.abs(friend.row-home)<1.7) start = Math.min(start,posFor(side,friend.x)-3.6);
  }
  const u = { id: m.nextId++, type, side, lane, x: posFor(side, Math.max(1,start)),
    hp: U.hp, max: U.hp, cd: .4, role: U.role, flying: !!U.flying, slot: i,
    born: m.time, home, row: home, busy: 0 };
  m.units.push(u);
  return u.id;
}

/* ---------- combat ---------- */
function alive(s) { return !s.dead && s.hp > 0; }
function canHitStruct(m, u, s) {
  if (!alive(s) || s.side === u.side) return false;
  if (s.kind === 'spire') return s.lane === u.lane;
  // The castle is only reachable once the spire in this lane is down
  const sp = m.structs.find(x => x.side === s.side && x.kind === 'spire' && x.lane === u.lane);
  return !sp || !alive(sp);
}
const canHitAir = U => !!U.flying || U.range > 5;
function pickTarget(m, u, U) {
  let best = null, bd = Infinity, priority = Infinity;
  const aggro = Math.max(U.range, 6);
  if (U.hits === 'any') {
    for (const e of m.units) {
      if (e.side === u.side || e.lane !== u.lane || e.hp <= 0) continue;
      if (e.flying && !canHitAir(U)) continue; // ground fighters can't reach flyers
      const d = Math.hypot(e.x - u.x, (e.row-u.row)*.81);
      // After a breakthrough, turn back to finish a nearby fight.
      if ((e.x-u.x)*dirOf(u.side) < -(u.hookUntil>m.time ? 8 : 4.2)) continue;
      const score = d + Math.abs(e.row-u.row)*.22 - (e.id===u.mark ? .65 : 0);
      if (d <= aggro && score < priority) { priority = score; bd = d; best = e; }
    }
  }
  for (const s of m.structs) {
    if (!canHitStruct(m, u, s)) continue;
    const d = Math.abs(s.x - u.x);
    if (d <= aggro && d < bd) { bd = d; best = s; }
  }
  return best ? { t: best, d: bd } : null;
}
function damage(m, attacker, roleOfAttacker, target, base, bonus) {
  const R = m.R;
  let dmg = base * ((bonus && target.role && bonus[target.role]) || 1);
  if (target.kind === undefined) {
    const TU = R.UNITS[target.type], res = TU.resist && TU.resist[roleOfAttacker];
    if (res) dmg *= res;
  } else if (!target.awake && target.kind === 'castle') target.awake = true;
  dmg = Math.round(dmg);
  target.hp -= dmg;
  if (target.kind) { const P = m.p[attacker.side]; P.dealt = (P.dealt || 0) + dmg; }
  return dmg;
}
// Wind-up, release and contact are distinct simulation times. A projectile
// survives its shooter after release. An interrupted swing does no damage.
function attack(m, u, U, t) {
  const wind = { beetle: 150, archer: 200, elder: 300, koi: 200, rex: 200 }[u.type] || 0;
  const flight = u.kind ? 300 : u.type === 'archer' ? 250 : 0;
  if (!u.kind) u.busy = m.time + wind;
  m.strikes.push({u, U, t, release:m.time+wind, land:m.time+wind+flight, flight});
  evt(m,{k:'wind',from:u.id,to:t.id});
}
function resolveStrikes(m) {
  const waiting = [];
  const hits = [];
  for (const a of m.strikes) {
    const {u,t,flight} = a;
    if (!alive(t) || (!a.sent && !alive(u))) continue;
    if (!a.sent && m.time>=a.release) {
      a.sent = true;
      if (flight) evt(m,{k:'shot',from:u.id,to:t.id,tower:!!u.kind,flight});
    }
    if (m.time<a.land) waiting.push(a);
    else if (flight || t.kind || Math.hypot(t.x-u.x,(t.row-u.row)*.81)<=a.U.range+1.4) hits.push(a);
  }
  m.strikes = waiting;
  // Collect first so simultaneous blows can trade regardless of insertion order.
  for (const {u,U,t} of hits) {
    if (!alive(t)) continue;
    const dmg = damage(m,u,U.role || 'tower',t,U.dmg,U.bonus);
    evt(m,{k:'hit',from:u.id,to:t.id,dmg,weapon:u.type || 'tower',dir:Math.sign(t.x-u.x)||dirOf(u.side),crit:!!U.bonus?.[t.role]});
    if (U.splash) for (const e of m.units) {
      if (e===t || e.side===u.side || e.lane!==u.lane || !alive(e) || e.flying) continue;
      if (Math.hypot(e.x-t.x,e.row-(t.row||0))<=U.splash) {
        const d = damage(m,u,U.role,e,U.dmg*.6,U.bonus);
        evt(m,{k:'hit',from:u.id,to:e.id,dmg:d,splash:1,weapon:u.type,dir:dirOf(u.side)});
      }
    }
  }
}

// Each crossing has a local plane. Row is lateral distance along the deck.
const bound=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
function steer(m,u,dx,dy,step) {
  const r=Math.hypot(dx,dy), k=Math.min(1,step/(r||1));
  u.x=bound(u.x+dx*k,0,100);
  u.row=bound(u.row+dy*k,-4.65,4.65);
  u.moving=r>.04;
}
function advance(m,u,U,t,dt) {
  const dir=dirOf(u.side), step=U.speed*dt*pace(m,u);
  const melee=t && !t.kind && U.range<=5;
  const dx=melee?t.x-u.x:dir*6;
  let goal=melee?t.row:u.home;
  // Slide around a slower ally on approach instead of queuing behind it.
  for(const f of m.units){
    if(f===u || f.side!==u.side || f.lane!==u.lane || f.flying!==u.flying || !alive(f))continue;
    const gap=(f.x-u.x)*dir;
    if(gap<=0 || gap>3.35 || Math.abs(f.row-u.row)>1.6)continue;
    if(f.moving && m.R.UNITS[f.type].speed>=U.speed) continue;
    const side=Math.abs(u.row)>3.5?-Math.sign(u.row):Math.sign(u.row-f.row)||dir;
    goal=bound(f.row+side*2.45,-4.6,4.6);
    break;
  }
  steer(m,u,dx,goal-u.row,step);
}

// The two outside runners arc around the engaged line. The middle reserve
// vaults it. A fixed landing point prevents an endless chase after a runner.
function breakthrough(m,u,U,t,dt){
  const dir=dirOf(u.side);
  if(!u.run && !u.spent && u.type==='beetle' && u.slot>=3 && t && !t.kind &&
      (t.x-u.x)*dir>0 && u.x>14 && u.x<86){
    const lead=m.units.find(f=>f.side===u.side && f.lane===u.lane && alive(f) &&
      (f.x-u.x)*dir>0 && Math.abs(f.x-t.x)<4.5 && !f.flying);
    if(lead){
      const wing=u.slot===3?0:Math.sign(u.home);
      const end=bound(t.x+dir*(wing?2.35:3.2),10,90);
      u.run={end,wing,at:m.time,entry:u.x,row:u.row};
      u.spent=true;
      if(!wing)evt(m,{k:'vault',id:u.id,ms:650});
    }
  }
  if(!u.run)return false;
  const {end,wing,at,entry,row}=u.run;
  const elapsed=m.time-at;
  if(!wing){
    const k=Math.min(1,elapsed/650);
    u.x=entry+(end-entry)*k;
    u.row=row+(dir*1.45-row)*k;
    u.moving=true;
  }else{
    const edge=wing*(4.25+.34*dir*wing);
    steer(m,u,end-u.x,(edge-u.row)*4,U.speed*dt*1.47);
  }
  if((end-u.x)*dir<.05 || elapsed>1250){
    u.run=null;u.hookUntil=m.time+2300;u.mark=null;
  }
  return true;
}

// Relax overlaps in pairs, with equal displacement on both sides. Melee
// fighters keep enough reach to stay engaged after separating.
function separate(m){
  for(let i=0;i<m.units.length;i++){
    const a=m.units[i];
    for(let j=i+1;j<m.units.length;j++){
      const b=m.units[j];
      if(a.lane!==b.lane || a.flying!==b.flying || Math.abs(a.x-b.x)>4 ||
          (a.run && !a.run.wing) || (b.run && !b.run.wing))continue;
      const dx=a.x-b.x, dy=(a.row-b.row)*1.27;
      const d=Math.hypot(dx,dy), same=a.side===b.side;
      const space=same?(a.type==='elder'||b.type==='elder'?3.9:2.98):2.17;
      if(d>=space)continue;
      const force=Math.min(.14,(space-d)*.31);
      const x=force*dx/(d||1);
      const y=force*(dy===0 && same ? (a.id%2?1:-1) : dy/(d||1));
      a.x=bound(a.x+x,0,100);b.x=bound(b.x-x,0,100);
      a.row=bound(a.row+y,-4.65,4.65);b.row=bound(b.row-y,-4.65,4.65);
    }
  }
}

// Menders heal the most hurt friend nearby, and stay a few steps behind the front line
function healer(m, u, U, dt) {
  const dir = dirOf(u.side);
  if (u.cd <= 0) {
    let best = null;
    for (const f of m.units) {
      if (f === u || f.side !== u.side || f.lane !== u.lane || f.hp >= f.max || f.hp <= 0) continue;
      if (Math.abs(f.x - u.x) <= U.healRange && (!best || f.hp / f.max < best.hp / best.max)) best = f;
    }
    if (best) { const h = Math.min(U.heal, best.max - best.hp); best.hp += h; u.cd = U.rate; evt(m, { k: 'heal', from: u.id, to: best.id, amt: Math.round(h) }); }
  }
  const front = m.units.some(f => f !== u && f.side === u.side && f.lane === u.lane && !m.R.UNITS[f.type].heal && (f.x - u.x) * dir > 0 && (f.x - u.x) * dir <= U.keepBack);
  const danger = m.units.some(e => e.side !== u.side && e.lane === u.lane && Math.abs(e.x - u.x) <= 4) || m.structs.some(s => s.side !== u.side && !s.dead && (s.lane === u.lane || !s.lane) && Math.abs(s.x - u.x) <= 6);
  u.moving = !front && !danger;
  if (u.moving) advance(m,u,U,null,dt);
}

function structAttack(m, s, dt) {
  s.cd -= dt; if (s.cd > 0 || !alive(s) || !s.awake) return;
  let best = null, bd = Infinity;
  for (const e of m.units) {
    if (e.side === s.side || e.hp <= 0) continue;
    if (s.lane && e.lane !== s.lane) continue;
    const d = Math.abs(e.x - s.x);
    if (d <= s.range && d < bd) { bd = d; best = e; }
  }
  if (!best) return;
  s.cd = s.rate;
  attack(m,s,s,best);
}

function pace(m, u) {
  const [start, end] = m.R.SPRINT;
  return u.x >= start && u.x <= end && m.R.WORLDS[m.world].fast.includes(u.lane) ? 1.25 : 1;
}

function combat(m, dt) {
  const R = m.R;
  for (const u of m.units) {
    if (u.hp <= 0) continue;
    const U = R.UNITS[u.type];
    u.cd -= dt;
    if (u.busy>m.time) continue;
    if (U.heal) { healer(m, u, U, dt); continue; }
    const tg = pickTarget(m, u, U);
    if(breakthrough(m,u,U,tg?.t,dt))continue;
    u.mark=tg?.t.id;
    // Loose a close shot, then step away at an angle while reloading.
    if(u.type==='archer' && tg && !tg.t.kind && tg.d<5 && u.cd>.48 &&
       posFor(u.side,u.x)>11){
      steer(m,u,-dirOf(u.side)*3,(Math.sign(u.row)||dirOf(u.side))*1.8,U.speed*dt);
      continue;
    }
    if (tg && tg.d <= U.range + (tg.t.kind ? 1.5 : 0)) {
      u.moving = false;
      if (u.cd <= 0) { u.cd = U.rate + (u.slot%3)*.05; attack(m, u, U, tg.t); }
    } else {
      advance(m,u,U,tg?.t,dt);
    }
  }
  separate(m);
  for (const s of m.structs) structAttack(m, s, dt);
  resolveStrikes(m);
  // Remove the fallen
  const dead = m.units.filter(u => u.hp <= 0);
  if (dead.length) {
    for (const u of dead) evt(m, { k: 'die', id: u.id });
    m.units = m.units.filter(u => u.hp > 0);
  }
  for (const s of m.structs) {
    if (!s.dead && s.hp <= 0) {
      s.dead = true; s.hp = 0;
      evt(m, { k: 'down', id: s.id, side: s.side, kind: s.kind, lane: s.lane });
      const P = m.p[other(s.side)]; P.spires = (P.spires || 0) + (s.kind === 'spire' ? 1 : 0);
      if (R.CASTLE_WAKES_ON_SPIRE_LOSS && s.kind === 'spire') { const c = m.structs.find(x => x.side === s.side && x.kind === 'castle'); if (c) c.awake = true; }
      if (s.kind === 'castle') finish(m, other(s.side), 'castle');
    }
  }
}

/* ---------- the practice bot ---------- */
function botThink(m, side) {
  const P = m.p[side], R = m.R, B = P.bot;
  if (B.idle) return;
  if (P.q && B.answerAt != null && m.time >= B.answerAt) { B.answerAt = null; answer(m, side, P.q.qid, null, 0, B.willBeRight); B.actAt = m.time + 400 + m.rng() * 900; }
  if (P.charged) usePower(m, side);
  if (!P.window || B.actAt == null || m.time < B.actAt) return;
  // Decide what to send. It plays by the same energy rules as you.
  const foe = other(side), mine = m.units.filter(u => u.side === side), theirs = m.units.filter(u => u.side === foe);
  const near = lane => theirs.filter(u => u.lane === lane && Math.abs(u.x - posFor(side, 0)) < 62);
  const affordable = t => R.UNITS[t].cost <= P.energy + 1e-9;
  let choice = null;
  // 1. Defend the lane under the most pressure
  const threat = R.LANES.map(l => ({ l, units: near(l), w: near(l).reduce((a, u) => a + R.UNITS[u.type].cost/R.UNITS[u.type].count, 0) - mine.filter(u => u.lane === l).reduce((a, u) => a + R.UNITS[u.type].cost/R.UNITS[u.type].count, 0) * 0.7 })).sort((a, b) => b.w - a.w)[0];
  if (threat.w > 1) {
    const roles = threat.units.map(u => u.role);
    const counters = { tank: 'beetle', siege: 'archer', flyer: 'archer', swarm: 'elder', ranged: 'koi', healer: 'koi' };
    const order = [...roles.map(r => counters[r]), 'archer', 'beetle', 'koi', 'elder', 'rex', 'mender'];
    const t = order.find(x => P.deck.includes(x) && affordable(x));
    if (t) choice = { t, lane: threat.l };
  }
  // 2. Otherwise save up, then push the lane where their spire is weakest
  if (!choice) {
    B.saveTo = B.saveTo || 3 + Math.floor(m.rng() * 5);
    if (P.energy + 1e-9 >= Math.min(B.saveTo, R.ENERGY_MAX)) {
      const spires = m.structs.filter(s => s.side === foe && s.kind === 'spire');
      const lane = R.LANES.slice().sort((a, b) => {
        const ha = (spires.find(s => s.lane === a) || {}).hp || 0, hb = (spires.find(s => s.lane === b) || {}).hp || 0;
        return ha - hb || m.rng() - 0.5;
      })[0];
      const opts = P.deck.filter(affordable);
      const t = opts.length ? opts[Math.floor(m.rng() * opts.length)] : null;
      if (t) { choice = { t, lane }; B.saveTo = null; }
    }
  }
  if (choice) {
    deploy(m, side, choice.t, choice.lane);
    B.actAt = m.time + 500 + m.rng() * 800;
    if (P.window && P.window.used >= 3) closeWindow(m, side);
  } else closeWindow(m, side);
}

/* ---------- the clock ---------- */
function scoreOf(m, side) {
  // Damage dealt to the other side's spires and castle, 0..TOTAL_HP
  return m.structs.filter(s => s.side !== side).reduce((a, s) => a + (s.max - Math.max(0, s.hp)), 0);
}
function finish(m, winner, reason) {
  if (m.over) return;
  m.phase = 'over';
  m.over = { winner, reason, at: m.time };
  for (const side of ['a', 'b']) {
    const P = m.p[side];
    P.q = null; P.window = null;
    send(m, side, 'end', summary(m, side));
  }
}
function summary(m, side) {
  const R = m.R, P = m.p[side], foe = other(side), w = m.over.winner;
  const result = w === side ? 'win' : w ? 'loss' : 'draw';
  const spires = P.spires || 0;
  const trophies = R.TROPHIES[result] + spires * R.TROPHIES.perSpire;
  const pct = s => Math.round(100 * scoreOf(m, s) / R.TOTAL_HP);
  return {
    result, reason: m.over.reason, trophies,
    you: { name: P.name, hero: P.hero, powers: P.powersUsed, right: P.ans.right, wrong: P.ans.wrong + P.ans.timeouts, best: P.ans.best, fast: P.ans.fast, deployed: P.deployCount, damage: pct(side), spires },
    foe: { name: m.p[foe].name, damage: pct(foe), spires: m.p[foe].spires || 0 },
    review: P.missed.slice(0, 30), scene: m.scene,
  };
}

function step(m, dtMs) {
  if (m.over) return;
  const R = m.R, dt = dtMs / 1000;
  m.time += dtMs;
  if (m.phase === 'countdown') {
    if (m.time >= R.COUNTDOWN_SEC * 1000) {
      m.phase = 'live';
      for (const side of ['a', 'b']) ask(m, side);
      if (m.scene === 'victory') spawn(m, 'a', 'rex', 'top'); // tough enough to reach the castle through its arrows
    }
    return;
  }
  m.clock -= dtMs;
  const mult = m.ot ? R.OVERTIME_ENERGY_MULT : 1;
  for (const side of ['a', 'b']) {
    const P = m.p[side];
    P.energy = Math.min(R.ENERGY_MAX, P.energy + dt * mult / R.TRICKLE_EVERY_SEC);
    if (P.q && P.kind === 'human' && m.time - P.q.at > P.q.lim + R.ANSWER_LAG_MS) answer(m, side, P.q.qid, null, P.q.lim);
    if (P.window && m.time > P.window.until) closeWindow(m, side);
    if (!P.q && !P.window && P.nextQAt == null && P.lockUntil && m.time >= P.lockUntil) { P.lockUntil = 0; P.nextQAt = m.time; }
    if (!P.q && !P.window && P.nextQAt != null && m.time >= P.nextQAt) ask(m, side);
    if (P.bot) botThink(m, side);
  }
  if (m.lowend) {
    for (const side of ['a', 'b']) {
      while (m.units.filter(u => u.side === side).length < R.MAX_UNITS_PER_SIDE - 5) { const t = m.p[side].deck[m.nextId % 4], lane = R.LANES[m.units.length % R.LANES.length]; for (let i = 0; i < R.UNITS[t].count; i++) spawn(m, side, t, lane, i, R.UNITS[t].count); }
    }
    for (const s of m.structs) s.hp = s.max; // keep the field busy
  }
  combat(m, dt);
  if (m.over) return;
  if (m.clock <= 0) {
    const a = scoreOf(m, 'a'), b = scoreOf(m, 'b');
    if (a !== b) finish(m, a > b ? 'a' : 'b', 'time');
    else if (!m.ot) { m.ot = true; m.phase = 'overtime'; m.clock = R.OVERTIME_SEC * 1000; evt(m, { k: 'overtime' }); for (const side of ['a', 'b']) send(m, side, 'overtime', {}); }
    else finish(m, null, 'time');
  }
}

// Every player sees the battle from their own castle: they are side a, on the left, and the rival is on the right.
// For the player in seat b that means trading sides, mirroring the field and trading tower ids.
function seatView(m, side) {
  if (side === 'a') return { side: s => s, x: x => x, id: id => id, event: e => e };
  const half = m.structs.length / 2, towers = new Set(m.structs.map(s => s.id));
  const id = n => (!towers.has(n) ? n : n > half ? n - half : n + half);
  const event = e => {
    const o = { ...e };
    if (o.side) o.side = other(o.side);
    if (o.dir) o.dir = -o.dir;
    for (const k of ['id', 'from', 'to']) if (k in o) o[k] = id(o[k]);
    return o;
  };
  return { side: other, x: x => 100 - x, id, event };
}

// What one player is allowed to see right now, from their own side. Never contains a correct answer.
function snapshot(m, side) {
  const P = m.p[side], see = seatView(m, side);
  return {
    elapsed:m.time, t: Math.max(0, Math.ceil(m.clock / 1000)), ms: Math.max(0, m.clock), phase: m.phase, ot: m.ot,
    cd: m.phase === 'countdown' ? Math.max(0, m.R.COUNTDOWN_SEC * 1000 - m.time) : 0,
    e: Math.round(P.energy * 100) / 100,
    win: P.window ? Math.max(0, P.window.until - m.time) : 0,
    lock: P.lockUntil && !P.q ? Math.max(0, P.lockUntil - m.time) : 0,
    streak: P.ans.streak,
    hero: P.hero ? { charged: P.charged, run: P.heroRun, shield: P.shield, double: P.double, warp: Math.max(0, P.warpUntil - m.time) } : null,
    u: m.units.map(u => [u.id, u.type, see.side(u.side), m.R.LANES.indexOf(u.lane), Math.round(see.x(u.x) * 100) / 100, Math.max(0, Math.round(u.hp)), u.moving ? 1 : 0, u.slot, Math.round(u.row*100)/100, u.run?1:0,u.mark||0]),
    foe: { hero: m.p[other(side)].hero, deck: m.p[other(side)].deck },
    s: m.structs.map(s => [see.id(s.id), Math.max(0, Math.round(s.hp)), s.awake ? 1 : 0]),
    ev: m.events.map(see.event),
  };
}
function flushEvents(m) { m.events = []; }

module.exports = { showOf, cleanDeck, usePower, createMatch, step, answer, deploy, closeWindow, snapshot, flushEvents, scoreOf, summary, finish, posFor };
