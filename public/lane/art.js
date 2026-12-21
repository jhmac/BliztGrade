/* Kingdom Riot art: everything is painted in code, so there is nothing to download.
   World: Bloomhaven. Your living castle on the left, the rival's clockwork castle on the right,
   two stone bridges over a waterfall. Gold four-pointed stars mark every banner and castle. */
import { SPRITES } from './sprites.js';
export const W = 1280, H = 720;
export const LANE_Y = { top: 232, bottom: 410 };
export const CASTLE_Y = 352;
export const X = x => 120 + x * 10.4;
export const TEAM = {
  a: { main: '#2f7bff', light: '#8cc0ff', dark: '#1a3f8f', trim: '#dfeaff' },
  b: { main: '#ff8a1f', light: '#ffc27a', dark: '#a34a00', trim: '#fff0dc' },
};
const GAP = [430, 850]; // the gorge

// Screen position of a unit at battlefield step x in a lane (curves in from the castle gate)
export function unitPos(x, lane) {
  const ly = LANE_Y[lane];
  const t = x < 12 ? smooth((x - 2) / 8) : x > 88 ? smooth((98 - x) / 8) : 1;
  return { x: X(x), y: CASTLE_Y + (ly - CASTLE_Y) * Math.max(0, Math.min(1, t)) };
}
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };

