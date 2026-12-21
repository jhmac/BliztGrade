/* Small live pictures at the screen edge, one for each battle the camera is not showing.
   Tap one to send the camera there. It pulses red when a tower of yours is under attack. */
import { SPRITES } from './sprites.js';

const PW = 150, PH = 96, GAP = 12, MOST = 3, ZOOM = 0.8;
const NAMES = { top: 'Top', center: 'Center', bottom: 'Bottom' };
const holder = document.querySelector('#peeks');
const buttons = Array.from({ length: MOST }, () => {
  const b = document.createElement('button'); b.className = 'peek'; b.hidden = true;
  b.onclick = () => b.go && b.go(); holder.append(b); return b;
});

export function drawPeeks(c, battles, view, now, { world, reduce, items, paint, visit }) {
  const art = SPRITES.background(world), used = { left: 0, right: 0 };
  buttons.forEach((b, i) => {
    const g = battles[i]; b.hidden = !g; if (!g) return;
    const side = g.x < view.x ? 'left' : 'right';
    const x = side === 'left' ? 16 : 1280 - 16 - PW, y = 92 + used[side]++ * (PH + GAP);
    const name = `${g.danger ? 'Your tower is under attack' : 'Battle'} on the ${NAMES[g.lane].toLowerCase()} route. Go there.`;
    if (b.getAttribute('aria-label') !== name) b.setAttribute('aria-label', name);
    b.style.left = `${x}px`; b.style.top = `${y}px`; b.go = () => visit(g);
    const beat = reduce ? 1 : 0.5 + 0.5 * Math.sin(now / 130);
    c.save();
    if (g.danger) { c.fillStyle = `rgba(255,70,50,${0.25 + 0.35 * beat})`; c.beginPath(); c.roundRect(x - 7, y - 7, PW + 14, PH + 14, 24); c.fill(); }
    c.save(); c.beginPath(); c.roundRect(x, y, PW, PH, 18); c.clip();
    c.fillStyle = '#1b2a4c'; c.fillRect(x, y, PW, PH);
    c.translate(x + PW / 2, y + PH * 0.62); c.scale(ZOOM, ZOOM); c.translate(-g.x, -g.y);
    if (art) c.drawImage(art, 0, 50, 1280, 501);
    for (const it of items) {
      const at = it.u ? it.u.sx : it.s ? it.s.x : null, ay = it.u ? it.u.sy : it.s ? it.s.y : 0;
      if (at != null && Math.abs(at - g.x) < 190 && Math.abs(ay - g.y) < 120) paint(c, it);
    }
    c.restore();
    c.strokeStyle = g.danger ? '#ff6a4d' : '#ffcf4a'; c.lineWidth = 3; c.beginPath(); c.roundRect(x, y, PW, PH, 18); c.stroke();
    c.font = '700 13px Fredoka,system-ui'; c.textAlign = 'center'; c.lineWidth = 4; c.strokeStyle = '#101a36'; c.fillStyle = g.danger ? '#ffd9cf' : '#ffe9b0';
    const label = g.danger ? `${NAMES[g.lane]}: defend!` : NAMES[g.lane];
    c.strokeText(label, x + PW / 2, y + PH - 9); c.fillText(label, x + PW / 2, y + PH - 9);
    c.restore();
  });
}
