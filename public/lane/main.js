/* Kingdom Riot: the battle screen. The server runs the battle; this page shows it and sends taps. */
import { W, H, CASTLE_Y, X, TEAM, drawSpire, drawCastle, drawUnit, drawCardIcon, drawCompanion, drawPowerIcon, star4 } from './art.js';
import { sfxx, wake, musicStart, musicStop, duck, setSound, setMusic, SND } from './sound.js';
import { SPRITES, loadArt } from './sprites.js';

import { point, routeLabels } from './terrain.js';
import { createCamera, moveCamera, project, unproject, lookAt, visit, finale, kick, groupsOf, outOfView, FOOT } from './camera.js';
import { drawGround } from './ground.js';
import { drawWeather, drawBranches, bloom, vignette, softDot } from './air.js';
import { keepUp } from './living-ground.js';
import { drawPeeks } from './peeks.js';
import { gesture, weapon, projectile, impact, flourish } from './combat-art.js';
const R = window.LANE_RULES;
let deckTime=0;
function unitPos(x,lane){
  const p=point(S.setup.world,lane,x,deckTime);
  return {x:p.x,y:p.y-10};
}
const box = $('#box'), cv = $('#cv'), ctx = cv.getContext('2d');
const qs = new URLSearchParams(location.search);
const SCENE = qs.get('scene');
document.title = `${R.GAME_NAME} · Blitz Grade`;
$('#title').textContent = R.GAME_NAME;

/* ---------- fit the 1280x720 box to the screen ---------- */
let busyView=false;
function fit() {
  const k = Math.min(innerWidth / W, innerHeight / H);
  box.style.transform = `scale(${k})`;
  // crisp canvas on hi-dpi screens, capped so cheap Chromebooks stay smooth
  const d = Math.min(busyView ? .74 : 2, (window.devicePixelRatio || 1) * k);
  const pw = Math.round(W * d), ph = Math.round(H * d);
  if (cv.width !== pw) { cv.width = pw; cv.height = ph; }
  ctx.setTransform(pw / W, 0, 0, ph / H, 0, 0);
}
addEventListener('resize', fit); fit();