/* ---------- small helpers ---------- */
export function star4(c, x, y, r, fill = '#ffcf4a', stroke = '#7a4a00', lw = 2) {
  c.beginPath();
  for (let i = 0; i < 8; i++) { const a = -Math.PI / 2 + i * Math.PI / 4, rr = i % 2 ? r * 0.36 : r; c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  c.closePath(); c.fillStyle = fill; c.fill(); if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); }
}
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
const blob = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = col; c.fill(); };
function rand(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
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

/* ---------- the painted background (drawn once) ---------- */
// Worlds are looks only. Each one is a palette plus its own trees and weather.
export const WORLDS = {
  bloomhaven: { sky: ['#6fc1ff', '#b9e3ff', '#ffe3c4'], sun: '#fff8d8', far: 'rgba(120,150,200,', water: ['#9fe0ff', '#4fb6e6', '#1f6a9a'], fall: ['#ffffffee', '#bff0ff66'], land: ['#8fd46a', '#4e9a44'], foe: ['#e7b77c', '#b07740'], tree: 'blossom', flowers: ['#ff9ad5', '#c69bff', '#fff6a8', '#ffffff'], weather: 'petals', music: 0 },
  glassjungle: { sky: ['#4fd1d9', '#b4f0e0', '#fff1c9'], sun: '#fffbe0', far: 'rgba(90,170,160,', water: ['#b8fff0', '#56d0c8', '#1f7a8a'], fall: ['#ffffffee', '#ffd0f066'], rainbow: true, land: ['#5ccf7a', '#2f8a5a'], foe: ['#dcb07a', '#9a6a3a'], tree: 'glass', flowers: ['#ff7ad0', '#7affe0', '#ffd84a', '#b48cff'], weather: 'sparkles', music: 1 },
  goldenmonsoon: { sky: ['#4a2a7a', '#a05ab4', '#ffb07a'], sun: '#ffd27a', far: 'rgba(110,70,150,', water: ['#c8a8ff', '#7a5ad0', '#2a1a5a'], fall: ['#ffffffdd', '#ffd8a866'], land: ['#6fbf7a', '#2f6a4a'], foe: ['#c88a5a', '#7a4a2a'], tree: 'pagoda', flowers: ['#ffb0d0', '#ffd27a', '#ff7a7a', '#ffffff'], weather: 'rain', music: 2 },
  sunspire: { sky: ['#5ab8ff', '#ffe0a8', '#ffc27a'], sun: '#fff0b0', far: 'rgba(200,150,110,', water: ['#8ff0ff', '#3ac0d8', '#1a7a9a'], fall: ['#ffffffee', '#bff8ff66'], land: ['#f0cf8a', '#c99a52'], foe: ['#e0a86a', '#a8703a'], tree: 'palm', flowers: ['#ff8a5a', '#ffd84a', '#ffffff', '#ff6a8a'], weather: 'sand', music: 3 },
};

export function buildBackground(world = 'bloomhaven') {
  const WP = WORLDS[world] || WORLDS.bloomhaven;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), r = rand(42);
  // sky
  let g = c.createLinearGradient(0, 0, 0, 330);
  g.addColorStop(0, WP.sky[0]); g.addColorStop(0.55, WP.sky[1]); g.addColorStop(1, WP.sky[2]);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  // sun glow
  g = c.createRadialGradient(640, 120, 10, 640, 120, 380); g.addColorStop(0, WP.sun + 'cc'); g.addColorStop(1, WP.sun + '00');
  c.fillStyle = g; c.fillRect(0, 0, W, 500);
  // far floating islands with tiny waterfalls
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 135 + r() * 60, y = 120 + r() * 90, w = 60 + r() * 90;
    c.fillStyle = `${WP.far}${0.35 + r() * 0.2})`;
    c.beginPath(); c.ellipse(x, y, w, 14, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x - w * 0.8, y); c.quadraticCurveTo(x, y + 60 + r() * 40, x + w * 0.8, y); c.fill();
    c.fillStyle = 'rgba(110,170,140,.5)'; c.beginPath(); c.ellipse(x, y - 5, w * 0.9, 10, 0, Math.PI, 0); c.fill();
    if (r() < 0.6) { c.fillStyle = 'rgba(235,250,255,.55)'; c.fillRect(x + (r() - 0.5) * w, y + 6, 4, 40 + r() * 40); }
    // a far-off spire
    if (r() < 0.5) { c.fillStyle = 'rgba(150,170,215,.55)'; c.fillRect(x - 6, y - 40, 12, 36); c.beginPath(); c.moveTo(x - 9, y - 40); c.lineTo(x, y - 62); c.lineTo(x + 9, y - 40); c.fill(); }
  }
  // clouds
  for (let i = 0; i < 14; i++) {
    const x = r() * W, y = 40 + r() * 200, s = 20 + r() * 30;
    c.fillStyle = 'rgba(255,255,255,.75)';
    for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(x + k * s * 0.7, y + Math.sin(k) * 6, s * (0.7 + r() * 0.5), 0, Math.PI * 2); c.fill(); }
  }
  // the gorge and the big waterfall behind the bridges
  g = c.createLinearGradient(0, 170, 0, H);
  g.addColorStop(0, WP.water[0]); g.addColorStop(0.45, WP.water[1]); g.addColorStop(1, WP.water[2]);
  c.fillStyle = g; c.beginPath(); c.moveTo(GAP[0] - 20, 160); c.lineTo(GAP[1] + 20, 160); c.lineTo(GAP[1] + 40, H); c.lineTo(GAP[0] - 40, H); c.closePath(); c.fill();
  for (let i = 0; i < 3; i++) {
    const x0 = 500 + i * 120, w = 70 + i * 6;
    const wg = c.createLinearGradient(0, 150, 0, 560); wg.addColorStop(0, WP.fall[0]); wg.addColorStop(1, WP.fall[1]);
    if (WP.rainbow) { const rb = ['#ff8ad0', '#ffd84a', '#7affb0', '#7ad8ff', '#b48cff']; for (let k = 0; k < 5; k++) wg.addColorStop(0.3 + k * 0.1, rb[(k + i) % 5] + 'aa'); }
    c.fillStyle = wg; c.beginPath(); c.moveTo(x0, 150); c.lineTo(x0 + w, 150); c.quadraticCurveTo(x0 + w + 8, 380, x0 + w + 14, 600); c.lineTo(x0 - 14, 600); c.quadraticCurveTo(x0 - 8, 380, x0, 150); c.fill();
  }
  // far rim of the gorge (cliff tops with greenery)
  c.fillStyle = '#6fae5e'; c.beginPath(); c.ellipse(640, 162, 250, 22, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#8a7f72'; c.fillRect(400, 160, 480, 10);
  // mist at the bottom of the gorge
  for (let i = 0; i < 26; i++) blob(c, GAP[0] + r() * (GAP[1] - GAP[0]), 560 + r() * 160, 30 + r() * 40, 'rgba(255,255,255,.22)');

  // left land: Bloomhaven meadow
  g = c.createLinearGradient(0, 150, 0, H); g.addColorStop(0, WP.land[0]); g.addColorStop(1, WP.land[1]);
  c.fillStyle = g; c.beginPath(); c.moveTo(0, 150);
  c.bezierCurveTo(200, 140, 380, 150, 445, 170);
  for (let y = 180; y <= H; y += 40) c.lineTo(GAP[0] + 10 + Math.sin(y * 0.05) * 14 + (y > 500 ? (y - 500) * 0.08 : 0), y);
  c.lineTo(0, H); c.closePath(); c.fill();
  // right land: the clockwork works (warm stone and brass)
  g = c.createLinearGradient(0, 150, 0, H); g.addColorStop(0, WP.foe[0]); g.addColorStop(1, WP.foe[1]);
  c.fillStyle = g; c.beginPath(); c.moveTo(W, 150);
  c.bezierCurveTo(1080, 140, 900, 150, 835, 170);
  for (let y = 180; y <= H; y += 40) c.lineTo(GAP[1] - 10 - Math.sin(y * 0.05) * 14 - (y > 500 ? (y - 500) * 0.08 : 0), y);
  c.lineTo(W, H); c.closePath(); c.fill();
  // cliff faces down into the gorge
  for (const [side, x0] of [[-1, GAP[0]], [1, GAP[1]]]) {
    for (let y = 175; y < H; y += 18) {
      const xx = x0 + side * (-8 - Math.sin(y * 0.05) * 14 - (y > 500 ? (y - 500) * 0.08 : 0));
      c.fillStyle = side < 0 ? (y % 36 ? '#8c7b6a' : '#7a6a5a') : (y % 36 ? '#a7835e' : '#946f4c');
      rr(c, xx - (side < 0 ? 4 : 22), y, 26, 20, 6); c.fill();
    }
  }
  // grass and flower speckles on the left, gravel and rivets on the right
  for (let i = 0; i < 260; i++) {
    const x = r() * 420, y = 170 + r() * 550;
    c.fillStyle = r() < 0.5 ? 'rgba(40,110,40,.35)' : 'rgba(180,240,140,.35)';
    c.fillRect(x, y, 2, 5);
    if (r() < 0.12) blob(c, x, y, 3, WP.flowers[Math.floor(r() * 4)]);
  }
  for (let i = 0; i < 160; i++) { const x = 860 + r() * 420, y = 170 + r() * 550; c.fillStyle = r() < 0.5 ? 'rgba(120,70,30,.3)' : 'rgba(255,230,180,.35)'; c.fillRect(x, y, 3, 3); }
  // roads from each castle gate to the bridges
  for (const lane of ['top', 'bottom']) {
    road(c, [[150, CASTLE_Y + 8], [260, LANE_Y[lane] + 14], [440, LANE_Y[lane] + 14]], '#d9cdb5', '#b8a888');
    road(c, [[1130, CASTLE_Y + 8], [1020, LANE_Y[lane] + 14], [840, LANE_Y[lane] + 14]], '#d8b48a', '#b48d62');
  }
  // blossom trees and lavender (left), gears and pipes (right)
  const tree = (x, y, s, col) => { c.fillStyle = '#6b4a32'; c.fillRect(x - 4 * s, y - 30 * s, 8 * s, 32 * s); for (let k = 0; k < 7; k++) blob(c, x + (r() - 0.5) * 50 * s, y - 40 * s + (r() - 0.5) * 26 * s, (14 + r() * 8) * s, col); blob(c, x, y - 44 * s, 16 * s, '#ffd6ef'); };
  const glass = (x, y, s) => { c.fillStyle = '#4a6a3a'; c.fillRect(x - 4 * s, y - 40 * s, 8 * s, 42 * s); const cols = ['#ff7ad0', '#7affe0', '#ffd84a', '#b48cff', '#7ad8ff']; for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.45, L = 34 * s; c.save(); c.translate(x, y - 40 * s); c.rotate(a + Math.PI / 2); c.globalAlpha = 0.75; c.fillStyle = cols[k % 5]; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(14 * s, -L / 2, 0, -L); c.quadraticCurveTo(-14 * s, -L / 2, 0, 0); c.fill(); c.globalAlpha = 1; c.strokeStyle = '#2a3a2a'; c.lineWidth = 1.5; c.stroke(); c.restore(); } };
  const palm = (x, y, s) => { c.strokeStyle = '#8a5a2a'; c.lineWidth = 7 * s; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10 * s, y - 30 * s, x + 4 * s, y - 60 * s); c.stroke(); c.fillStyle = '#3f9a4a'; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; c.beginPath(); c.ellipse(x + 4 * s + Math.cos(a) * 18 * s, y - 62 * s + Math.sin(a) * 6 * s, 22 * s, 6 * s, a, 0, Math.PI * 2); c.fill(); } };
  const pagoda = (x, y, s) => { tree(x, y, s * 0.8, '#ff9ac0'); c.strokeStyle = '#5a3a1a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 22 * s, y - 2); c.lineTo(x + 22 * s, y - 40 * s); c.stroke(); blob(c, x + 22 * s, y - 44 * s, 7 * s, '#ffb347'); blob(c, x + 22 * s, y - 44 * s, 3 * s, '#fff3c0'); };
  const plant = { blossom: (x, y, s, i) => tree(x, y, s, i % 2 ? '#f59bd0' : '#c79bff'), glass: (x, y, s) => glass(x, y, s), palm: (x, y, s) => palm(x, y, s), pagoda: (x, y, s) => pagoda(x, y, s) }[WP.tree];
  [[40, 210, 1.1], [330, 175, 0.9], [395, 300, 0.8], [30, 520, 1.3], [250, 495, 1], [380, 520, 0.9], [200, 175, 0.8]].forEach(([x, y, s], i) => plant(x, y, s, i));
  if (WP.tree === 'palm') { c.fillStyle = 'rgba(200,150,90,.6)'; for (const [x, w] of [[560, 120], [700, 90]]) { c.beginPath(); c.moveTo(x - w, 170); c.lineTo(x, 70); c.lineTo(x + w, 170); c.fill(); } }
  if (WP.tree === 'pagoda') for (const [x, y] of [[160, 120], [600, 90], [1000, 110], [820, 60]]) { c.fillStyle = 'rgba(60,40,90,.55)'; c.fillRect(x - 18, y, 36, 22); c.beginPath(); c.moveTo(x - 30, y); c.quadraticCurveTo(x, y - 22, x + 30, y); c.fill(); blob(c, x, y + 10, 4, 'rgba(255,200,120,.8)'); }
  if (WP.tree === 'blossom') for (let i = 0; i < 18; i++) { const x = 20 + r() * 400, y = 300 + r() * 230; if (Math.abs(y - LANE_Y.top - 14) < 30 || Math.abs(y - LANE_Y.bottom - 14) < 30) continue; for (let k = 0; k < 5; k++) { c.fillStyle = '#8d6fe0'; c.fillRect(x + k * 4, y - 10 - r() * 8, 3, 12); } }
  for (const [x, y, s] of [[900, 200, 26], [1240, 470, 40], [960, 520, 30], [1180, 210, 22], [880, 330, 18]]) gearShape(c, x, y, s, 0, '#c7943f', '#7a5320');
  c.strokeStyle = '#8a5a2a'; c.lineWidth = 10; c.beginPath(); c.moveTo(1280, 260); c.lineTo(1200, 260); c.lineTo(1200, 300); c.stroke();
  // the two stone bridges
  for (const lane of ['top', 'bottom']) bridge(c, LANE_Y[lane]);
  // bridgehead pillars with star lamps
  for (const lane of ['top', 'bottom']) for (const x of [GAP[0] - 6, GAP[1] + 6]) {
    const y = LANE_Y[lane];
    c.fillStyle = '#cfc4ae'; rr(c, x - 12, y - 46, 24, 40, 4); c.fill(); c.fillStyle = '#b2a68e'; c.fillRect(x - 12, y - 12, 24, 6);
    rr(c, x - 12, y + 28, 24, 30, 4); c.fillStyle = '#cfc4ae'; c.fill();
    star4(c, x, y - 54, 9, '#ffe27a', '#7a4a00', 1.5); star4(c, x, y + 20, 8, '#ffe27a', '#7a4a00', 1.5);
  }
  // a soft vignette
  g = c.createRadialGradient(640, 360, 300, 640, 360, 820); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,20,50,.35)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  return cv;
}
function road(c, pts, fill, edge) {
  c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = edge; c.lineWidth = 46; c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke();
  c.strokeStyle = fill; c.lineWidth = 38; c.stroke();
  c.setLineDash([10, 12]); c.strokeStyle = 'rgba(0,0,0,.08)'; c.lineWidth = 30; c.stroke(); c.setLineDash([]);
}
function bridge(c, y) {
  const x0 = GAP[0] - 14, x1 = GAP[1] + 14, top = y - 10, deck = 42;
  // arches underneath
  c.fillStyle = '#a99a80';
  c.beginPath(); c.moveTo(x0, top + deck); c.lineTo(x1, top + deck); c.lineTo(x1, top + deck + 26);
  const n = 3, span = (x1 - x0) / n;
  for (let i = n - 1; i >= 0; i--) { const a = x0 + i * span; c.lineTo(a + span - 8, top + deck + 26); c.quadraticCurveTo(a + span / 2, top + deck - 6, a + 8, top + deck + 26); }
  c.lineTo(x0, top + deck + 26); c.closePath(); c.fill();
  for (let i = 0; i <= n; i++) { const a = x0 + i * span; c.fillStyle = '#9a8a70'; c.fillRect(a - 9, top + deck, 18, 70); c.fillStyle = 'rgba(90,140,70,.6)'; c.fillRect(a - 9, top + deck + 40, 18, 8); }
  // deck
  const g = c.createLinearGradient(0, top, 0, top + deck); g.addColorStop(0, '#e9dfc9'); g.addColorStop(1, '#c9bb9d');
  c.fillStyle = g; rr(c, x0, top, x1 - x0, deck, 6); c.fill();
  c.strokeStyle = 'rgba(120,100,70,.35)'; c.lineWidth = 1;
  for (let x = x0 + 14; x < x1; x += 22) { c.beginPath(); c.moveTo(x, top + 3); c.lineTo(x, top + deck - 3); c.stroke(); }
  c.beginPath(); c.moveTo(x0, top + deck / 2); c.lineTo(x1, top + deck / 2); c.stroke();
  // railings
  c.fillStyle = '#b8aa8c';
  c.fillRect(x0, top - 10, x1 - x0, 7); c.fillRect(x0, top + deck - 2, x1 - x0, 8);
  for (let x = x0 + 6; x < x1; x += 30) { c.fillRect(x, top - 14, 7, 12); }
  // gold stars set into the middle of the deck
  star4(c, (x0 + x1) / 2, top + deck / 2, 9, '#ffcf4a', '#7a4a00', 1.5);
  // hanging vines
  c.strokeStyle = '#4f9a44'; c.lineWidth = 3;
  for (let x = x0 + 40; x < x1; x += 70) { c.beginPath(); c.moveTo(x, top + deck + 4); c.quadraticCurveTo(x + 6, top + deck + 22, x - 2, top + deck + 34); c.stroke(); }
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
const DROPS = Array.from({ length: 70 }, (_, i) => ({ x: (i * 97) % W, y: (i * 53) % H, s: 0.7 + (i % 5) / 8 }));
export function drawWeather(c, t, world, calm) {
  const kind = (WORLDS[world] || WORLDS.bloomhaven).weather, n = calm ? 18 : DROPS.length;
  c.save();
  for (let i = 0; i < n; i++) {
    const d = DROPS[i];
    if (kind === 'rain') { const y = (d.y + t * 0.6 * d.s) % H, x = (((d.x - t * 0.08) % W) + W) % W; c.strokeStyle = 'rgba(220,230,255,.35)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 4, y + 14); c.stroke(); }
    else if (kind === 'petals') { const y = (d.y + t * 0.03 * d.s) % H, x = (d.x + Math.sin(t / 900 + i) * 30 + t * 0.02) % W; c.fillStyle = i % 2 ? 'rgba(255,170,215,.7)' : 'rgba(255,240,250,.7)'; c.beginPath(); c.ellipse(x, y, 4, 2.5, t / 500 + i, 0, Math.PI * 2); c.fill(); if (i > 24) break; }
    else if (kind === 'sparkles') { const k = ((t / 1600 + i / 13) % 1); c.globalAlpha = Math.sin(k * Math.PI) * 0.8; star4(c, d.x, (d.y - k * 40 + H) % H, 3 + d.s * 2, ['#ff9ad5', '#7affe0', '#ffd84a'][i % 3], null); c.globalAlpha = 1; if (i > 30) break; }
    else if (kind === 'sand') { const x = (d.x + t * 0.12 * d.s) % W, y = d.y + Math.sin(t / 600 + i) * 6; c.fillStyle = 'rgba(255,230,180,.45)'; c.fillRect(x, y, 3, 1.5); }
  }
  c.restore();
}

const FALL = Array.from({ length: 46 }, (_, i) => ({ x: 490 + (i * 37) % 360, s: 0.6 + ((i * 13) % 10) / 10, o: (i * 71) % 400, w: 2 + (i % 3) }));
export function drawWaterfall(c, t, calm) {
  c.save(); c.globalAlpha = 0.55; c.strokeStyle = '#ffffff';
  for (const f of FALL) {
    const y = 150 + ((t * 0.16 * f.s * (calm ? 0.3 : 1) + f.o) % 420);
    c.lineWidth = f.w; c.beginPath(); c.moveTo(f.x, y); c.lineTo(f.x + 2, y + 26 * f.s); c.stroke();
  }
  c.restore();
}

/* ---------- castles and spires ---------- */
export function drawSpire(c, side, x, y, hpFrac, dead, t, hitAt) {
  const col = TEAM[side];
  if (SPRITES.building(c, 'spire', side, x, y, dead)) { if (!dead) healthBar(c, side, x, y - 158, 56, hpFrac, false); return; }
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
  healthBar(c, side, x, y - 158, 56, hpFrac, false);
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
  if (hit && SPRITES.img['unit:' + type + ':' + side]) c.filter = 'brightness(1.8)';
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
