/* Everything between the player and the field: petals, fireflies, leaves, rain and blowing sand at three
   depths, soft glow around bright things, and darker corners. */
import { W } from './art.js';
import { FOOT } from './camera.js';
import { SPRITES } from './sprites.js';

const TAU = Math.PI * 2;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const wrap = (n, size) => ((n % size) + size) % size;

/* ---------- small pictures, made once ---------- */
const made = {};
function stamp(kind, col, blur) {
  const key = kind + col + blur;
  if (made[key]) return made[key];
  const cv = made[key] = canvas(48, 48), c = cv.getContext('2d');
  if (kind === 'glow') {
    const g = c.createRadialGradient(24, 24, 0, 24, 24, 24);
    g.addColorStop(0, '#fff'); g.addColorStop(0.16, col); g.addColorStop(0.42, col + '55'); g.addColorStop(1, col + '00');
    c.fillStyle = g; c.fillRect(0, 0, 48, 48); return cv;
  }
  // Soft edges come from stacking faint, growing copies (canvas blur does not work in Safari)
  const shape = r => {
    c.beginPath();
    if (kind === 'petal') { c.moveTo(24 - r, 24); c.quadraticCurveTo(24 - r * 0.2, 24 - r * 0.95, 24 + r, 24 - r * 0.2); c.quadraticCurveTo(24 + r * 0.55, 24 + r * 0.1, 24 + r * 0.9, 24 + r * 0.35); c.quadraticCurveTo(24 - r * 0.1, 24 + r * 0.8, 24 - r, 24); }
    else for (let i = 0; i < 10; i++) { const a = i * TAU / 10 - TAU / 4, q = i % 2 ? r * 0.42 : r * (i ? 1 : 1.15); c.lineTo(24 + Math.cos(a) * q, 24 + Math.sin(a) * q); }
    c.closePath(); c.fill();
  };
  c.fillStyle = col;
  if (blur) { c.globalAlpha = 0.16; for (let i = 0; i < 8; i++) shape(8 + i * 1.9); }
  else { shape(15); c.globalAlpha = 0.45; c.fillStyle = '#fff'; c.beginPath(); c.ellipse(20, 21, 8, 2.4, -0.2, 0, TAU); c.fill(); }
  return cv;
}

export const softDot = col => stamp('glow', col, false);

/* ---------- drifting weather ---------- */
const KINDS = {
  bloomhaven:    { kind: 'petal', cols: ['#ff9fce', '#ffd3e6', '#ff7fb8'], n: 46, fall: 34, wind: 46, size: 0.34, motes: '#ffe9a8' },
  glassjungle:   { kind: 'glow', cols: ['#5cf2ff', '#9dffcf', '#c79bff'], n: 52, fall: -13, wind: 9, size: 0.44, add: true },
  goldenmonsoon: { kind: 'leaf', cols: ['#ff5a2c', '#ffab2e', '#d8322f'], n: 34, fall: 48, wind: 62, size: 0.36, motes: '#ffb24a', rain: true },
  sunspire:      { kind: 'glow', cols: ['#ffe2a0', '#fff3cf'], n: 34, fall: 5, wind: 120, size: 0.24, add: true, sand: true },
};
const DROPS = Array.from({ length: 90 }, (_, i) => ({ x: (i * 0.61803) % 1, y: (i * 0.41421) % 1, r: (i * 0.7548) % 1 }));

// near = the layer in front of the fighters: fewer, bigger, softer, and quicker to slide past
export function drawWeather(c, view, world, t, near, thin) {
  const K = KINDS[world] || KINDS.bloomhaven, sec = t / 1000, wide = W + 200, tall = FOOT + 120;
  const depth = near ? 1.7 : 0.85, sx = (view.x - W / 2) * view.z * depth, sy = (view.y - 290) * view.z * depth;
  c.save(); c.beginPath(); c.rect(0, 0, W, FOOT); c.clip();
  if (K.add) c.globalCompositeOperation = 'lighter';
  const n = Math.round((near ? 9 : K.n) * (thin ? 0.5 : 1));
  for (let i = 0; i < n; i++) {
    const p = DROPS[i], sp = 0.6 + p.r * 0.8;
    const x = wrap(p.x * wide + sec * K.wind * sp * depth + Math.sin(sec * 0.9 + i) * 26 - sx, wide) - 100;
    const y = wrap(p.y * tall + sec * K.fall * sp * depth + Math.cos(sec * 0.7 + i * 2) * 12 - sy, tall) - 60;
    const size = K.size * (near ? 2.6 : 0.7 + p.r * 0.7);
    const img = stamp(K.kind, K.cols[i % K.cols.length], near && K.kind !== 'glow');
    c.save(); c.translate(x, y);
    c.globalAlpha = K.kind === 'glow' ? (0.35 + 0.5 * Math.sin(sec * 1.5 + i * 2.1) ** 2) * (near ? 0.4 : 1) : near ? 0.7 : 0.95;
    // petals and leaves turn over as they fall
    if (K.kind !== 'glow') { c.rotate(sec * (0.5 + p.r) + i); c.scale(1, 0.35 + 0.65 * Math.abs(Math.sin(sec * (1 + p.r) + i))); }
    c.scale(size, size); c.drawImage(img, -24, -24); c.restore();
  }
  if (K.motes && !near && !thin) {
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 20; i++) {
      const p = DROPS[i + 60], x = wrap(p.x * wide + sec * 8 + Math.sin(sec * 0.5 + i) * 30 - sx, wide) - 100, y = wrap(p.y * tall - sec * 11 - sy, tall) - 60;
      c.globalAlpha = 0.7 * Math.sin(sec * 1.1 + i * 1.7) ** 2; c.drawImage(stamp('glow', K.motes, false), x - 7, y - 7, 14, 14);
    }
  }
  if (K.rain && !near) {
    c.globalCompositeOperation = 'source-over'; c.strokeStyle = '#e2d8ff'; c.lineWidth = 1.3;
    for (let i = 0; i < (thin ? 22 : 56); i++) {
      const p = DROPS[i], sp = 0.8 + p.r * 0.7, x = wrap(p.x * wide - sec * 120 * sp - sx, wide) - 100, y = wrap(p.y * tall + sec * 760 * sp, tall) - 60;
      c.globalAlpha = 0.16 + p.r * 0.2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 5 * sp, y + 26 * sp); c.stroke();
    }
  }
  if (K.sand) {
    c.globalCompositeOperation = 'source-over'; c.fillStyle = '#fff0c4';
    for (let i = 0; i < (thin ? 8 : 20); i++) {
      const p = DROPS[i], x = wrap(p.x * wide + sec * 260 * (0.6 + p.r) - sx, wide + 300) - 300, y = wrap(p.y * tall - sy, tall) - 60 + Math.sin(sec * 2 + i) * 6;
      c.globalAlpha = near ? 0.05 : 0.13; c.beginPath(); c.ellipse(x, y, (near ? 150 : 70) + p.r * 50, near ? 9 : 2, -0.05, 0, TAU); c.fill();
    }
  }
  c.restore();
}