/* ---------- settings ---------- */
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* ignore */ } };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
let reduce = load('kr-reduce', matchMedia('(prefers-reduced-motion: reduce)').matches);
const asked = matchMedia('(prefers-reduced-motion: reduce)');
const syncSettings = () => {
  // Say so when the device, not the player, turned the movement off
  $('#calm').hidden = !(reduce && asked.matches && load('kr-reduce', null) == null);
  box.classList.toggle('reduce', reduce);
  for (const b of [$('#motionB'), $('#motionB2')]) { b.textContent = `Reduce motion: ${reduce ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(reduce)); }
  for (const b of [$('#soundB'), $('#soundB2')]) { b.textContent = `Sound: ${SND.on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(SND.on)); }
  for (const b of [$('#musicB'), $('#musicB2')]) { b.textContent = `Music: ${SND.music ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(SND.music)); }
};
for (const id of ['#motionB', '#motionB2', '#calmB']) $(id).onclick = () => { reduce = !reduce; syncCamera(); store('kr-reduce', reduce); syncSettings(); };
for (const id of ['#soundB', '#soundB2']) $(id).onclick = () => { setSound(!SND.on); syncSettings(); };
for (const id of ['#musicB', '#musicB2']) $(id).onclick = () => { setMusic(!SND.music); syncSettings(); };
syncSettings();

/* ---------- state ---------- */
const S = {
  phase: 'lobby', match: null, snap: null, queue: [],
  slip: 0, slowUntil: 0, units: new Map(), structs: new Map(), fx: [], shots: [], shake: 0,
  q: null, pane: 'q', window: false, energy: R.ENERGY_START, sel: load('kr-card', 'beetle'),
  setup: { subject: load('kr-subject', 'math'), bot: load('kr-bot', 'normal'), world: load('kr-world', 'bloomhaven'), hero: load('kr-hero', 'kaia'), deck: load('kr-deck', R.DECK.slice()) },
  deck: R.DECK.slice(), hero: null, power: null, comp: { a: { mood: 'idle', at: 0 }, b: { mood: 'idle', at: 0 } },
  booms: [], surge: null, fps: 60, frames: 0, fpsAt: performance.now(), lastCount: 0, hitSoundAt: 0, cdShown: null,
};
const INTERP = 100; // ms behind the server, so movement is smooth
const STRUCTS = (() => {
  // ids match the server: each side gets one spire per route followed by its castle
  const m = new Map(); let id = 1;
  for (const side of ['a', 'b']) {
    for (const lane of R.LANES) m.set(id++, { side, kind: 'spire', lane, x: X(side === 'a' ? R.SPIRE_AT : 100 - R.SPIRE_AT), y: point(R.WORLD,lane,R.SPIRE_AT).y - 8, max: R.SPIRE.hp });
    m.set(id++, { side, kind: 'castle', lane: null, x: side === 'a' ? 104 : W - 104, y: CASTLE_Y + 18, max: R.CASTLE.hp });
  }
  return m;
})();
for (const [id, s] of STRUCTS) S.structs.set(id, { ...s, id, hp: s.max, awake: false, dead: false, hitAt: 0 });

/* ---------- cards ---------- */
const cardsEl = $('#cards');
function buildCards(deck) {
  S.deck = deck; cardsEl.innerHTML = '';
  for (const t of deck) {
    const U = R.UNITS[t], b = document.createElement('button');
    b.className = 'card'; b.dataset.unit = t; b.disabled = true;
    b.setAttribute('aria-label', `${U.name}, costs ${U.cost} energy. ${U.tip}`);
    b.innerHTML = `<span class="cost"><b>${U.cost}</b></span><canvas></canvas><span class="cn">${U.short}</span><span class="role">${U.role}</span>`;
    drawCardIcon(b.querySelector('canvas'), t);
    b.onclick = () => pickCard(t, true);
    cardsEl.appendChild(b);
  }
  if (!deck.includes(S.sel)) S.sel = deck[0];
}
buildCards(R.DECK);
const pips = $('#pips'); for (let i = 0; i < R.ENERGY_MAX; i++) pips.appendChild(document.createElement('i'));
function syncCards() {
  const lit = S.window && S.phase === 'live';
  for (const b of cardsEl.children) {
    const U = R.UNITS[b.dataset.unit], can = lit && S.energy + 1e-9 >= U.cost;
    b.classList.toggle('lit', can); b.disabled = !can;
    b.classList.toggle('sel', can && S.sel === b.dataset.unit);
  }
  const ok = lit && S.sel && S.energy + 1e-9 >= R.UNITS[S.sel].cost;
  document.querySelectorAll('.lane').forEach(b => { b.disabled = !ok; });
}
function pickCard(t, tapped) {
  if (!S.window || S.energy + 1e-9 < R.UNITS[t].cost) return;
  S.sel = t; store('kr-card', t); if (tapped) sfxx.select(); syncCards();
}
// The card picked for you after a right answer: your last one if you can afford it, else the best you can
function autoPick() {
  const can = t => S.energy + 1e-9 >= R.UNITS[t].cost;
  if (S.sel && can(S.sel)) return;
  const opts = S.deck.filter(can).sort((a, b) => R.UNITS[b].cost - R.UNITS[a].cost);
  S.sel = opts[0] || S.sel;
}
let lastE = -1;
function syncEnergy(e) {
  S.energy = e; const n = Math.floor(e + 1e-9);
  if (n !== lastE) { $('#eNum').textContent = n; if (n > lastE && lastE >= 0) { const el = $('#energy'); el.classList.remove('gain'); void el.offsetWidth; el.classList.add('gain'); } lastE = n; syncCards(); }
  [...pips.children].forEach((p, i) => { p.className = i < n ? 'on' : i === n ? 'part' : ''; if (i === n) p.style.setProperty('--f', `${Math.round((e - n) * 100)}%`); });
}

/* ---------- the question bar ---------- */
const qt = $('#qt'), qa = $('#qa');
function showPane(p) { S.pane = p; $('#qv').hidden = p !== 'q'; $('#dv').hidden = p !== 'd'; $('#lv').hidden = p !== 'l'; duck(p === 'q' && !!S.q); }
function renderQuestion(m) {
  const q = m.q; S.q = { qid: m.qid, lim: m.lim, at: performance.now() - (m.lim - (m.left || m.lim)), kind: q.kind, picked: null, order: [] };
  showPane('q');
  const show = q.kind === 'cmp' ? `${q.a.h} <span class="blank">___</span> ${q.b.h}` : (q.show || '');
  qt.innerHTML = `<span class="pr">${q.prompt}</span>${show ? ` <span class="show">${show}</span>` : ''}`;
  qt.classList.toggle('long', qt.textContent.length > 70);
  qa.className = q.kind === 'ord' ? 'ord' : '';
  let html = '';
  if (q.kind === 'mc') html = q.choices.map((c, i) => `<button data-i="${i}">${c}</button>`).join('');
  else if (q.kind === 'cmp') html = ['<', '=', '>'].map(s => `<button data-v="${s}" aria-label="${{ '<': 'less than', '=': 'equal to', '>': 'greater than' }[s]}">${s === '<' ? '&lt;' : s === '>' ? '&gt;' : '='}</button>`).join('');
  else if (q.kind === 'ord') html = q.items.map((it, i) => `<button data-o="${i}"><span class="n"></span>${it.h}</button>`).join('');
  qa.innerHTML = html;
  for (const b of qa.children) { const len = b.textContent.length, word = Math.max(...b.textContent.split(/\s+/).map(w => w.length)); b.classList.toggle('long', len > 34 || word > 13); b.classList.toggle('mid', !b.classList.contains('long') && (len > 14 || word > 8)); b.onclick = () => tapAnswer(b); }
}
function tapAnswer(b) {
  const Q = S.q; if (!Q || Q.picked != null) return;
  sfxx.tap();
  if (Q.kind === 'ord') {
    const i = +b.dataset.o; if (Q.order.includes(i)) return;
    Q.order.push(i); b.querySelector('.n').textContent = Q.order.length; b.disabled = true;
    if (Q.order.length < qa.children.length) return;
    Q.picked = Q.order;
  } else Q.picked = b.dataset.i != null ? +b.dataset.i : b.dataset.v;
  b.classList.add('picked');
  for (const x of qa.children) x.disabled = true;
  sock.emit('lane:answer', { qid: Q.qid, ans: Q.picked, ms: Math.round(performance.now() - Q.at) });
}
function onResult(r) {
  if (!S.q || r.qid !== S.q.qid) return;
  const picked = qa.querySelector('.picked');
  if (r.ok) {
    picked && picked.classList.add('ok');
    sfxx.correct(r.fast);
    S.window = true; autoPick();
    $('#dmsg').textContent = r.doubled ? 'Double Strike! Pick a route.' : r.fast ? 'Fast and right! Pick a route.' : 'Right! Pick a route.';
    $('#dgain').textContent = `+${r.gain} energy${r.streak >= 3 ? ` · ${r.streak} in a row!` : ''}`;
    mood('a', 'happy');
    S.winUntil = performance.now() + r.window; S.winLen = r.window;
    setTimeout(() => { if (S.window) { showPane('d'); for (const b of cardsEl.children) if (!b.disabled) { b.classList.remove('wake'); void b.offsetWidth; b.classList.add('wake'); } } }, 220);
    syncEnergy(r.energy); syncCards();
    burst(160 / 2 + 14, 600, '#ffcf4a', 14, 'star');
  } else {
    picked && picked.classList.add('no');
    if (r.shielded) { sfxx.shield(); mood('a', 'spin'); toast('Answer Shield saved you!'); } else { sfxx.wrong(); mood('a', 'sad'); }
    $('#lcor').innerHTML = r.correct;
    $('.miss b').textContent = r.shielded ? 'Shielded!' : r.timeout ? 'Time\'s up.' : r.guess ? 'Too quick! Read it first.' : 'Not quite.';
    $('#lwhy').innerHTML = r.why || '';
    S.lockUntil = performance.now() + r.lock; S.lockLen = r.lock;
    setTimeout(() => showPane('l'), 260);
  }
  S.q = null; duck(false);
}
function waiting(msg = 'Next question…') { showPane('q'); qt.innerHTML = `<span class="pr" style="opacity:.6">${msg}</span>`; qa.innerHTML = ''; S.q = null; }

/* ---------- deploying ---------- */
function deployTo(lane) {
  if (!S.window || !S.sel || S.energy + 1e-9 < R.UNITS[S.sel].cost) return;
  const t = S.sel, pos = unitPos(R.SPAWN_AT, lane);
  // Feel it right away: the portal opens while the server confirms
  sfxx.whoosh(); portal(pos.x, pos.y + 10, 'a');
  sock.emit('lane:deploy', { unit: t, lane }, r => {
    if (!r || !r.ok) { if (r && r.err) toast(r.err); return; }
    syncEnergy(r.energy); S.mine = new Set(r.ids);
  });
}
document.querySelectorAll('.lane').forEach(b => { b.onclick = () => deployTo(b.dataset.lane); });
$('#saveB').onclick = () => { sfxx.tap(); sock.emit('lane:next'); };
cv.addEventListener('pointerdown', e => {
  if (S.pane !== 'd' || !S.window) return;
  const r = cv.getBoundingClientRect(), y = (e.clientY - r.top) * H / r.height;
  if (y > 520) return;
  const spot = unproject(view, (e.clientX - r.left) * W / r.width, y);
  const x = Math.max(10, Math.min(90, (spot.x - 120) / 10.4));
  const distance = lane => Math.abs(spot.y - point(S.setup.world, lane, x, deckTime).y);
  deployTo(R.LANES.slice().sort((a,b)=>distance(a)-distance(b))[0]);
});
addEventListener('keydown', e => {
  if (S.phase !== 'live' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (S.pane === 'q' && S.q && /^[1-6]$/.test(e.key)) { const b = qa.children[+e.key - 1]; if (b && !b.disabled) { e.preventDefault(); b.click(); } }
  else if (S.pane === 'q' && S.q && ['<', '>', '='].includes(e.key)) { const b = qa.querySelector(`[data-v="${e.key}"]`); b && b.click(); }
  else if (S.pane === 'd') {
    if (/^[1-4]$/.test(e.key)) pickCard(S.deck[+e.key - 1], true);
    else if (e.key === 'h' || e.key === 'H') $('#heroB').click();
    else if (['ArrowUp', 'w', 'W', 't', 'T'].includes(e.key)) { e.preventDefault(); deployTo('top'); }
    else if (e.key.toLowerCase()==='c') { e.preventDefault(); deployTo('center'); }
    else if (['ArrowDown', 's', 'S', 'b', 'B'].includes(e.key)) { e.preventDefault(); deployTo('bottom'); }
    else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); $('#saveB').click(); }
  }
});

/* ---------- effects ---------- */
const FXMAX = () => (reduce ? 120 : 420);
// gx, gy: where the effect started, which decides its size on the tilted field
function add(p) { if (S.fx.length < FXMAX()) S.fx.push({ gx: p.x, gy: p.y, ...p }); }
function burst(x, y, col, n = 10, kind = 'spark', speed = 1) {
  n = reduce ? Math.ceil(n / 2) : n;
  for (let i = 0; i < n; i++) { const a = Math.random() * Math.PI * 2, v = (60 + Math.random() * 160) * speed; add({ k: kind, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 380, life: 0, max: 420 + Math.random() * 300, s: 2 + Math.random() * 3, col }); }
}
function portal(x, y, side) {
  const col = side === 'a' ? '#8cc0ff' : '#ffc27a';
  add({ k: 'ring', x, y, life: 0, max: 520, col: '#ffcf4a', r0: 6, r1: 62 });
  add({ k: 'ring', x, y, life: -60, max: 560, col, r0: 4, r1: 44 });
  add({ k: 'flash', x, y, life: 0, max: 380 });
  burst(x, y - 10, '#ffe27a', 14, 'star', 1.1);
  burst(x, y - 10, col, 8, 'spark');
  if (!reduce) S.shake = Math.max(S.shake, side === 'a' ? 5 : 3);
}
function dust(x, y, n = 10, col = 'rgba(230,220,200,.8)') { for (let i = 0; i < (reduce ? n / 2 : n); i++) add({ k: 'dust', x: x + (Math.random() - 0.5) * 40, y: y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 60, vy: -20 - Math.random() * 40, g: 0, life: 0, max: 700 + Math.random() * 500, s: 8 + Math.random() * 12, col }); }
let toastT = 0;
function toast(msg) {
  const b=$('#banner');
  b.className='notice';b.textContent=msg;
  clearTimeout(toastT);toastT=setTimeout(()=>{b.className=''},1500);
}
function bigBanner(msg) {
  const b=$('#banner');
  clearTimeout(toastT);b.textContent=msg;b.className='';
  void b.offsetWidth;b.className='on';
  toastT=setTimeout(()=>{b.className=''},1080);
}


/* ---------- applying server snapshots ---------- */
function posOfId(id) {
  const u = S.units.get(id); if (u) return { x: u.sx, y: u.sy - (u.lift||0) - ({koi:48,beetle:13,elder:36}[u.type]||22), ground: u.sy };
  const s = S.structs.get(id); if (s) return { x: s.x, y: s.y - (s.kind === 'castle' ? 120 : 74), ground: s.y };
  return null;
}
function applySnap(sn, now) {
  S.snap = sn; S.arrival=now;
  const seen = new Set();
  for (const [id, type, side, li, x, hp, moving, slot, row=0, running=0, mark=0] of sn.u) {
    seen.add(id);
    let u = S.units.get(id);
    if (!u) {
      u = { id, type, side, lane: R.LANES[li], x, px: x, tx: x, t0: now, born: now, hp, max: R.UNITS[type].hp, atk: -1e9, hit: -1e9, slot, row, offset:row, seed: Math.random() * 1000 };
      S.units.set(id, u);
      const p = unitPos(x, u.lane);
      u.sx=p.x; u.sy=p.y+10;
      if(!slot && !reduce) setTimeout(() => sfxx.land(type === 'elder' || type === 'rex'), 200);
      if(!slot && !reduce) setTimeout(() => { dust(p.x, p.y + 12, 6); if (!reduce) S.shake = Math.max(S.shake, type === 'elder' ? 6 : 3); }, 220);
    }
    u.running=running;u.mark=mark;
    u.prevRow=u.row; u.row=row; u.px = u.tx; u.tx = x; u.t0 = now; u.hp = hp; u.moving = moving;
  }

  for (const [id, hp, awake] of sn.s) { const s = S.structs.get(id); if (s) { s.hp = hp; s.awake = !!awake; if (hp <= 0) s.dead = true; } }
  for (const e of sn.ev) onEvent(e, now);
  // A lethal shot still needs the target position when the event arrives.
  for (const [id, u] of S.units) if (!seen.has(id)) { if (!u.gone) poof(u); S.units.delete(id); }
  syncEnergy(sn.e);
}
function poof(u) { burst(u.sx || 0, (u.sy || 0) - 16, '#ffffff', 10, 'spark', 0.7); dust(u.sx || 0, u.sy || 0, 5); }
function onEvent(e, now) {
  if(e.k==='vault'){
    const u=S.units.get(e.id);
    if(u && !reduce){u.jump=now;u.airMs=e.ms;sfxx.whoosh()}
    return;
  }
  if (e.k === 'deploy' && e.side === 'b') { const p = unitPos(100 - R.SPAWN_AT, e.lane); portal(p.x, p.y + 10, 'b'); sfxx.whoosh(); }
  else if (e.k === 'wind') {
    const u=S.units.get(e.from), b=posOfId(e.to);
    if(u && b) { u.combo=(u.combo||0)+1; u.atk=now; u.face=Math.sign(b.x-u.sx)||u.face; }
  } else if (e.k === 'shot') {
    const a=posOfId(e.from), b=posOfId(e.to);
    if(!a || !b) return;
    const shooter=S.units.get(e.from)||S.structs.get(e.from);
    S.shots.push({kind:e.tower?'tower':'archer',x0:a.x+(e.tower?0:15*Math.sign(b.x-a.x)),
      y0:a.y,x1:b.x,y1:b.y,g0:a.ground,g1:b.ground,t0:now,d:e.flight,side:shooter.side,to:e.to});
    if(e.tower) sfxx.zap();
  } else if (e.k === 'hit') {
    const u=S.units.get(e.to), s=S.structs.get(e.to), p=posOfId(e.to);
    if(u){ u.push=e.dir; u.force=e.weapon==='elder'?13:e.crit?9:5; }
    if(p && !e.splash) flash(e.weapon,p.x,s && !['archer','tower'].includes(e.weapon)?s.y-28:p.y,now,p.ground);
    if(p && !e.splash && (e.weapon==='elder'||e.weapon==='rex')) kick(camera,.7);
    if(e.crit && p && !reduce) add({k:'bonus',x:p.x,y:p.y-12,life:0,max:550});
    later(e.to,now,e.crit,e.splash?null:e.weapon);
  } else if (e.k === 'die') {
    const u=S.units.get(e.id);
    if(u){
      u.gone=true;
      if(!reduce) fallen.push({...u,fall:now});
      else poof(u);
    }
  }
  else if (e.k === 'down') {
    const s = S.structs.get(e.id); if (!s) return;
    flash(s.kind==='castle'?'rex':'siege',s.x,s.y-48,now,s.y);
    s.fellAt=now; kick(camera,1);
    if(s.kind==='spire') lookAt(camera,s.x,s.y-50,2,now,1100);
    else if(!reduce){
      // The last castle falls in slow motion while the sky darkens. No question is on screen by now.
      finale(camera,s.x+(s.side==='a'?60:-60),s.y-70,now);
      S.slowUntil=performance.now()+2300;
      S.booms=Array.from({length:5},(_,i)=>({at:now+90+i*190,x:s.x+(i%2?1:-1)*(62+i*7),y:s.y-8-(i*31)%60,ground:s.y}));
    }
    s.dead = true; sfxx.crumble(); dust(s.x, s.y, 24); burst(s.x, s.y - 60, '#ffcf4a', 18, 'star');
    if (!reduce) S.shake = 14;
    toast(e.side === 'a' ? (e.kind === 'castle' ? 'Your castle fell!' : 'Your spire fell!') : (e.kind === 'castle' ? 'Castle down!' : 'Spire down!'));
    mood(e.side === 'a' ? 'b' : 'a', 'cheer'); mood(e.side, 'sad');
  } else if (e.k === 'heal') {
    const p = posOfId(e.to), u = S.units.get(e.from); if (u) u.atk = now;
    if (p && u) {
      u.face=Math.sign(p.x-u.sx);
      S.shots.push({kind:'mender',x0:u.sx+20*u.face,y0:u.sy-32,x1:p.x,y1:p.y,g0:u.sy,g1:p.ground,t0:now+215,d:300,to:e.to,side:u.side});
    }
    if (now - S.hitSoundAt > 120) { S.hitSoundAt = now; sfxx.heal(); }
  } else if (e.k === 'power') {
    mood(e.side, 'spin'); sfxx.power(e.power);
    const c = e.side === 'a' ? { x: 104, y: CASTLE_Y } : { x: W - 104, y: CASTLE_Y };
    add({ k: 'ring', x: c.x, y: c.y + 20, life: 0, max: 700, col: '#ffcf4a', r0: 10, r1: 140 });
    burst(c.x, c.y - 60, '#ffe27a', 20, 'star', 1.3);
    lookAt(camera, c.x + (e.side === 'a' ? 150 : -150), c.y - 30, 1.7, now, 1000);
    S.surge = { at: now, side: e.side, y: c.y };
    if (e.side === 'b') toast(`${S.snap && S.snap.foe ? heroName(S.snap.foe.hero) : 'Rival'} used ${powerName(e.power)}!`);
  } else if (e.k === 'charged' && e.side === 'a') { sfxx.charged(); }
  else if (e.k === 'deploy' && e.side === 'a' && e.type === 'koi') { sfxx.flap(); }
  else if (e.k === 'overtime') { bigBanner('Overtime!'); sfxx.overtime(); $('#ot').hidden = false; }
}
function later(id, now, crit, sound) {
  const u = S.units.get(id), s = S.structs.get(id), tgt = u || s; if (!tgt) return;
  if (u) u.hit = now; else s.hitAt = now;
  const p = posOfId(id); if (p) burst(p.x, p.y, crit ? '#ffe27a' : '#ffffff', crit ? 8 : 4, 'spark', 0.6);
  if (sound && now - S.hitSoundAt > 70) { S.hitSoundAt = now; sfxx.strike(sound,!!s || crit); }
}

/* ---------- drawing ---------- */

const fallen = [], blasts = [], FALL_MS = 820;
const camera=createCamera();
let view=moveCamera(camera,{live:false},0,0);
function syncCamera(){
  const b=$('#focusB');
  b.setAttribute('aria-pressed',String(camera.on));
  b.textContent=camera.on?'◉ Live':'▦ Map';
  b.title=camera.on?'Following the battle • Switch to full map':'Full map • Follow the battle';
}
syncCamera();
$('#focusB').onclick=()=>{camera.on=!camera.on;syncCamera()};
// What the camera needs to know about the battle right now
function sceneNow(now,choosing){
  const sn=S.snap;
  return {
    live:S.phase==='live', reduce, choosing, lanes:R.LANES,
    countdown:sn?sn.cd:R.COUNTDOWN_SEC*1000, countdownFrom:R.COUNTDOWN_SEC*1000, elapsed:sn?sn.elapsed:0,
    castleY:S.structs.get(4).y,
    routeY:(lane,x)=>point(S.setup.world,lane,(x-120)/10.4,deckTime).y,
    units:[...S.units.values()].map(u=>({lane:u.lane,side:u.side,x:u.sx,y:u.sy,fighting:now-u.atk<1500||now-u.hit<1500})),
  };
}
// Draw upright art at a spot on the tilted ground: f uses plain map coordinates.
function stand(c,x,y,f){
  const p=project(view,x,y);
  if(p.x<-420||p.x>W+420||p.y<-60||p.y>H+260)return;
  c.save();c.translate(p.x,p.y);c.scale(p.s,p.s);c.translate(-x,-y);f();c.restore();
}
// A stable overview keeps attacks on other roads visible in follow mode.
function navigatorStrip(c){
  if(view.z<1.15)return;
  c.save();c.translate(511,461);
  c.fillStyle='#101c36e6';c.strokeStyle='#ffde87';c.lineWidth=1.6;
  c.beginPath();c.roundRect(0,0,258,50,15);c.fill();c.stroke();
  for(const [i,l] of R.LANES.entries()){
    const project=y=>3+y*.092;
    c.beginPath();
    for(let d=0;d<=100;d+=2)c.lineTo(15+2.28*d,project(point(S.setup.world,l,d,deckTime).y));
    c.strokeStyle=l===camera.lane?'#ffe294':'#acbed4a0';c.lineWidth=1.5;c.stroke();
    for(const u of S.units.values())if(u.lane===l){
      const x=15+228*u.tx/100,y=project(u.sy);
      if(u.side==='a'){c.fillStyle='#69cdff';c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill()}
      else{c.save();c.translate(x,y);c.rotate(.7854);c.fillStyle='#ff932e';c.fillRect(-3,-3,6,6);c.restore()}
    }
  }
  c.strokeStyle='#fff';c.lineWidth=1;
  c.beginPath();c.rect(3,3,252,44);c.clip();
  c.beginPath();
  for(const [sx,sy] of [[0,78],[W,78],[W,520],[0,520]]){const p=unproject(view,sx,sy);c.lineTo(15+228*(p.x-120)/1040,3+p.y*.092)}
  c.closePath();c.stroke();
  c.restore();
}
function flash(kind,x,y,at,ground=y){
  if(!Number.isFinite(x+y))return;
  if(blasts.length>=32)blasts.shift();
  blasts.push({kind,x,y,at,ground,life:kind==='siege'?940:kind==='rex'?640:420});
}
function drawParticle(c,p,f){
  const k = p.life / p.max;
  if(p.k==='bonus'){
    c.save();c.globalAlpha=1-k*k;c.translate(p.x,p.y-39*easeOut(k));c.rotate(-.12);
    c.font='900 italic 15px system-ui';c.textAlign='center';c.lineWidth=3;
    c.strokeStyle='#793522';c.fillStyle='#ffec83';c.strokeText('Strong!',0,0);c.fillText('Strong!',0,0);c.restore();return;
  }
  if (p.k === 'ripple') { c.strokeStyle = p.col; c.globalAlpha = 0.55 * (1 - k); c.lineWidth = 1.2; for (const q of [k, k - 0.25]) if (q > 0) { const r = p.r0 + (p.r1 - p.r0) * easeOut(q); c.beginPath(); c.ellipse(p.x, p.y, r, r * 0.4, 0, 0, Math.PI * 2); c.stroke(); } c.globalAlpha = 1; return; }
  if (p.k === 'ring') { c.strokeStyle = p.col; c.globalAlpha = 1 - k; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.ellipse(p.x, p.y, p.r0 + (p.r1 - p.r0) * easeOut(k), (p.r0 + (p.r1 - p.r0) * easeOut(k)) * 0.42, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; return; }
  if (p.k === 'flash') { c.globalAlpha = (1 - k) * 0.9; star4(c, p.x, p.y - 40, 26 + 40 * easeOut(k), '#fff6c8', null); c.globalAlpha = (1 - k) * 0.5; c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(p.x, p.y - 30, 30 + 30 * k, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; return; }
  p.vy += (p.g || 0) * f; p.x += p.vx * f; p.y += p.vy * f;
  c.globalAlpha = 1 - k;
  if (p.k === 'star') star4(c, p.x, p.y, p.s * 2.2, p.col, null);
  else if (p.k === 'plus') { c.fillStyle = p.col; c.fillRect(p.x - 1.5, p.y - p.s, 3, p.s * 2); c.fillRect(p.x - p.s, p.y - 1.5, p.s * 2, 3); }
  else if (p.k === 'glow') { c.globalCompositeOperation = 'lighter'; c.drawImage(softDot(p.col), p.x - p.s * 1.6, p.y - p.s * 1.6, p.s * 3.2, p.s * 3.2); c.globalCompositeOperation = 'source-over'; }
  else if (p.k === 'dust') { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.s * (0.6 + k), 0, Math.PI * 2); c.fill(); }
  else { c.fillStyle = p.col; c.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  c.globalAlpha = 1;
}
const SIZES={elder:.67,archer:.78,beetle:.85,rex:.86,koi:.85,mender:.88};
// How each fighter carries its weight: bounce height, rocking, and how much it squashes
const HEFT={beetle:[3,.05,.05],archer:[5,.05,.06],rex:[8,.085,.08],elder:[5,.07,.045],koi:[0,.04,.05],mender:[7,.08,.09]};
function weight(u,now,phase){
  if(reduce)return {up:0,tilt:0,sx:1,sy:1};
  const [hop,rock,give]=HEFT[u.type]||[4,.05,.05], size=SIZES[u.type]||1;
  let up=0,tilt=0,sy=1+.018*Math.sin(now/310+u.seed);   // breathing
  if(u.moving){
    const step=u.travel/size/(SPRITES.man?.units?.[u.type]?.stride||40)*Math.PI*2, air=Math.abs(Math.sin(step));
    up=hop*air; tilt=rock*Math.sin(step); sy=1-give+give*1.7*air;
  }
  if(phase>=0 && phase<1){   // crouch, spring, settle
    const crouch=Math.sin(Math.PI*Math.min(1,phase/.34)), spring=phase>.3?Math.sin(Math.PI*Math.min(1,(phase-.3)/.45)):0;
    sy*=1-.13*crouch+.15*spring; tilt+=-.12*crouch+.17*spring;
  }
  const hurt=(now-u.hit)/260;
  if(hurt>=0 && hurt<1) sy*=1-.17*Math.sin(Math.PI*hurt)*(1-hurt*.4);
  return {up,tilt,sx:1/Math.sqrt(sy)**1.2,sy};
}
const attackPhase=(u,now)=>(now-u.atk)/(SPRITES.man?.units?.[u.type]?.attackMs||300);
const poseOf=(u,now,size)=>({t:now+u.seed,travel:u.travel/size,walk:u.moving?1:0,atk:now-u.atk,hit:now-u.hit,born:now-u.born,f:u.face||(u.side==='a'?1:-1)});
function castShadow(c,u,now){
  const size=SIZES[u.type]||1, high=u.lift+(u.type==='koi'?30:0);
  c.globalAlpha=.34*Math.min(1,(now-u.born)/300);
  SPRITES.shadow(c,u.type,u.side,u.sx+high*.62,u.sy+2+high*.36,poseOf(u,now,size),size);
}
// Feet kick up the ground they walk on
const FOOTING={bloomhaven:'#e9ddb8',glassjungle:'#8ffcf0',goldenmonsoon:'#d8b6d8',sunspire:'#f3d49a'};
function footfalls(u,world,now){
  if(reduce||busyView||!u.moving||u.lift>4||u.type==='koi')return;
  const beat=Math.floor(u.travel/(u.type==='elder'?17:u.type==='rex'?20:26));
  if(beat===u.beat)return; u.beat=beat;
  if(world==='bloomhaven'&&u.lane==='center'&&u.cur>30&&u.cur<70) add({k:'ripple',x:u.sx,y:u.sy+4,life:0,max:900,col:'#dffff8',r0:3,r1:u.type==='elder'?44:24});
  else for(let i=0;i<(u.type==='beetle'?1:3);i++) add({k:'dust',x:u.sx-u.face*6+(Math.random()-.5)*12,y:u.sy+2,vx:-(u.face||1)*(14+Math.random()*22),vy:-10-Math.random()*16,g:0,life:0,max:460+Math.random()*260,s:3+Math.random()*(u.type==='elder'||u.type==='rex'?6:3),col:FOOTING[world]+'88'});
  if(u.type==='elder'){kick(camera,.22);S.shake=Math.max(S.shake,1.6)}
}
// Damaged towers smoke, then burn
function burning(s,now){
  const left=s.hp/s.max; if(reduce||s.dead||left>.6||now-(s.puff||0)<(left<.3?70:150))return; s.puff=now;
  const big=s.kind==='castle', x=s.x+(Math.random()-.5)*(big?90:18), y=s.y-(big?60+Math.random()*70:58);
  add({k:'dust',x,y,gy:s.y,gx:s.x,vx:16,vy:-34-Math.random()*20,g:0,life:0,max:1100,s:5+Math.random()*(big?9:4),col:'#3a324a99'});
  if(left<.38) add({k:'glow',x,y:y+6,gy:s.y,gx:s.x,vx:6,vy:-40-Math.random()*30,g:0,life:0,max:520,s:7+Math.random()*(big?8:3),col:'#ff8b2e'});
}
// Blasts, shots and hero powers light the ground around them, brightest first
const SHINE={siege:[1,.5,.18],rex:[1,.5,.18],elder:[1,.8,.35],koi:[.35,.9,1],archer:[.5,1,1],beetle:[1,1,.55],mender:[.35,1,.6],tower:[.85,.7,1]};
function lightsNow(now){
  const out=[];
  for(const f of blasts){const k=(now-f.at)/f.life; if(k>=0&&k<1) out.push({x:f.x,y:f.ground,reach:f.kind==='siege'?300:f.kind==='rex'||f.kind==='elder'?210:120,power:(1-k)*(f.kind==='siege'?1.1:.5),rgb:SHINE[f.kind]||SHINE.beetle})}
  for(const p of S.shots){const k=(now-p.t0)/p.d; if(k>=0&&k<1&&p.kind!=='archer') out.push({x:p.x0+(p.x1-p.x0)*k,y:p.g0+(p.g1-p.g0)*k,reach:100,power:.6,rgb:p.kind==='mender'?SHINE.mender:p.side==='a'?[.3,.75,1]:[1,.55,.2]})}
  if(S.surge){   // a wave of gold rolls out from the hero's castle
    const k=(now-S.surge.at)/1100;
    if(k<1) out.push({x:S.surge.side==='a'?80+k*900:1200-k*900,y:S.surge.y,reach:330,power:1.4*(1-k),rgb:S.surge.side==='a'?[.75,.85,1]:[1,.7,.35]});
    else S.surge=null;
  }
  return reduce?[]:out.sort((a,b)=>b.power*b.reach-a.power*a.reach);
}
// A tower that just fell drops into the ground behind its own rubble
function sinking(c,s,now){
  const long=s.kind==='castle'?1100:620, k=(now-(s.fellAt??-1e9))/long;
  if(k>=1||reduce)return;
  c.save();c.beginPath();c.rect(s.x-260,s.y-420,520,430);c.clip();
  c.translate(s.x+Math.sin(now*.09)*3*(1-k),s.y+(s.kind==='castle'?250:110)*k*k);c.rotate((s.side==='a'?-1:1)*k*k*.16);c.translate(-s.x,-s.y);
  SPRITES.building(c,s.kind,s.side,s.x,s.y,false);c.restore();
}
// One castle, spire, companion or unit, in map coordinates
function drawItem(c,it,now){
  if (it.comp) { const M = it.M, k = Math.min(1, (now - M.at) / 1200); if (k >= 1) M.mood = 'idle'; drawCompanion(c, it.comp, it.comp === 'a' ? 169 : W - 169, it.y, now, reduce && M.mood !== 'idle' ? 'idle' : M.mood, k, 1); return; }
  if (it.s) { const s = it.s;
    c.save();c.translate(s.x,s.y);
    const scale=s.kind==='castle'?.78:.76;
    c.scale(scale,scale);c.translate(-s.x,-s.y);
    if (s.kind === 'castle') drawCastle(c, s.side, s.x, s.y, s.hp / s.max, s.dead, s.awake, now, s.hitAt); else drawSpire(c, s.side, s.x, s.y, s.hp / s.max, s.dead, now, s.hitAt); if(s.dead) sinking(c,s,now); c.restore();return; }
  const u = it.u;
  const size=SIZES[u.type]||1;
  if(u.gone){
    // Knocked into the air, one bounce, then gone in a drift of sparks
    const k=(now-u.fall)/FALL_MS, dir=u.push||(u.side==='a'?-1:1), a=Math.min(1,k/.5);
    const high=a<1?Math.sin(Math.PI*a)*(u.type==='elder'?14:34):Math.abs(Math.sin(Math.PI*Math.min(1,(k-.5)/.2)))*7;
    c.save(); c.globalAlpha=Math.min(1,(1-k)/.28);
    c.translate(u.sx+dir*(1-(1-Math.min(1,k/.7))**2)*46,u.sy-high+4*a);
    c.rotate(dir*1.5*(1-(1-a)**2)); c.scale(size,size);
    drawUnit(c,u.type,u.side,0,0,{t:now,walk:0,atk:1000,hit:now-u.fall,born:9999,f:u.face||-dir});
    c.restore(); return;
  }
  if (SPRITES.img['unit:' + u.type + ':' + u.side]) {
    c.save(); c.translate(u.sx,u.sy+2); c.scale(size,size);
    c.fillStyle='#20203644'; c.beginPath();c.ellipse(-7,1,21,6,-.13,0,Math.PI*2);c.fill();
    c.scale(.56,.56);
    c.fillStyle = TEAM[u.side].main; c.strokeStyle='#fff'; c.lineWidth=1.5;
    c.beginPath();
    if (u.side === 'a') c.ellipse(0,0,14,5,0,0,Math.PI*2);
    else { c.moveTo(-16,0); c.lineTo(0,-6); c.lineTo(16,0); c.lineTo(0,6); c.closePath(); }
    c.fill(); c.stroke(); c.restore();
  }
  const face=u.face || (u.side==='a'?1:-1);
  const phase=attackPhase(u,now), body=weight(u,now,phase);
  const move=gesture(c,u.type,phase,face,reduce);
  const target=S.units.get(u.mark);
  const combo=!reduce && u.combo%2===0 && phase<1 && phase>=0 && ['beetle','elder','koi'].includes(u.type);
  const slash=combo?Math.sin(phase*Math.PI):0;
  if(target && phase<1 && phase>=0 && !reduce && ['beetle','elder','koi'].includes(u.type)){
    const contact=Math.sin(Math.PI*Math.min(1,Math.max(0,(phase-.24)/.46)));
    move.dy+=Math.max(-22,Math.min(22,(target.sy-u.sy)*.73))*contact;
    move.dx*=Math.min(1,Math.abs(target.sx-u.sx)/20);
  }
  const recoil=reduce?0:Math.sin(Math.PI*Math.min(1,(now-u.hit)/205))*(u.force||5);
  const ax=u.sx+move.dx+recoil*(u.push||-face), ay=u.sy+move.dy-recoil*.4-u.lift+slash*5;

  c.save();c.translate(ax,ay);c.rotate(recoil*.014*(u.push||-face)+face*(u.pitch+u.lean+slash*.27+body.tilt));c.translate(0,-body.up*size);c.scale(size*body.sx,size*body.sy);
  if(!reduce)flourish(c,u,face,phase,now);
  drawUnit(c, u.type, u.side, 0, 0, poseOf(u,now,size));
  if(!reduce){
    if(combo){c.translate(0,u.type==='elder'?-84:u.type==='koi'?-118:-38);c.scale(1,-1)}
    weapon(c,u.type,0,u.type==='koi'?-38:0,face,phase);
  }
  c.restore();
  if (u.hp < u.max) { const w = u.type === 'elder' ? 46 : 30, top = { beetle: 34, archer: 62, rex: 61, elder: 97, koi: 84, mender: 49 }[u.type]; bar(c, u.side, u.sx, u.sy - u.lift - top*size, w*size, u.hp / u.max); }
}
function draw(now, dt, real) {
  const world=S.setup.world, fast=R.WORLDS[world].fast;
  const c = ctx;
  c.save();
  const choosing=S.pane==='d' && S.window && !camera.finale;
  c.fillStyle='#101d38';c.fillRect(0,0,W,H);
  deckTime=reduce?0:S.snap?(S.snap.elapsed||0)+Math.min(50,Math.max(0,now-S.arrival)):now;
  const scene=sceneNow(now,choosing);
  view=moveCamera(camera,scene,now,real);
  const unseen=camera.on && scene.live && !camera.finale ? outOfView(view,groupsOf(scene)) : [];
  if (S.shake > 0.3 && !reduce) { c.translate((Math.random() - 0.5) * S.shake, (Math.random() - 0.5) * S.shake); }
  S.shake *= Math.pow(0.002, dt / 1000);
  if(view.roll){c.translate(640,290);c.rotate(view.roll);c.scale(1.08,1.08);c.translate(-640,-290)}
  const dark=camera.finale?Math.min(1,(now-camera.finale.at)/260):0;
  drawGround(c,view,{world,routes:R.LANES,fast,time:deckTime,choosing,dark,lights:lightsNow(now)});
  if(!reduce) drawWeather(c,view,world,now,false,busyView);
  // structures and units, back to front
  const items = [];
  for (const s of S.structs.values()) { burning(s,now); items.push({ y: s.y - (s.kind === 'castle' ? 30 : 0), s }); }
  for (const u of S.units.values()) {
    const k = Math.min(1, (now - u.t0) / (1000 / R.TICK_HZ));
    u.cur = u.px + (u.tx - u.px) * k;
    const p=unitPos(u.cur,u.lane);
    u.offset=u.prevRow+(u.row-u.prevRow)*k;
    const breadth=Math.max(.5,Math.min(1,(Math.min(u.cur,100-u.cur)-15)/20));
    u.sx=p.x; u.sy=p.y+10+u.offset*(world==='glassjungle'||world==='bloomhaven'?5.6:8.6)*breadth;
    const jump=Math.min(1,(now-(u.jump??-10000))/(u.airMs||650));
    u.lift=reduce?0:4*jump*(1-jump)*55;
    if(!reduce && u.moving && u.type!=='koi' && u.cur>25 && u.cur<75 && world==='bloomhaven' && u.lane==='center'){
      u.lift+=12*Math.sin((u.sx-644)*Math.PI/76)**2;
    }
    if(jump===1 && u.jump!=null){dust(u.sx,u.sy,3);u.jump=null}
    u.pitch=u.lift?Math.sin(2*Math.PI*jump)*-.46:0;
    // Advance the stride by screen distance, including the sloped approaches.
    const dx = u.sx - (u.lastX ?? u.sx);
    const carry=point(world,u.lane,u.cur,u.lastClock??deckTime).y;
    const dy=u.sy-(u.lastY??u.sy)-(p.y+10-carry);
    u.lastClock=deckTime;
    u.lean=reduce?0:Math.max(-.24,Math.min(.24,(u.lean||0)*.75+dy*.05));
    u.travel = (u.travel ?? u.seed * .06) + Math.hypot(dx, dy);
    u.lastX = u.sx; u.lastY = u.sy;
    const target=S.units.get(u.mark);
    if(target && !u.running && Math.abs(target.tx-u.tx)>.23) u.face=Math.sign(target.tx-u.tx);
    else if(u.moving && Math.abs(dx)>.1 && now-u.atk>320)u.face=Math.sign(dx);
    if(u.running && !reduce && now-(u.trail||0)>46){
      u.trail=now;
      add({k:'spark',x:u.sx,y:u.sy-9-u.lift,vx:u.side==='a'?-45:45,vy:8,g:45,life:0,max:230,s:4,col:'#fff9b7'});
    }
    footfalls(u,world,now);
    items.push({ y: u.sy, u });
  }
  for (const side of ['a', 'b']) { const M = S.comp[side]; items.push({ y:S.structs.get(side==='a'?4:8).y+53,comp:side,M }); }
  for(let i=fallen.length-1;i>=0;i--){
    const u=fallen[i];
    if(now-u.fall>=FALL_MS){
      for(let j=0;j<7;j++)add({k:'glow',x:u.sx+(u.push||1)*46+(Math.random()-.5)*34,y:u.sy-4-Math.random()*16,vx:(Math.random()-.5)*20,vy:-26-Math.random()*40,g:0,life:0,max:700+Math.random()*400,s:4+Math.random()*4,col:u.side==='a'?'#7fc4ff':'#ffb35c'});
      fallen.splice(i,1);
    }
    else items.push({y:u.sy-4,u});
  }
  items.sort((a, b) => a.y - b.y);
  for(const {u,s} of items){
    if(s && s.kind==='spire' && !s.dead) stand(c,s.x,s.y,()=>SPRITES.buildingShadow(c,'spire',s.side,s.x,s.y,.76));
    if(u && !u.gone) stand(c,u.sx,u.sy,()=>castShadow(c,u,now));
  }
  for (const it of items) {
    const at=it.u?{x:it.u.sx,y:it.u.sy}:it.s||{x:it.comp==='a'?169:W-169,y:it.y};
    stand(c,at.x,at.y,()=>drawItem(c,it,now));
  }
  for(const b of S.booms) if(now>=b.at){flash('beetle',b.x,b.y,now,b.ground);dust(b.x,b.y+30,4);b.done=true}
  S.booms=S.booms.filter(b=>!b.done);
  // projectiles
  for(const p of S.shots){
    if(now<p.t0)continue;
    if(p.kind==='archer'&&!p.released){sfxx.shot();p.released=true}
    const dest=posOfId(p.to);
    if(dest){p.x1=dest.x;p.y1=dest.y;p.g1=dest.ground}
    const k=(now-p.t0)/p.d;
    if(k>=1){
      if(p.kind==='mender')flash(p.kind,p.x1,p.y1,now,p.g1);
    }else stand(c,p.x0+(p.x1-p.x0)*k,p.g0+(p.g1-p.g0)*k,()=>projectile(c,p.kind,p.x0,p.y0,p.x1,p.y1,k,p.side));
  }
  S.shots=S.shots.filter(p=>now-p.t0<p.d);
  for(let i=blasts.length-1;i>=0;i--){
    const f=blasts[i], k=(now-f.at)/f.life;
    if(k>=1)blasts.splice(i,1);
    else if(k<0)continue;
    else stand(c,f.x,f.ground,()=>impact(c,f.kind,f.x,f.y,k,reduce));
  }
  // particles
  const f = dt / 1000;
  S.fx = S.fx.filter(p => (p.life += dt) < p.max);
  for (const p of S.fx) if (p.life >= 0) stand(c,p.gx,p.gy,()=>drawParticle(c,p,f));
  if(!reduce && !busyView){
    if(!choosing) drawBranches(c,view,world,now);
    drawWeather(c,view,world,now,true,false);
  }
  c.restore();
  if(!busyView) bloom(c,.26);
  vignette(c);
  if(choosing)routeLabels(c,world,fast,deckTime,view);
  drawPeeks(c,unseen,view,now,{world,reduce,items,paint:(cc,it)=>drawItem(cc,it,now),visit:g=>visit(camera,g.lane,g.x,performance.now()-S.slip)});
  navigatorStrip(c);
}
const easeOut = k => 1 - (1 - k) * (1 - k);
function bar(c, side, x, y, w, frac) {
  c.fillStyle = 'rgba(10,15,35,.8)'; c.fillRect(x - w / 2 - 1, y - 1, w + 2, 6);
  c.fillStyle = side === 'a' ? '#4f93ff' : '#ff8a1f'; c.fillRect(x - w / 2, y, w * Math.max(0, frac), 4);
}

/* ---------- HUD ---------- */
function hud(now) {
  const sn = S.snap; if (!sn) return;
  const t = sn.t, el = $('#clock');
  el.textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  el.parentElement.classList.toggle('hurry', t <= 20);
  const hpOf = side => { let a = 0; for (const s of S.structs.values()) if (s.side === side) a += Math.max(0, s.hp); return a / R.TOTAL_HP; };
  $('#youHp').style.width = `${hpOf('a') * 100}%`; $('#foeHp').style.width = `${hpOf('b') * 100}%`;
  syncHero(sn.hero);
  // countdown
  if (sn.cd > 0) { const n = Math.ceil(sn.cd / 1000); if (S.cdShown !== n) { S.cdShown = n; bigBanner(String(n)); sfxx.countdown(false); } }
  else if (S.cdShown && S.cdShown > 0 && sn.phase !== 'countdown') { S.cdShown = 0; bigBanner('Riot!'); sfxx.countdown(true); }
  // timers in the bar
  if (S.q) $('#qbar').style.width = `${Math.max(0, 100 - (now - S.q.at) / S.q.lim * 100)}%`;
  if (S.pane === 'd') $('#wbar').style.width = `${Math.max(0, (S.winUntil - now) / S.winLen * 100)}%`;
  if (S.pane === 'l') $('#lbar').style.width = `${Math.max(0, (S.lockUntil - now) / S.lockLen * 100)}%`;
}

/* ---------- main loop ---------- */
let lastT = performance.now();
function frame(now) {
  const dt = Math.min(100, now - lastT); lastT = now;
  // Pictures run on their own clock, so the finish can play in slow motion. Question timers never use it.
  const slow = now < S.slowUntil ? 0.32 : 1, step = dt * slow;
  S.slip += dt - step; const shown = now - S.slip;
  while (S.queue.length && S.queue[0].due <= now) {
    const {sn,due}=S.queue.shift();
    applySnap(sn,shown);
    for(const u of S.units.values())u.t0=due-S.slip;
  }
  if(S.phase!=='lobby' || now-(S.lobbyFrame||-1000)>120){
    draw(shown,step,dt);
    if(S.phase==='lobby')S.lobbyFrame=now;
  }
  hud(now);
  S.frames++;
  if (now - S.fpsAt > 1000) {
    S.fps = Math.round(S.frames * 1000 / (now - S.fpsAt));
    if (S.phase === 'live' && !document.hidden) keepUp(S.fps);
    S.frames = 0; S.fpsAt = now;
    // Reduce only the canvas resolution under sustained load. DOM questions
    // and controls stay sharp, and the server still runs at its usual cadence.
    const busy=S.phase==='live' && S.units.size>(busyView?20:35) && (busyView || S.fps<28);
    if (busy!==busyView) { busyView=busy; fit(); }
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For automated tests: live state, never the answer
window.__LANES__ = {
  get state() {
    return {
      phase: S.phase, energy: S.energy, window: S.window, pane: S.pane,
      camera:{following:camera.on,x:view.x,y:view.y,zoom:view.z,tilt:view.tilt,lane:camera.lane}, world:S.setup.world, fps: S.fps, clock: S.snap && S.snap.t,
      qid: S.q && S.q.qid, units: [...S.units.values()].map(u => ({ id: u.id, type: u.type, side: u.side, lane: u.lane, x: u.tx, hp: u.hp })),
      towers: [...S.structs.values()].map(s => ({ id: s.id, side: s.side, kind: s.kind, lane: s.lane, hp: s.hp })),
      result: S.result || null,
    };
  },
};

/* ---------- network ---------- */
const sock = io('/lane', { transports: ['websocket', 'polling'] });
sock.on('lane:snap', sn => { S.queue.push({ due: performance.now() + INTERP, sn }); if (S.queue.length > 12) S.queue.splice(0, S.queue.length - 12); });
sock.on('lane:q', m => { if (S.phase === 'live') { S.window = false; syncCards(); renderQuestion(m); } });
sock.on('lane:result', onResult);
sock.on('lane:window', m => { if (!m.open) { S.window = false; syncCards(); waiting(); } });
sock.on('lane:overtime', () => {});
sock.on('lane:hero', m => { if (m.used === 'warp' && S.q && m.lim) S.q.lim = m.lim; });
sock.on('lane:end', showEnd);
sock.on('disconnect', () => { if (S.phase === 'live') $('#net').hidden = false; });
sock.on('connect', () => {
  if (S.phase !== 'live' || !S.match) return;
  sock.emit('lane:resume', { id: S.match.id, key: S.match.key }, r => {
    $('#net').hidden = true;
    if (!r || !r.ok) { toast('That battle ended.'); return backToLobby(); }
    if (r.q) renderQuestion(r.q);
  });
});

/* ---------- lobby ---------- */
let INFO = null;
async function lobby() {
  S.phase = 'lobby'; box.className = 'lobby' + (reduce ? ' reduce' : '');
  $('#lobby').hidden = false; $('#end').hidden = true; $('#menu').hidden = true;
  if (typeof AUTH !== 'undefined') await AUTH.ready;
  const needSign = typeof AUTH !== 'undefined' && AUTH.mode === 'clerk' && !signedIn();
  $('#signin').hidden = !needSign; $('#setup').hidden = needSign;
  if (needSign) return;
  if (!INFO) { try { INFO = await fetch('/api/lane/info').then(r => r.json()); } catch (e) { $('#lerr').textContent = 'Could not reach the server. Check your connection.'; return; } }
  const chips = (el, list, cur, key) => {
    el.innerHTML = list.map(x => `<button role="radio" aria-checked="${x.id === cur}" data-id="${x.id}">${escHtml(x.name)}</button>`).join('');
    for (const b of el.children) b.onclick = () => { S.setup[key] = b.dataset.id; store('kr-' + key, b.dataset.id); for (const o of el.children) o.setAttribute('aria-checked', String(o === b)); };
  };
  if (!INFO.subjects.some(s => s.id === S.setup.subject)) S.setup.subject = 'math';
  chips($('#subj'), INFO.subjects, S.setup.subject, 'subject');
  chips($('#bots'), INFO.bots, S.setup.bot, 'bot');
  if (!Object.hasOwn(R.WORLDS,S.setup.world)) S.setup.world = 'bloomhaven';
  chips($('#worlds'), Object.keys(R.WORLDS).map(id => ({ id, name: R.WORLDS[id].name })), S.setup.world, 'world');
  for (const b of $('#worlds').children) {
    const image = SPRITES.background(b.dataset.id);
    if (image) b.style.backgroundImage = 'linear-gradient(0deg,#061333ed,transparent),url(' + image.src + ')';
    const label=document.createElement('small');
    label.textContent=({bloomhaven:'Lotus pond',glassjungle:'Sky stairs',goldenmonsoon:'Phoenix court',sunspire:'Canyon run'})[b.dataset.id];
    b.append(label);
    b.title = 'Speed boost on ' + R.WORLDS[b.dataset.id].fast.join(' and ');
  }
  // heroes
  if (!R.HEROES[S.setup.hero]) S.setup.hero = 'kaia';
  const hx = $('#heroes'); hx.innerHTML = '';
  for (const [id, h] of Object.entries(R.HEROES)) {
    const b = document.createElement('button'); b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === S.setup.hero));
    b.innerHTML = `<canvas width="80" height="80"></canvas><span><b>${escHtml(h.name)} · ${escHtml(h.powerName)}</b><small>${escHtml(h.tip)}</small></span>`;
    const portrait = SPRITES.portrait(id);
    if (portrait) b.querySelector('canvas').getContext('2d').drawImage(portrait,0,0,80,80);
    else drawPowerIcon(b.querySelector('canvas').getContext('2d'), h.power, 40, 40, 28, true);
    b.onclick = () => { S.setup.hero = id; store('kr-hero', id); for (const o of hx.children) o.setAttribute('aria-checked', String(o === b)); };
    hx.appendChild(b);
  }
  // deck: pick exactly 4
  let deck = (Array.isArray(S.setup.deck) ? S.setup.deck : []).filter(t => R.UNITS[t]);
  if (new Set(deck).size !== R.DECK_SIZE) deck = R.DECK.slice();
  S.setup.deck = deck;
  const dx = $('#deck'); dx.innerHTML = '';
  const syncDeck = () => { $('#deckN').textContent = `(${S.setup.deck.length} of ${R.DECK_SIZE} picked)`; $('#goB').disabled = S.setup.deck.length !== R.DECK_SIZE; for (const o of dx.children) o.setAttribute('aria-pressed', String(S.setup.deck.includes(o.dataset.unit))); };
  for (const [t, U] of Object.entries(R.UNITS)) {
    const b = document.createElement('button'); b.dataset.unit = t; b.title = U.tip;
    b.setAttribute('aria-label', `${U.name}, ${U.cost} energy, ${U.role}. ${U.tip}`);
    b.innerHTML = `<i>${U.cost}</i><canvas></canvas><b>${escHtml(U.short)}</b>`;
    drawCardIcon(b.querySelector('canvas'), t);
    b.onclick = () => {
      const d = S.setup.deck;
      if (d.includes(t)) d.splice(d.indexOf(t), 1); else if (d.length < R.DECK_SIZE) d.push(t); else { d.shift(); d.push(t); }
      store('kr-deck', d); syncDeck(); sfxx.tap();
    };
    dx.appendChild(b);
  }
  syncDeck();
  if (SCENE && !S.sceneRan) { S.sceneRan = true; start(); }
}
const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
$('#signB').onclick = () => { if (typeof openSignIn === 'function') openSignIn(); };
window.onAuthChange = () => { if (S.phase === 'lobby') lobby(); };
$('#goB').onclick = () => start();

async function start() {
  wake(); $('#lerr').textContent = ''; $('#goB').disabled = true;
  try {
    const head = typeof authHeader === 'function' ? await authHeader() : {};
    const r = await fetch('/api/lane/ticket', { method: 'POST', headers: { 'content-type': 'application/json', ...head }, body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error || 'Could not start a battle.');
    for(const btn of document.querySelectorAll('.lane')) btn.classList.toggle('sprint',R.WORLDS[S.setup.world].fast.includes(btn.dataset.lane));
    const res = await new Promise(ok => sock.emit('lane:start', { ticket: j.ticket, subject: S.setup.subject, bot: S.setup.bot, world: S.setup.world, scene: SCENE, deck: S.setup.deck, hero: S.setup.hero }, ok));
    if (!res || !res.ok) throw new Error((res && res.err) || 'Could not start a battle.');
    S.match = res; S.result = null;
    buildCards(res.deck || R.DECK); S.hero = res.hero; S.power = res.hero ? R.HEROES[res.hero].power : null;
    resetBattle(); setupHero();
    $('#foeN').textContent = res.foe; $('#youN').textContent = 'You';
    S.phase = 'live'; box.className = reduce ? 'reduce' : '';
    $('#lobby').hidden = true; $('#end').hidden = true;
    waiting(`Studying: ${res.subject}. Get ready…`);
    if (SND.music) musicStart(Object.keys(R.WORLDS).indexOf(S.setup.world));
  } catch (e) { $('#lerr').textContent = e.message; }
  $('#goB').disabled = false;
}
function resetBattle() {
  Object.assign(camera,createCamera());syncCamera();
  S.comp = { a: { mood: 'idle', at: 0 }, b: { mood: 'idle', at: 0 } };
  S.slip = S.slowUntil = 0; S.booms = []; S.surge = null;
  S.units.clear(); fallen.length = blasts.length = 0; S.fx = []; S.shots = []; S.queue = []; S.snap = null; S.window = false; S.q = null; S.cdShown = null; lastE = -1;
  for (const [id, s] of STRUCTS) S.structs.set(id, { ...s, id, hp: s.max, awake: false, dead: false, hitAt: 0 });
  for(const s of S.structs.values()){
    if(s.lane)s.y=point(S.setup.world,s.lane,s.side==='a'?18:82).y-4;
    else s.y=point(S.setup.world,'center',s.side==='a'?0:100).y+54;
  }
  $('#ot').hidden = true; syncEnergy(R.ENERGY_START); syncCards();
}
function backToLobby() { sock.emit('lane:leave'); musicStop(); duck(false); S.match = null; resetBattle(); lobby(); }

/* ---------- companions and the hero ---------- */
function mood(side, m) { S.comp[side] = { mood: m, at: performance.now() - S.slip }; }
const heroName = h => (R.HEROES[h] || {}).name || 'Rival';
const powerName = p => (Object.values(R.HEROES).find(h => h.power === p) || {}).powerName || 'a power';
const heroB = $('#heroB');
function setupHero() {
  heroB.hidden = !S.hero; if (!S.hero) return;
  const H = R.HEROES[S.hero];
  $('#heroN').textContent = H.powerName;
  heroB.setAttribute('aria-label', `${H.name}'s power: ${H.powerName}. ${H.tip}`);
  heroB.dataset.state = '';
  paintHero(false);
}
function paintHero(lit) {
  const cv2 = heroB.querySelector('canvas'), c = cv2.getContext('2d');
  c.clearRect(0, 0, 88, 88);
  const img = SPRITES.portrait(S.hero);
  if (img) { c.globalAlpha = lit ? 1 : 0.84; c.drawImage(img, 0, 0, 88, 88); c.globalAlpha = 1; }
  else drawPowerIcon(c, S.power, 44, 44, 30, lit);
}
function syncHero(h) {
  if (!h || !S.hero) return;
  const state = h.charged ? 'ready' : (h.shield || h.double || h.warp > 0) ? 'active' : 'run' + h.run;
  if (heroB.dataset.state === state) return;
  heroB.dataset.state = state;
  heroB.classList.toggle('ready', !!h.charged && !reduce); heroB.classList.toggle('active', state === 'active');
  heroB.disabled = !h.charged || S.phase !== 'live';
  [...$('#heroPips').children].forEach((p, i) => p.classList.toggle('on', h.charged || i < h.run));
  paintHero(!!h.charged || state === 'active');
  if (h.charged) heroB.style.borderColor = ''; 
}
heroB.onclick = () => {
  sock.emit('lane:power', {}, r => {
    if (!r || !r.ok) return;
    toast(`${R.HEROES[S.hero].powerName}!`);
    if (r.power === 'surge') syncEnergy(r.energy);
    if (r.power === 'warp' && S.q && r.lim) S.q.lim = r.lim;
  });
};

/* ---------- menu ---------- */
$('#menuB').onclick = () => { $('#menu').hidden = false; $('#resumeB').focus(); };
$('#resumeB').onclick = () => { $('#menu').hidden = true; };
$('#quitB').onclick = () => { $('#menu').hidden = true; backToLobby(); };

/* ---------- after the battle ---------- */
function showEnd(r) {
  // The battle is over on the server: put the question bar to rest while the finish plays
  S.window = false; syncCards(); waiting('');
  // let the last explosions play
  setTimeout(() => {
    S.phase = 'over'; S.result = r; S.window = false; S.q = null; syncCards(); duck(false);
    box.className = 'over' + (reduce ? ' reduce' : '');
    const title = { win: 'Victory!', loss: 'Defeat', draw: 'Draw!' }[r.result];
    $('#endT').innerHTML = `<span class="star">✦</span> ${title} <span class="star">✦</span>`;
    const why = r.reason === 'castle' ? (r.result === 'win' ? 'You knocked down the castle!' : 'Your castle fell. Rematch?') : r.result === 'draw' ? 'Even after overtime. So close!' : `Time! Tower damage: you ${r.you.damage}%, ${escHtml(r.foe.name)} ${r.foe.damage}%.`;
    $('#endSub').innerHTML = `${why}<br><b style="color:var(--gold)">+${r.trophies} practice trophies</b> <span style="opacity:.75">(practice rounds aren't saved yet)</span>`;
    $('#endStats').innerHTML = [[r.you.right, 'right answers'], [r.you.best, 'best streak'], [r.you.deployed, 'units sent'], [`${r.you.damage}%`, 'tower damage']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
    $('#revB').textContent = r.review.length ? `Review (${r.review.length})` : 'Review';
    $('#revB').disabled = !r.review.length;
    $('#review').hidden = true;
    $('#review').innerHTML = r.review.map(m => `<div class="rv"><div class="rq">${m.prompt} ${m.show ? `<span>${m.show}</span>` : ''}</div><div class="ra">Answer: ${m.correct}</div>${m.why ? `<div class="rw">${m.why}</div>` : ''}${m.steps && m.steps.length ? `<ol>${m.steps.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}</div>`).join('');
    $('#end').hidden = false;
    if (r.result === 'win') { sfxx.fanfare(); for (let i = 0; i < 4; i++) setTimeout(() => burst(300 + Math.random() * 680, 200 + Math.random() * 200, '#ffcf4a', 24, 'star', 1.4), i * 250); } else sfxx.sad();
    musicStop();
    if (SCENE === 'review') revealReview();
  }, r.scene === 'review' ? 0 : r.reason === 'castle' && !reduce ? 3400 : 1400);
}
function revealReview() { $('#review').hidden = false; $('#review').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' }); }
$('#revB').onclick = revealReview;
$('#againB').onclick = () => start();
function nextArena(){
  const maps=Object.keys(R.WORLDS);
  S.setup.world=maps[(maps.indexOf(S.setup.world)+1)%maps.length];
  store('kr-world',S.setup.world);
}
$('#nextArena').onclick=()=>{nextArena();start()};
$('#backB').onclick = () => backToLobby();

loadArt().then(() => {
  for (const b of document.querySelectorAll('[data-unit]')) drawCardIcon(b.querySelector('canvas'), b.dataset.unit);
  if (S.phase === 'lobby' && INFO) lobby();
  else if (S.hero) paintHero(heroB.classList.contains('ready'));
});
lobby();
