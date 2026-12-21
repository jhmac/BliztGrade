/* The battle camera: where it looks, how it glides there, and how the ground tilts away.
   No drawing and no page access here, so test/lane-camera.test.js can check it.

   World = the flat 1280 x 720 battlefield map. Screen = what the player sees.
   The ground is tilted: things low on the screen are nearer, so they are bigger and
   slide past faster than things at the top. */
const W = 1280, MIDX = 640, MIDY = 290;
export const FOOT = 520;          // the question bar starts here; nothing of the field shows below
export const MARGIN = 110;        // extra ground painted past the left and right edges of the map
const WORLD_TOP = -50;            // hazy ground above the painting, mostly behind the health bars
const WORLD_BOTTOM = 556;
const TILT = 0.00085;             // 0 is flat. The top row draws at 75% size, the bottom row at 120%

const bound = (n, lo, hi) => (lo > hi ? (lo + hi) / 2 : Math.max(lo, Math.min(n, hi)));
const ease = k => k * k * (3 - 2 * k);

/* ---------- the tilted view ---------- */
// The whole map (zoom 1) stays flat; the tilt eases in as the camera drops closer.
const tiltAt = z => TILT * bound((z - 1) / 0.25, 0, 1);
export function project(v, x, y) {
  const d = (y - v.y) * v.z, near = 1 / (1 - d * v.tilt), s = v.z * near;
  return { x: MIDX + (x - v.x) * s, y: MIDY + d * near, s };
}
export function rowAt(v, sy) {     // one screen row: its place on the map and its scale
  const d = sy - MIDY, near = 1 + d * v.tilt;
  return { y: v.y + d / near / v.z, s: v.z * near };
}
export function unproject(v, sx, sy) {
  const r = rowAt(v, sy);
  return { x: v.x + (sx - MIDX) / r.s, y: r.y };
}
// Keep the picture on the painted ground
function frameUp(x, y, z) {
  const v = { x: 0, y: 0, z, tilt: tiltAt(z) }, top = rowAt(v, 0), low = rowAt(v, FOOT);
  const half = MIDX / top.s, edge = z > 1 ? MARGIN * bound((z - 1) / 0.25, 0, 1) : 0;
  v.x = bound(x, half - edge, W - half + edge);
  v.y = bound(y, WORLD_TOP - top.y, WORLD_BOTTOM - low.y);
  if (z === 1) v.y = MIDY;
  return v;
}

/* ---------- the director: what to look at ---------- */
// moment: a short push-in on something big. visit: a fight the player asked to see. finale: a castle fell.
export const createCamera = () => ({ on: true, x: MIDX, y: MIDY, z: 1, vx: 0, vy: 0, vz: 0, kick: 0, lane: null, holdUntil: 0, nextDuel: 0, fighting: '', moment: null, visit: null, finale: null, fresh: true });
export const lookAt = (cam, x, y, z, now, ms) => { cam.moment = { x, y, z, until: now + ms }; };
export const visit = (cam, lane, x, now) => { cam.visit = { lane, x, until: now + 4000 }; cam.moment = null; };
export const finale = (cam, x, y, now) => { cam.finale = { x, y, at: now }; };
export const kick = (cam, k) => { cam.kick = Math.max(cam.kick, k); };

const OPEN = { x: 400, z: 1.7 }, WIDE = { x: MIDX, y: 306, z: 1.1 };
const DUEL_MS = 1300, DUEL_REST = 9000;

// Units standing near each other on one route make a group. A group with fighting in it is a battle.
export function groupsOf(scene) {
  const out = [];
  for (const lane of scene.lanes) {
    let g = null;
    for (const u of scene.units.filter(q => q.lane === lane).sort((a, b) => a.x - b.x)) {
      if (!g || u.x - g.x1 > 170) { g = { lane, x0: u.x, x1: u.x, sum: 0, n: 0, fight: false, allies: 0, danger: false }; out.push(g); }
      g.x1 = u.x; g.sum += u.y; g.n++;
      g.fight = g.fight || u.fighting; if (u.side === 'a') g.allies++;
      if (u.side === 'b' && u.x < 390) g.danger = true;
    }
  }
  for (const g of out) { g.x = (g.x0 + g.x1) / 2; g.y = g.sum / g.n; g.danger = g.danger && g.fight; }
  return out;
}
const join = list => ({ x0: Math.min(...list.map(g => g.x0)), x1: Math.max(...list.map(g => g.x1)), y0: Math.min(...list.map(g => g.y)), y1: Math.max(...list.map(g => g.y)) });
const fit = b => Math.min(960 / (b.x1 - b.x0 + 300), 330 / (b.y1 - b.y0 + 130));

// Every battle stays in the frame. Squads still marching are added while there is room for them.
function frameBattles(groups) {
  const battles = groups.filter(g => g.fight);
  const rank = g => (g.allies ? 2 : 0) + g.n * 0.1;
  const rest = groups.filter(g => !g.fight).sort((a, b) => rank(b) - rank(a));
  const shown = battles.length ? battles : [rest.shift()];
  for (const g of rest) if (fit(join([...shown, g])) >= 1.35) shown.push(g);
  const b = join(shown);
  return { x: (b.x0 + b.x1) / 2, y: (b.y0 + b.y1) / 2 - 22, z: bound(fit(b), WIDE.z, 1.85), lane: shown[0].lane };
}