/* ---------- branches passing close to the camera ---------- */
// Cut from the painting's own trees with its leaf map, softened, and hung in front of the lower corners.
const CUTS = { bloomhaven: [[0, 270, 150, 198], [676, 268, 160, 200]], glassjungle: [[0, 340, 150, 128], [676, 268, 160, 200]], goldenmonsoon: [[88, 330, 180, 138], [560, 325, 170, 143]] };
function branch(world, i) {
  const key = 'cut' + world + i; if (made[key]) return made[key];
  const art = SPRITES.background(world), map = SPRITES.img['map:' + world]; if (!art || !map) return null;
  const [x, y, w, h] = CUTS[world][i], kx = art.width / 836, ky = art.height / 468, cv = canvas(w, h), c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(map, x * map.width / 2 / 836, y * map.height / 468, w * map.width / 2 / 836, h * map.height / 468, 0, 0, w, h);
  const leaf = c.getImageData(0, 0, w, h).data;
  c.drawImage(art, x * kx, y * ky, w * kx, h * ky, 0, 0, w, h);
  const px = c.getImageData(0, 0, w, h);
  for (let j = 0; j < px.data.length; j += 4) {
    const col = j / 4 % w, row = Math.floor(j / 4 / w);
    const edge = Math.min(1, col / 14, (w - col) / 14, row / 14);   // no straight cut lines
    px.data[j + 3] = Math.max(0, Math.min(255, (leaf[j + 1] - 60) * 1.9 * edge)); for (let k = 0; k < 3; k++) px.data[j + k] *= 0.82;
  }
  c.putImageData(px, 0, 0);
  return (made[key] = cv);
}
export function drawBranches(c, view, world, t) {
  const show = Math.max(0, Math.min(1, (view.z - 1.25) / 0.3)); if (!CUTS[world] || !show) return;
  c.save(); c.beginPath(); c.rect(0, 0, W, FOOT); c.clip(); c.globalAlpha = show;
  for (const [i, home] of [[0, 250], [1, 1030]]) {
    const img = branch(world, i); if (!img) continue;
    const s = 1.15 * view.z, x = W / 2 + (home - view.x) * view.z * 1.75, y = FOOT + 112 * s - Math.max(0, view.y - 300) * 0.6;
    c.save(); c.translate(x, y); c.rotate(Math.sin(t / 1300 + i * 2) * 0.018); c.scale(s, s); c.drawImage(img, -img.width / 2, -img.height); c.restore();
  }
  c.restore();
}

/* ---------- glow and corners ---------- */
let small = null, corners = null;
// Bright spots spill light: shrink the picture, square it so only brights survive, lay it back on top
export function bloom(c, amount) {
  small = small || canvas(160, 65); const s = small.getContext('2d'), src = c.canvas;
  s.globalCompositeOperation = 'copy'; s.drawImage(src, 0, 0, src.width, src.height * FOOT / 720, 0, 0, 160, 65);
  s.globalCompositeOperation = 'multiply'; s.drawImage(small, 0, 0); s.drawImage(small, 0, 0);
  c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = amount; c.imageSmoothingQuality = 'high';
  c.drawImage(small, 0, 0, W, FOOT); c.restore();
}
export function vignette(c) {
  if (!corners) {
    corners = canvas(320, 130); const s = corners.getContext('2d'); s.scale(1, 130 / 320);
    const g = s.createRadialGradient(160, 150, 90, 160, 150, 235); g.addColorStop(0, '#0a0f2a00'); g.addColorStop(1, '#0a0f2ab0');
    s.fillStyle = g; s.fillRect(0, 0, 320, 320);
  }
  c.drawImage(corners, 0, 0, W, FOOT);
}
