/* Kingdom Riot art: everything is painted in code, so there is nothing to download.
   World: Bloomhaven. Your living castle on the left, the rival's clockwork castle on the right,
   two stone bridges over a waterfall. Gold four-pointed stars mark every banner and castle. */
import { SPRITES } from './sprites.js';
export const W = 1280, H = 720;
export const CASTLE_Y = 352;
export const X = x => 120 + x * 10.4;
export const TEAM = {
  a: { main: '#2f7bff', light: '#8cc0ff', dark: '#1a3f8f', trim: '#dfeaff' },
  b: { main: '#ff8a1f', light: '#ffc27a', dark: '#a34a00', trim: '#fff0dc' },
};

// Screen position of a unit at battlefield step x in a lane (curves in from the castle gate)

/* ---------- small helpers ---------- */
export function star4(c, x, y, r, fill = '#ffcf4a', stroke = '#7a4a00', lw = 2) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? r * 0.36 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const blob = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
export function marker(c, side, x, y, r = 6) {
  c.beginPath();
  if (side === 'a') c.arc(x, y, r, 0, Math.PI * 2);
  else { c.moveTo(x, y - r - 1); c.lineTo(x + r + 1, y); c.lineTo(x, y + r + 1); c.lineTo(x - r - 1, y); c.closePath(); }
  c.fillStyle = TEAM[side].main; c.fill(); c.lineWidth = 2; c.strokeStyle = '#fff'; c.stroke();
}
function banner(c, side, x, y, h = 34, w = 18, sway = 0) {
  c.strokeStyle = '#5a4630'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y + h + 8); c.lineTo(x, y - 6); c.stroke();
  const col = TEAM[side];
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w + sway, y + 2); c.lineTo(x + w + sway * 1.4, y + h); c.lineTo(x + w / 2 + sway, y + h - 7); c.lineTo(x, y + h); c.closePath();
  c.fillStyle = side === 'a' ? '#2448a8' : '#c2410c'; c.fill(); c.strokeStyle = '#ffcf4a'; c.lineWidth = 2; c.stroke();
  star4(c, x + w / 2 + sway * 0.7, y + h / 2 - 2, 7, '#ffcf4a', null);
}

export function gearShape(c, x, y, r, rot, fill = '#d6a24a', edge = '#7a5320') {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath();
  const teeth = Math.max(8, Math.round(r / 3));
  for (let i = 0; i < teeth * 2; i++) { const a = i * Math.PI / teeth, R = i % 2 ? r : r * 1.18; c.lineTo(Math.cos(a) * R, Math.sin(a) * R); }
  c.closePath(); c.fillStyle = fill; c.fill(); c.lineWidth = 2; c.strokeStyle = edge; c.stroke();
  c.beginPath(); c.arc(0, 0, r * 0.38, 0, Math.PI * 2); c.fillStyle = edge; c.fill();
  c.restore();
}

/* ---------- moving scenery (every frame) ---------- */
/* ---------- castles and spires ---------- */
export function drawSpire(c, side, x, y, hpFrac, dead, t, hitAt) {
  const col = TEAM[side];
  if (SPRITES.building(c, 'spire', side, x, y, dead)) { if (!dead) healthBar(c, side, x, y - 94, 56, hpFrac, false); return; }
  c.save(); c.translate(x, y);
  if (dead) {
    c.fillStyle = '#9b8f7d'; for (const [dx, dy, s] of [[-18, -4, 14], [4, -8, 16], [16, 0, 12], [-6, 2, 12]]) { rr(c, dx - s / 2, dy - s / 2, s, s, 3); c.fill(); }
    c.fillStyle = col.main; c.globalAlpha = 0.6; c.beginPath(); c.moveTo(-4, -14); c.lineTo(4, -24); c.lineTo(8, -12); c.fill();
    c.restore(); return;
  }
  const shake = hitAt && t - hitAt < 160 ? Math.sin(t * 0.3) * 2 : 0;
  c.translate(shake, 0);
  // shadow
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 6, 30, 9, 0, 0, Math.PI * 2); c.fill();
  // tower
  const g = c.createLinearGradient(-22, 0, 22, 0); g.addColorStop(0, side === 'a' ? '#e8e2d4' : '#d7a36a'); g.addColorStop(1, side === 'a' ? '#b6ab95' : '#a36a3a');
  c.fillStyle = g; c.beginPath(); c.moveTo(-22, 4); c.lineTo(-17, -92); c.lineTo(17, -92); c.lineTo(22, 4); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(0,0,0,.15)'; c.lineWidth = 1; for (let k = -80; k < 0; k += 16) { c.beginPath(); c.moveTo(-20, k); c.lineTo(20, k); c.stroke(); }
  // crown with crenellations
  c.fillStyle = side === 'a' ? '#cfc6b2' : '#b9824a'; c.fillRect(-25, -104, 50, 14);
  for (let k = -25; k < 25; k += 12) c.fillRect(k, -112, 8, 9);
  // glowing crystal
  const pulse = 0.75 + 0.25 * Math.sin(t / 300);
  c.fillStyle = col.light; c.globalAlpha = 0.35 * pulse; c.beginPath(); c.arc(0, -126, 20, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
  c.beginPath(); c.moveTo(0, -146); c.lineTo(10, -124); c.lineTo(0, -106); c.lineTo(-10, -124); c.closePath(); c.fillStyle = col.main; c.fill(); c.strokeStyle = '#fff'; c.lineWidth = 2; c.stroke();
  // window and the brand star
  c.fillStyle = '#2a2040'; rr(c, -6, -70, 12, 18, 6); c.fill();
  star4(c, 0, -30, 10, '#ffcf4a', '#7a4a00', 1.5);
  banner(c, side, side === 'a' ? 20 : -38, -96, 26, 16, Math.sin(t / 400) * 2);
  c.restore();
  healthBar(c, side, x, y - 94, 56, hpFrac, false);
}

