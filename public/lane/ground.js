/* Draws the battlefield floor. The painting, moving terrain and road markings go onto a flat
   sheet first; the sheet is then laid on the screen row by row to tilt it away from the player. */
import { W, H, drawWeather } from './art.js';
import { rowAt, FOOT } from './camera.js';
import { SPRITES } from './sprites.js';
import { field, markings, trace } from './terrain.js';

const STEP = 3;               // screen rows per slice. Smaller is smoother and slower
const MAX_SHEET = 1800;       // widest sheet in pixels, so cheap Chromebooks keep up
let sheet = null;

function paint(c, world, routes, fast, time, choosing) {
  const art = SPRITES.background(world);
  c.fillStyle = '#101d38'; c.fillRect(-W, -H, W * 3, H * 3);
  if (art) {
    // Mirrored copies carry the landscape past the left, right and top edges of the painting
    for (const [x, sx] of [[0, 1], [0, -1], [W * 2, -1]]) for (const sy of [1, -1]) {
      c.save(); c.translate(x, 50); c.scale(sx, sy); c.drawImage(art, 0, 0, W, 501); c.restore();
    }
    const haze = (y0, y1, from, to) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, from); g.addColorStop(1, to); c.fillStyle = g; c.fillRect(-W, y0, W * 3, y1 - y0); };
    haze(-50, 85, '#111c38e0', '#111c3800');
    haze(500, 551, '#101d3800', '#101d38');
  } else {
    c.fillStyle = '#476850'; c.fillRect(-W, 0, W * 3, H);
    for (const lane of routes) { trace(c, world, lane); c.lineWidth = 45; c.strokeStyle = '#dfbb80'; c.stroke(); }
  }
  field(c, world, time);
  markings(c, world, fast, time, choosing);
}

export function drawGround(c, view, scene) {
  const draw = to => paint(to, scene.world, scene.routes, scene.fast, scene.time, scene.choosing);
  if (!view.tilt) {
    c.save(); c.translate(640, 290); c.scale(view.z, view.z); c.translate(-view.x, -view.y); draw(c); c.restore();
    return;
  }
  const top = rowAt(view, 0), low = rowAt(view, FOOT + STEP), half = W / 2 / top.s;
  const left = view.x - half, wide = half * 2, tall = low.y - top.y;
  const k = Math.min(view.z * c.getTransform().a, MAX_SHEET / wide);
  if (!sheet) sheet = document.createElement('canvas');
  // Grow only: resizing a canvas every frame is slow
  const pw = Math.ceil(wide * k), ph = Math.ceil(tall * k);
  if (sheet.width < pw) sheet.width = pw + 64;
  if (sheet.height < ph) sheet.height = ph + 64;
  const s = sheet.getContext('2d', { alpha: false });
  s.setTransform(k, 0, 0, k, -left * k, -top.y * k);
  draw(s);
  for (let y = 0; y < FOOT; y += STEP) {
    const a = rowAt(view, y), b = rowAt(view, y + STEP), m = rowAt(view, y + STEP / 2), span = W / m.s;
    c.drawImage(sheet, (view.x - span / 2 - left) * k, (a.y - top.y) * k, span * k, Math.max(0.5, (b.y - a.y) * k), 0, y, W, STEP + 0.7);
  }
}

// Weather hangs between the player and the field. The near layer slides faster than the ground.
export function drawAir(c, view, world, time, calm, near) {
  const size = near ? 1.9 : 1, drift = calm ? 0 : (view.x - W / 2) * view.z * (near ? 1.5 : 0.7);
  c.save();
  c.scale(size, size);
  const shift = ((-drift / size) % W + W) % W;
  if (near) c.globalAlpha = 0.6;
  for (const x of [shift - W, shift]) { c.save(); c.translate(x, 0); drawWeather(c, time, world, calm || near); c.restore(); }
  c.restore();
}