// Battles the player can't see right now, most urgent first
export function outOfView(v, groups) {
  return groups.filter(g => {
    if (!g.fight) return false;
    const p = project(v, g.x, g.y - 20);
    return p.x < 60 || p.x > W - 60 || p.y < 84 || p.y > FOOT - 12;
  }).sort((a, b) => b.danger - a.danger || b.n - a.n);
}

function aim(cam, scene, now) {
  if (!cam.on || !scene.live) return { x: MIDX, y: MIDY, z: 1 };
  if (scene.reduce) return WIDE;
  const homeY = scene.castleY - 54;
  if (cam.finale) {
    // Circle the castle as it comes down
    const t = (now - cam.finale.at) / 1000;
    return { x: cam.finale.x + Math.sin(t * 2.1) * 46, y: cam.finale.y - Math.cos(t * 2.1) * 16, z: 1.75 + Math.min(0.4, t * 0.25) };
  }
  if (scene.countdown > 0) {
    // Fly in from the rival's castle to your own while the clock counts 3, 2, 1
    const k = ease(bound((scene.countdownFrom - scene.countdown) / (scene.countdownFrom * 0.75), 0, 1));
    return { x: 1010 + (OPEN.x - 1010) * k, y: homeY, z: OPEN.z };
  }
  // Picking a route comes before any push-in: the timer is running
  if (scene.choosing) return WIDE;
  if (cam.moment && now < cam.moment.until) return cam.moment;
  const groups = groupsOf(scene);
  if (cam.visit && now < cam.visit.until) {
    const g = groups.filter(q => q.lane === cam.visit.lane).sort((a, b) => Math.abs(a.x - cam.visit.x) - Math.abs(b.x - cam.visit.x))[0];
    if (g) { cam.visit.x = g.x; cam.lane = g.lane; return { x: g.x, y: g.y - 22, z: 1.8 }; }
  }
  if (!groups.length) {
    if (now < cam.holdUntil) return { x: cam.x, y: cam.y, z: cam.z };
    cam.lane = null; cam.fighting = '';
    const k = ease(bound((scene.elapsed - 3000) / 6000, 0, 1));
    const wander = Math.sin(scene.elapsed / 2600) * 95 * k;   // look around while nobody is on the field
    return { x: OPEN.x + (MIDX - OPEN.x) * k + wander, y: homeY, z: OPEN.z - 0.2 * k };
  }
  cam.holdUntil = now + 1600;
  // Push in for a moment when armies first meet on a route, then pull back out
  const lanes = new Set(groups.filter(g => g.fight && g.allies && g.allies < g.n).map(g => g.lane));
  const fresh = groups.find(g => lanes.has(g.lane) && g.fight && !cam.fighting.includes(g.lane));
  cam.fighting = [...lanes].join();
  if (fresh && now >= cam.nextDuel) {
    cam.nextDuel = now + DUEL_REST; cam.lane = fresh.lane;
    lookAt(cam, fresh.x, fresh.y - 22, 1.95, now, DUEL_MS);
    return cam.moment;
  }
  const f = frameBattles(groups);
  cam.lane = f.lane;
  return f;
}

/* ---------- gliding there ---------- */
// A critically damped spring: starts and stops softly, never overshoots, same at any frame rate
function glide(cam, key, vel, to, stiff, dt) {
  const off = cam[key] - to, step = (cam[vel] + stiff * off) * dt, fade = Math.exp(-stiff * dt);
  cam[vel] = (cam[vel] - stiff * step) * fade;
  cam[key] = to + (off + step) * fade;
}
const park = (cam, t) => { Object.assign(cam, { x: t.x, y: t.y, z: t.z, vx: 0, vy: 0, vz: 0, fresh: false }); };

// Move the camera on by dt ms. Returns the view to draw with.
export function moveCamera(cam, scene, now, dt) {
  const goal = aim(cam, scene, now);
  // Reduced motion: the whole field, held still
  if (scene.reduce) { park(cam, { ...frameUp(goal.x, goal.y, goal.z), z: goal.z }); cam.kick = 0; return { ...frameUp(goal.x, goal.y, goal.z), roll: 0 }; }
  const at = frameUp(goal.x, goal.y, goal.z);
  if (cam.fresh) park(cam, at);
  const s = Math.min(dt, 100) / 1000, stiff = cam.moment && now < cam.moment.until ? 4 : 2.3;
  glide(cam, 'x', 'vx', at.x, stiff, s);
  glide(cam, 'y', 'vy', at.y, stiff, s);
  glide(cam, 'z', 'vz', goal.z, stiff, s);
  if (Math.abs(cam.z - 1) < 0.002 && goal.z === 1) { cam.z = 1; cam.vz = 0; }
  cam.kick *= Math.exp(-s * 7);
  // roll leans the whole picture a touch while circling a falling castle
  const roll = cam.finale ? Math.sin((now - cam.finale.at) / 1000 * 2.1) * 0.035 * bound((now - cam.finale.at) / 500, 0, 1) : 0;
  return { ...frameUp(cam.x, cam.y, Math.max(1, cam.z) * (cam.z > 1 ? 1 + 0.045 * cam.kick : 1)), roll };
}