export function drawCastle(c, side, x, y, hpFrac, dead, awake, t, hitAt) {
  if (SPRITES.building(c, 'castle', side, x, y, dead)) { if (!dead) healthBar(c, side, x, y - 236, 120, hpFrac, true); return; }
  c.save(); c.translate(x, y);
  const shake = hitAt && t - hitAt < 180 ? Math.sin(t * 0.35) * 2.5 : 0;
  c.translate(shake, 0);
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 12, 120, 22, 0, 0, Math.PI * 2); c.fill();
  if (dead) {
    c.fillStyle = side === 'a' ? '#a9a08c' : '#a0703f';
    for (let k = 0; k < 14; k++) { const dx = -90 + k * 13, h = 20 + ((k * 37) % 30); rr(c, dx, -h, 22, h + 6, 4); c.fill(); }
    star4(c, 0, -30, 14, '#ffcf4a88', null); c.restore(); return;
  }
  if (side === 'a') livingCastle(c, t, awake); else clockCastle(c, t, awake);
  c.restore();
  healthBar(c, side, x, y - 236, 120, hpFrac, true);
}
function livingCastle(c, t, awake) {
  const stone = (x, y, w, h) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#f1eadb'); g.addColorStop(1, '#bdb29a'); c.fillStyle = g; c.fillRect(x, y, w, h); };
  // side towers
  for (const sx of [-92, 52]) {
    stone(sx, -150, 40, 160);
    c.fillStyle = '#2d55c4'; c.beginPath(); c.moveTo(sx - 8, -150); c.lineTo(sx + 20, -205); c.lineTo(sx + 48, -150); c.closePath(); c.fill();
    c.strokeStyle = '#ffcf4a'; c.lineWidth = 2; c.stroke();
    star4(c, sx + 20, -212, 8);
    c.fillStyle = '#2a2040'; rr(c, sx + 13, -120, 14, 22, 7); c.fill();
  }
  // the keep: it has a face. Two big window-eyes and a door-mouth.
  stone(-56, -175, 112, 185);
  c.fillStyle = '#d8cfbb'; for (let k = -56; k < 56; k += 18) c.fillRect(k, -188, 12, 14);
  const blink = (t % 4200) < 140 ? 0.15 : 1;
  const glow = awake ? 1 : 0.55;
  for (const ex of [-24, 24]) {
    c.fillStyle = '#20305e'; c.beginPath(); c.ellipse(ex, -120, 15, 18 * blink, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = `rgba(140,200,255,${glow})`; c.beginPath(); c.ellipse(ex, -118, 9, 11 * blink, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + 4, -124, 3 * blink, 0, Math.PI * 2); c.fill();
  }
  // smile door
  c.fillStyle = '#4a2e1a'; c.beginPath(); c.moveTo(-26, 10); c.lineTo(-26, -40); c.quadraticCurveTo(0, -70, 26, -40); c.lineTo(26, 10); c.closePath(); c.fill();
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.stroke();
  star4(c, 0, -28, 9);
  // big brand star on the keep
  star4(c, 0, -160, 15, '#ffcf4a', '#7a4a00', 2);
  // vines and blossoms
  c.strokeStyle = '#3f8f3a'; c.lineWidth = 4;
  c.beginPath(); c.moveTo(-56, 0); c.bezierCurveTo(-40, -60, -70, -100, -50, -170); c.stroke();
  c.beginPath(); c.moveTo(56, 0); c.bezierCurveTo(44, -70, 70, -110, 52, -168); c.stroke();
  for (const [bx, by] of [[-52, -40], [-60, -95], [-48, -150], [54, -50], [62, -110], [50, -155], [-80, -10], [80, -20]]) { blob(c, bx, by, 7, '#f59bd0'); blob(c, bx, by, 3, '#fff3a8'); }
  banner(c, 'a', -100, -100, 40, 20, Math.sin(t / 380) * 3);
  banner(c, 'a', 96, -100, 40, 20, Math.sin(t / 420 + 1) * 3);
}
function clockCastle(c, t, awake) {
  const brass = (x, y, w, h) => { const g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#c8743e'); g.addColorStop(1, '#7c3f1c'); c.fillStyle = g; c.fillRect(x, y, w, h); };
  for (const sx of [-92, 52]) {
    brass(sx, -150, 40, 160);
    c.fillStyle = '#d6a24a'; c.beginPath(); c.arc(sx + 20, -150, 24, Math.PI, 0); c.fill(); c.strokeStyle = '#7a5320'; c.lineWidth = 2; c.stroke();
    star4(c, sx + 20, -180, 8);
    c.fillStyle = '#2a1a10'; rr(c, sx + 13, -120, 14, 22, 3); c.fill();
    c.fillStyle = awake ? '#ffd27a' : '#a8743a'; rr(c, sx + 15, -118, 10, 18, 2); c.fill();
  }
  brass(-56, -180, 112, 190);
  c.fillStyle = '#9c5a2a'; for (let k = -56; k < 56; k += 18) c.fillRect(k, -192, 12, 14);
  // the clock face
  c.fillStyle = '#f6e7c4'; c.beginPath(); c.arc(0, -120, 34, 0, Math.PI * 2); c.fill(); c.lineWidth = 5; c.strokeStyle = '#d6a24a'; c.stroke();
  c.fillStyle = '#5a3a1a'; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; c.fillRect(Math.cos(a) * 27 - 1.5, -120 + Math.sin(a) * 27 - 1.5, 3, 3); }
  const hand = (a, len, w) => { c.save(); c.translate(0, -120); c.rotate(a); c.fillStyle = '#3a2410'; c.fillRect(-w / 2, -len, w, len); c.restore(); };
  hand(t / 6000, 18, 4); hand(t / 500, 26, 2.5);
  // door with grate
  c.fillStyle = '#2a1a10'; c.beginPath(); c.moveTo(-24, 10); c.lineTo(-24, -40); c.quadraticCurveTo(0, -64, 24, -40); c.lineTo(24, 10); c.closePath(); c.fill();
  c.strokeStyle = awake ? '#ffb347' : '#8a5a2a'; c.lineWidth = 3; for (let k = -16; k <= 16; k += 8) { c.beginPath(); c.moveTo(k, 8); c.lineTo(k, -44); c.stroke(); }
  star4(c, 0, -166, 15, '#ffcf4a', '#7a4a00', 2);
  // turning gears and a chimney
  gearShape(c, -70, -40, 22, t / 900); gearShape(c, -48, -62, 12, -t / 500, '#e0b25a');
  gearShape(c, 74, -60, 18, -t / 800); gearShape(c, 94, -30, 11, t / 450, '#e0b25a');
  c.fillStyle = '#6a3a1c'; c.fillRect(30, -232, 16, 50);
  for (let k = 0; k < 4; k++) { const ph = ((t / 1400 + k / 4) % 1); blob(c, 38 + ph * 30, -240 - ph * 70, 8 + ph * 14, `rgba(240,240,240,${0.5 * (1 - ph)})`); }
  banner(c, 'b', -100, -100, 40, 20, Math.sin(t / 380) * 3);
  banner(c, 'b', 96, -100, 40, 20, Math.sin(t / 420 + 1) * 3);
}

export function healthBar(c, side, x, y, w, frac, big) {
  if (frac >= 0.999 && !big) return;
  const h = big ? 12 : 8;
  c.fillStyle = 'rgba(10,15,35,.8)'; rr(c, x - w / 2 - 2, y - 2, w + 4, h + 4, 5); c.fill();
  c.fillStyle = side === 'a' ? '#4f93ff' : '#ff8a1f'; rr(c, x - w / 2, y, Math.max(0, w * frac), h, 4); c.fill();
  marker(c, side, x - w / 2 - 10, y + h / 2, big ? 6 : 4.5);
}

/* ---------- units ----------
   s = { t: anim time ms, walk: 0..1 moving, atk: ms since last attack (or big), hit: ms since hit,
         born: ms since spawned, f: facing (1 right, -1 left) } */
export function drawUnit(c, type, side, x, y, s) {
  c.save(); c.translate(x, y);
  // spawn drop with a squash on landing
  let drop = 0, sx = 1, sy = 1;
  if (s.born < 220) { const k = s.born / 220; drop = -110 * (1 - k * k); sx = 0.85; sy = 1.15; }
  else if (s.born < 520) { const k = (s.born - 220) / 300, e = Math.sin(k * Math.PI * 2.2) * Math.exp(-k * 3.2); sx = 1 + 0.32 * e; sy = 1 - 0.32 * e; }
  // Painted strides already include weight transfer and reach.
  const rig = SPRITES.man?.units?.[type]?.stride && SPRITES.img['unit:' + type + ':' + side];
  const ph = s.t / (type === 'elder' ? 260 : type === 'beetle' ? 90 : 140);
  const bob = !rig && s.walk ? Math.abs(Math.sin(ph)) * (type === 'elder' ? 3 : 4) : 0;
  if (!rig && s.walk && s.born >= 520) { sy *= 1 + 0.05 * Math.sin(ph * 2); sx *= 1 - 0.04 * Math.sin(ph * 2); }
  // attack lunge
  const lunge = !rig && s.atk < 200 ? Math.sin(s.atk / 200 * Math.PI) * (type === 'archer' ? -3 : 9) : 0;
  // shadow
  c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.ellipse(0, 2, ({ beetle: 16, archer: 14, rex: 28, elder: 34, koi: 20, mender: 14 }[type] || 16) * (drop < -20 || type === 'koi' ? 0.6 : 1), 6, 0, 0, Math.PI * 2); c.fill();
  if (type === 'koi') drop -= 38 + Math.sin(s.t / 300) * 5; // flyers glide above the bridge
  c.translate(lunge * s.f, drop - bob);
  c.scale(sx * s.f, sy);
  const hit = s.hit < 140;
  if (SPRITES.draw && SPRITES.draw(c, type, side, s)) { c.restore(); return; }
  ({ beetle, archer, rex, elder, koi, mender })[type](c, side, s, hit);
  c.restore();
}
const TC = side => TEAM[side];
function beetle(c, side, s, hit) {
  const col = TC(side), ph = s.t / 70;
  c.strokeStyle = '#2a2030'; c.lineWidth = 3;
  for (let k = -1; k <= 1; k++) { const sw = s.walk ? Math.sin(ph + k * 2) * 4 : 0; c.beginPath(); c.moveTo(k * 8, -8); c.lineTo(k * 8 - 4 + sw, 0); c.stroke(); }
  // shell
  const g = c.createLinearGradient(0, -30, 0, -4); g.addColorStop(0, hit ? '#ffffff' : col.light); g.addColorStop(1, hit ? '#ffd0d0' : col.dark);
  c.fillStyle = g; c.beginPath(); c.ellipse(-2, -14, 17, 13, 0, Math.PI, 0); c.lineTo(15, -8); c.lineTo(-19, -8); c.closePath(); c.fill();
  c.strokeStyle = '#1a1a2a'; c.lineWidth = 2; c.stroke();
  c.beginPath(); c.moveTo(-2, -27); c.lineTo(-2, -8); c.stroke();
  star4(c, -9, -16, 4.5, '#ffcf4a', null);
  // head and horn
  c.fillStyle = '#2a2236'; c.beginPath(); c.arc(17, -12, 7, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(21, -16); c.quadraticCurveTo(28, -20, 27, -28); c.stroke();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(19, -13, 2.3, 0, Math.PI * 2); c.fill();
}
function archer(c, side, s, hit) {
  const col = TC(side), ph = s.t / 140;
  c.strokeStyle = '#3a5a2a'; c.lineWidth = 4; c.lineCap = 'round';
  const lg = s.walk ? Math.sin(ph) * 5 : 0;
  c.beginPath(); c.moveTo(-3, -16); c.lineTo(-4 - lg, 0); c.moveTo(3, -16); c.lineTo(4 + lg, 0); c.stroke();
  // glass-leaf cloak
  const g = c.createLinearGradient(0, -46, 0, -10); g.addColorStop(0, hit ? '#fff' : '#b8f5c0'); g.addColorStop(1, hit ? '#ffd0d0' : '#3aa65a');
  c.fillStyle = g; c.globalAlpha = 0.92;
  c.beginPath(); c.moveTo(0, -46); c.quadraticCurveTo(-16, -30, -11, -12); c.lineTo(11, -12); c.quadraticCurveTo(14, -30, 0, -46); c.fill(); c.globalAlpha = 1;
  c.strokeStyle = '#ffffff99'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -44); c.lineTo(0, -14); c.stroke();
  // scarf in team colour
  c.fillStyle = col.main; c.fillRect(-7, -38, 14, 5);
  // head
  c.fillStyle = '#f1c9a0'; c.beginPath(); c.arc(0, -46, 7, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#3aa65a'; c.beginPath(); c.arc(0, -49, 7.5, Math.PI, 0); c.fill();
  c.fillStyle = '#222'; c.fillRect(2, -47, 2, 2);
  // bow: string pulls back while shooting
  const pull = s.atk < 260 ? 1 - s.atk / 260 : 0;
  c.strokeStyle = '#8a5a2a'; c.lineWidth = 3; c.beginPath(); c.arc(10, -30, 14, -1.2, 1.2); c.stroke();
  c.strokeStyle = '#fff'; c.lineWidth = 1; c.beginPath(); c.moveTo(10 + Math.cos(-1.2) * 14, -30 + Math.sin(-1.2) * 14); c.lineTo(10 - pull * 8, -30); c.lineTo(10 + Math.cos(1.2) * 14, -30 + Math.sin(1.2) * 14); c.stroke();
}
function rex(c, side, s, hit) {
  const col = TC(side), ph = s.t / 110;
  const lg = s.walk ? Math.sin(ph) * 6 : 0;
  c.fillStyle = '#6b4a2a';
  c.fillRect(-10 + lg, -16, 7, 16); c.fillRect(4 - lg, -16, 7, 16);
  // tail
  c.fillStyle = hit ? '#fff' : col.dark; c.beginPath(); c.moveTo(-16, -30); c.quadraticCurveTo(-36, -26, -40, -14); c.lineTo(-14, -20); c.fill();
  // body
  const g = c.createLinearGradient(0, -48, 0, -12); g.addColorStop(0, hit ? '#fff' : col.light); g.addColorStop(1, hit ? '#ffd0d0' : col.main);
  c.fillStyle = g; c.beginPath(); c.ellipse(0, -28, 20, 15, -0.15, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#3a2a1a'; c.lineWidth = 2; c.stroke();
  // brass belly plate with rivets
  c.fillStyle = '#d6a24a'; c.beginPath(); c.ellipse(6, -22, 10, 8, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#7a5320'; for (const [rx, ry] of [[2, -24], [10, -24], [6, -18]]) { c.beginPath(); c.arc(rx, ry, 1.5, 0, Math.PI * 2); c.fill(); }
  // head with toothy grin
  c.fillStyle = hit ? '#fff' : col.main; c.beginPath(); c.moveTo(12, -40); c.quadraticCurveTo(36, -52, 40, -36); c.lineTo(36, -28); c.lineTo(14, -30); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(18 + k * 5, -30); c.lineTo(20 + k * 5, -26); c.lineTo(22 + k * 5, -30); c.fill(); }
  c.fillStyle = '#fff'; c.beginPath(); c.arc(28, -42, 3.5, 0, Math.PI * 2); c.fill(); c.fillStyle = '#222'; c.beginPath(); c.arc(29, -42, 1.8, 0, Math.PI * 2); c.fill();
  // tiny arm
  c.strokeStyle = col.dark; c.lineWidth = 3; c.beginPath(); c.moveTo(14, -24); c.lineTo(20, -20); c.stroke();
  // wind-up key spinning on its back
  c.save(); c.translate(-8, -44); c.scale(Math.cos(s.t / 120), 1);
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 2); c.lineTo(0, -6); c.stroke();
  c.fillStyle = '#ffcf4a'; c.beginPath(); c.ellipse(-5, -9, 5, 4, 0, 0, Math.PI * 2); c.ellipse(5, -9, 5, 4, 0, 0, Math.PI * 2); c.fill();
  c.restore();
}
function elder(c, side, s, hit) {
  const col = TC(side), ph = s.t / 260;
  const lg = s.walk ? Math.sin(ph) * 5 : 0;
  c.fillStyle = '#5a3a22';
  c.beginPath(); c.moveTo(-16 + lg, 0); c.lineTo(-10, -26); c.lineTo(-2, -26); c.lineTo(-6 + lg, 0); c.fill();
  c.beginPath(); c.moveTo(6 - lg, 0); c.lineTo(2, -26); c.lineTo(10, -26); c.lineTo(16 - lg, 0); c.fill();
  // trunk body
  const g = c.createLinearGradient(-20, 0, 20, 0); g.addColorStop(0, hit ? '#fff' : '#8a5a36'); g.addColorStop(1, hit ? '#ffd0d0' : '#5a3a22');
  c.fillStyle = g; c.beginPath(); c.moveTo(-20, -24); c.quadraticCurveTo(-24, -60, -14, -78); c.lineTo(14, -78); c.quadraticCurveTo(24, -60, 20, -24); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(40,20,10,.5)'; c.lineWidth = 2; for (const k of [-10, 0, 10]) { c.beginPath(); c.moveTo(k, -28); c.quadraticCurveTo(k + 3, -50, k - 1, -74); c.stroke(); }
  // arms: a heavy swing when attacking
  const sw = s.atk < 300 ? Math.sin(s.atk / 300 * Math.PI) * 0.9 : 0;
  c.save(); c.translate(16, -62); c.rotate(0.5 + sw); c.fillStyle = '#6b4428'; c.fillRect(-5, 0, 10, 34); c.fillStyle = '#4f9a44'; c.beginPath(); c.arc(0, 36, 8, 0, Math.PI * 2); c.fill(); c.restore();
  c.save(); c.translate(-16, -62); c.rotate(-0.4); c.fillStyle = '#6b4428'; c.fillRect(-5, 0, 10, 30); c.restore();
  // glowing eyes
  c.fillStyle = side === 'a' ? '#bfe0ff' : '#ffd9a8'; for (const ex of [-6, 7]) { c.beginPath(); c.ellipse(ex, -64, 3.5, 4.5, 0, 0, Math.PI * 2); c.fill(); }
  // leafy crown with team blossoms
  for (const [lx, ly, lr] of [[-18, -84, 14], [0, -94, 17], [18, -84, 14], [-8, -104, 12], [10, -104, 12]]) blob(c, lx, ly, lr, hit ? '#e8ffe8' : '#4f9a44');
  for (const [lx, ly] of [[-14, -90], [6, -100], [18, -82]]) { blob(c, lx, ly, 5, col.main); blob(c, lx, ly, 2, '#fff3a8'); }
  star4(c, 0, -44, 6, '#ffcf4a', '#7a4a00', 1);
}

function koi(c, side, s, hit) {
  const col = TC(side), ph = s.t / 160;
  // flowing fins and tail
  c.save(); c.globalAlpha = 0.85;
  for (let k = 0; k < 3; k++) { c.fillStyle = k % 2 ? col.main : col.light; c.beginPath(); c.moveTo(-14, -6); c.quadraticCurveTo(-34 - k * 4, -16 + Math.sin(ph + k) * 10, -44 - k * 3, -2 + Math.sin(ph + k + 1) * 12); c.quadraticCurveTo(-30, 2, -14, 0); c.fill(); }
  c.restore();
  // serpent body
  const g = c.createLinearGradient(0, -14, 0, 6); g.addColorStop(0, hit ? '#fff' : '#fff6ea'); g.addColorStop(1, hit ? '#ffd0d0' : col.main);
  c.fillStyle = g; c.beginPath(); c.ellipse(0, -4, 20, 9, Math.sin(ph) * 0.12, 0, Math.PI * 2); c.fill();
  c.fillStyle = col.main; for (let k = -12; k < 12; k += 7) { c.beginPath(); c.arc(k, -9, 3.5, 0, Math.PI); c.fill(); }
  // whiskered head with a little horn
  c.fillStyle = hit ? '#fff' : '#fffaf0'; c.beginPath(); c.ellipse(20, -8, 10, 8, -0.2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#ffcf4a'; c.lineWidth = 2; c.beginPath(); c.moveTo(16, -15); c.quadraticCurveTo(14, -24, 8, -26); c.stroke();
  c.strokeStyle = '#ffffffcc'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(28, -6); c.quadraticCurveTo(38, -2 + Math.sin(ph) * 3, 42, -8); c.stroke();
  c.fillStyle = '#222'; c.beginPath(); c.arc(23, -10, 1.8, 0, Math.PI * 2); c.fill();
  star4(c, 0, -4, 4, '#ffcf4a', null);
}
function mender(c, side, s, hit) {
  const col = TC(side), ph = s.t / 200;
  const bob = Math.sin(ph) * 1.5;
  // mossy round body
  const g = c.createRadialGradient(-3, -22, 2, 0, -18, 16); g.addColorStop(0, hit ? '#fff' : '#b8f0a0'); g.addColorStop(1, hit ? '#ffd0d0' : '#4f9a44');
  c.fillStyle = g; c.beginPath(); c.arc(0, -16 + bob, 13, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#6b4a2a'; c.fillRect(-5, -4 + bob, 3, 5); c.fillRect(2, -4 + bob, 3, 5);
  // mushroom cap in team colour with spots
  c.fillStyle = col.main; c.beginPath(); c.ellipse(0, -28 + bob, 15, 9, 0, Math.PI, 0); c.fill();
  c.fillStyle = '#fff'; for (const [x, y] of [[-7, -31], [4, -33], [9, -29]]) { c.beginPath(); c.arc(x, y + bob, 2, 0, Math.PI * 2); c.fill(); }
  // face
  c.fillStyle = '#20301a'; c.beginPath(); c.arc(-4, -17 + bob, 1.8, 0, Math.PI * 2); c.arc(4, -17 + bob, 1.8, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#20301a'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, -14 + bob, 3, 0.2, Math.PI - 0.2); c.stroke();
  // glowing staff, brighter while healing
  const glow = s.atk < 400 ? 1 : 0.45;
  c.strokeStyle = '#8a5a2a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(12, -2); c.lineTo(14, -34); c.stroke();
  c.globalAlpha = glow; blob(c, 14, -36, 6, '#b8ffb0'); c.globalAlpha = 1; star4(c, 14, -36, 4, '#ffcf4a', null);
}

/* ---------- companions: ride beside each castle ---------- */
// mood: 'idle' | 'happy' | 'sad' | 'cheer' | 'spin'; k = 0..1 progress through the mood
export function drawCompanion(c, side, x, y, t, mood, k, stage = 1) {
  if (SPRITES.companion && SPRITES.companion(c, side, x, y, t, mood, k, stage)) return;
  c.save(); c.translate(x, y);
  const hop = mood === 'happy' || mood === 'cheer' ? Math.abs(Math.sin(k * Math.PI * (mood === 'cheer' ? 3 : 2))) * 22 : 0;
  const droop = mood === 'sad' ? Math.sin(Math.min(1, k * 2) * Math.PI / 2) : 0;
  c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 2, 22 - hop * 0.3, 6, 0, 0, Math.PI * 2); c.fill();
  c.translate(0, -hop);
  if (mood === 'spin') c.scale(Math.cos(k * Math.PI * 4), 1);
  const sc = 0.9 + stage * 0.1; c.scale(sc * (side === 'a' ? 1 : -1), sc);
  if (side === 'a') {
    // Lumuff the kit: a fluffy lilac fox-cat with glowing teal markings and a gold star
    for (let i = 0; i < 3; i++) { c.fillStyle = i === 1 ? '#f3e6ff' : '#d8c4f0'; c.beginPath(); c.ellipse(-20 - i * 3, -16 - i * 6, 14, 6, -0.6 - i * 0.25 + Math.sin(t / 400 + i) * 0.15, 0, Math.PI * 2); c.fill(); }
    const g = c.createRadialGradient(-2, -18, 3, 0, -14, 20); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#cdb6ee');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -14, 17, 13 - droop * 2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#f6eeff'; c.beginPath(); c.arc(10, -28 + droop * 4, 12, 0, Math.PI * 2); c.fill();
    for (const ex of [3, 17]) { c.fillStyle = '#d8b4f0'; c.beginPath(); c.moveTo(ex - 5, -34 + droop * 4); c.lineTo(ex + (ex < 10 ? -4 : 4), -50 + droop * 10); c.lineTo(ex + 5, -36 + droop * 4); c.fill(); c.fillStyle = '#ff9ad5'; c.beginPath(); c.moveTo(ex - 2, -36 + droop * 4); c.lineTo(ex + (ex < 10 ? -3 : 3), -46 + droop * 9); c.lineTo(ex + 2, -37 + droop * 4); c.fill(); }
    const blink = (t % 3600) < 120 || mood === 'happy';
    c.fillStyle = '#1a9a9a';
    for (const ex of [6, 15]) { c.beginPath(); if (blink) { c.fillRect(ex - 3, -29 + droop * 4, 6, 1.6); } else { c.ellipse(ex, -28 + droop * 4, 2.6, 3.2, 0, 0, Math.PI * 2); c.fill(); } }
    c.fillStyle = '#5a3a4a'; c.beginPath(); c.arc(11, -23 + droop * 4, 1.6, 0, Math.PI * 2); c.fill();
    star4(c, 11, -36 + droop * 4, 4, '#ffcf4a', null);
    c.strokeStyle = '#7affe0'; c.lineWidth = 2; c.beginPath(); c.moveTo(-8, -18); c.lineTo(-3, -12); c.lineTo(-8, -6); c.stroke();
  } else {
    // Tock the clockwork owl
    const g = c.createLinearGradient(-14, -40, 14, 0); g.addColorStop(0, '#e0b25a'); g.addColorStop(1, '#9a5a2a');
    c.fillStyle = g; c.beginPath(); c.ellipse(0, -18, 15, 18 - droop * 2, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#c8743e'; c.beginPath(); c.moveTo(-14, -30); c.lineTo(-10, -44); c.lineTo(-4, -32); c.fill(); c.beginPath(); c.moveTo(14, -30); c.lineTo(10, -44); c.lineTo(4, -32); c.fill();
    for (const ex of [-6, 6]) { c.fillStyle = '#f6e7c4'; c.beginPath(); c.arc(ex, -24 + droop * 3, 6, 0, Math.PI * 2); c.fill(); c.fillStyle = '#ff8a1f'; c.beginPath(); c.arc(ex, -24 + droop * 3, 2.8, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = '#5a3a1a'; c.beginPath(); c.moveTo(-2, -19 + droop * 3); c.lineTo(2, -19 + droop * 3); c.lineTo(0, -14 + droop * 3); c.fill();
    gearShape(c, -14, -10, 6, t / 300 * (mood === 'idle' ? 1 : 3), '#ffd27a');
    const flap = mood === 'idle' ? 0 : Math.sin(t / 60) * 0.5;
    c.fillStyle = '#b06a32'; c.save(); c.translate(13, -16); c.rotate(0.3 + flap); c.beginPath(); c.ellipse(4, 4, 5, 11, 0, 0, Math.PI * 2); c.fill(); c.restore();
    star4(c, 0, -6, 3.5, '#ffcf4a', null);
  }
  c.restore();
}

/* ---------- hero power icons ---------- */
export function drawPowerIcon(c, power, x, y, r, lit) {
  c.save(); c.translate(x, y);
  c.strokeStyle = lit ? '#fff' : '#ffffff88'; c.fillStyle = lit ? '#ffcf4a' : '#8a93b8'; c.lineWidth = 3; c.lineJoin = 'round';
  if (power === 'shield') { c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.85, -r * 0.6); c.quadraticCurveTo(r * 0.8, r * 0.5, 0, r); c.quadraticCurveTo(-r * 0.8, r * 0.5, -r * 0.85, -r * 0.6); c.closePath(); c.fill(); c.stroke(); star4(c, 0, -r * 0.05, r * 0.4, '#fff', null); }
  else if (power === 'double') { for (const dx of [-r * 0.32, r * 0.32]) { c.beginPath(); c.moveTo(dx, -r); c.lineTo(dx + r * 0.22, -r * 0.2); c.lineTo(dx + r * 0.12, r * 0.6); c.lineTo(dx - r * 0.12, r * 0.6); c.lineTo(dx - r * 0.22, -r * 0.2); c.closePath(); c.fill(); c.stroke(); } c.font = `700 ${r * 0.7}px Fredoka, sans-serif`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.fillText('×2', 0, r * 1.05); }
  else if (power === 'warp') { c.beginPath(); c.moveTo(-r * 0.6, -r); c.lineTo(r * 0.6, -r); c.lineTo(-r * 0.6, r); c.lineTo(r * 0.6, r); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, 0, r * 0.14, 0, Math.PI * 2); c.fill(); }
  else if (power === 'surge') { c.beginPath(); c.moveTo(r * 0.2, -r); c.lineTo(-r * 0.55, r * 0.12); c.lineTo(-r * 0.05, r * 0.12); c.lineTo(-r * 0.25, r); c.lineTo(r * 0.6, -r * 0.2); c.lineTo(r * 0.08, -r * 0.2); c.closePath(); c.fill(); c.stroke(); }
  c.restore();
}

// A unit's picture for its card
export function drawCardIcon(cv, type) {
  const c = cv.getContext('2d'), d = Math.min(2, window.devicePixelRatio || 1);
  cv.width = 92 * d; cv.height = 92 * d; c.scale(d, d);
  const g = c.createRadialGradient(46, 46, 6, 46, 46, 50); g.addColorStop(0, '#5a7fd0'); g.addColorStop(1, '#1d2a4a');
  c.fillStyle = g; c.fillRect(0, 0, 92, 92);
  const sprite = SPRITES.img['unit:' + type + ':a'];
  if (sprite) {
    const [fw,fh] = SPRITES.man.units[type].frame;
    const zoom = {beetle:2.45, archer:1.25, rex:1.3, elder:.69, koi:1.9, mender:1.78}[type];
    const k = zoom * SPRITES.man.units[type].scale;
    c.drawImage(sprite,0,0,fw,fh,46-fw*k/2,85-(fh-10)*k,fw*k,fh*k);
    star4(c,82,11,7,'#ffda60','#704211',1);
    return;
  }
  const sc = { beetle: 1.6, archer: 1.35, rex: 1.05, elder: 0.72, koi: 1.25, mender: 1.6 }[type];
  c.save(); c.translate(type === 'rex' ? 50 : 44, type === 'koi' ? 112 : 84); c.scale(sc, sc);
  drawUnit(c, type, 'a', 0, 0, { t: 0, walk: 0, atk: 999, hit: 999, born: 999, f: 1 });
  c.restore();
}
