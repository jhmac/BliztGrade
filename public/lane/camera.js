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
export const createCamera = () => ({ on: true, x: MIDX, y: MIDY, z: 1, vx: 0, vy: 0, vz: 0, kick: 0, lane: null, laneAt: -1e9, holdUntil: 0, call: null, moment: null, fresh: true });
export const callTo = (cam, lane, now) => { cam.call = { lane, until: now + 2600 }; };
export const lookAt = (cam, x, y, z, now, ms) => { cam.moment = { x, y, z, until: now + ms }; };
export const kick = (cam, k) => { cam.kick = Math.max(cam.kick, k); };

const OPEN = { x: 400, z: 1.7 }, CHOOSE = { y: 306, z: 1.1 }, DWELL = 2200;

function pickRoute(cam, scene, now) {
  const routes = scene.lanes.map(lane => {
    const team = scene.units.filter(u => u.lane === lane);
    const allies = team.filter(u => u.side === 'a'), foes = team.filter(u => u.side === 'b');
    if (!team.length) return { lane, score: -Infinity };
    const front = allies.length ? Math.max(...allies.map(u => u.x)) : Math.min(...foes.map(u => u.x));
    const engaged = team.some(u => u.fighting), threat = foes.some(u => u.x < 260);
    const called = cam.call && cam.call.lane === lane && now < cam.call.until;
    const score = Math.min(4, team.length * 0.42) + (allies.length ? 3 : 0) + (engaged ? 8 : 0) + (threat ? 14 : 0) + (called ? 20 : 0) + (cam.lane === lane ? 4 : 0);
    return { lane, front, team, score, engaged, urgent: threat || called, dir: allies.length ? 1 : -1 };
  });
  const best = routes.reduce((a, b) => (b.score > a.score ? b : a));
  const current = routes.find(r => r.lane === cam.lane);
  // Stay long enough to follow a fight. Only a threat or your own new squad cuts in early.
  const stay = current && current.team && !best.urgent && now - cam.laneAt < DWELL;
  const g = stay ? current : best;
  if (g.lane !== cam.lane) { cam.lane = g.lane; cam.laneAt = now; }
  return g;
}

function aim(cam, scene, now) {
  if (!cam.on || !scene.live) return { x: MIDX, y: MIDY, z: 1 };
  const homeY = scene.castleY - 54, calm = scene.reduce;
  if (scene.countdown > 0) {
    // Fly in from the rival's castle to your own while the clock counts 3, 2, 1
    const k = calm ? 1 : ease(bound((scene.countdownFrom - scene.countdown) / (scene.countdownFrom * 0.75), 0, 1));
    return { x: 1010 + (OPEN.x - 1010) * k, y: homeY, z: OPEN.z };
  }
  // A tower or castle just fell. Picking a route comes first: the timer is running.
  if (cam.moment && now < cam.moment.until && !calm && !scene.choosing) return cam.moment;
  if (!scene.units.length) {
    if (now < cam.holdUntil) return { x: cam.x, y: cam.y, z: cam.z };
    cam.lane = null;
    if (scene.choosing && !calm) return { x: MIDX, ...CHOOSE };
    const k = calm ? 0 : ease(bound((scene.elapsed - 3000) / 6000, 0, 1));
    const wander = Math.sin(scene.elapsed / 2600) * 95 * k;   // look around while nobody is on the field
    return { x: OPEN.x + (MIDX - OPEN.x) * k + wander, y: homeY, z: OPEN.z - 0.2 * k };
  }
  const g = pickRoute(cam, scene, now);
  cam.holdUntil = now + 1600;
  // Step back while you pick a route, so all three are in view
  if (scene.choosing && !calm) return { x: g.front, ...CHOOSE };
  const pack = g.team.filter(u => Math.abs(u.x - g.front) < 230);
  const xs = pack.map(u => u.x), left = Math.min(...xs), right = Math.max(...xs);
  const meanY = pack.reduce((n, u) => n + u.y, 0) / pack.length;
  const gate = bound((Math.abs(g.front - MIDX) - 430) / 90, 0, 1);  // 1 = at a castle
  const ahead = scene.routeY(g.lane, bound(g.front + g.dir * 73, 120, 1160));
  let z = g.engaged ? bound(1000 / (right - left + 240), 1.6, 1.9) : 1.6;
  z += (1.55 - z) * gate;
  const x = g.engaged ? (left + right) / 2 * 0.5 + g.front * 0.5 : g.front + g.dir * 95;
  const y = (meanY * 0.74 + ahead * 0.26 - 26) * (1 - gate) + (scene.castleY - 69) * gate;
  // Rise a little on the way to a far-off fight, then settle into it
  if (!calm) z -= 0.4 * bound((Math.hypot(x - cam.x, y - cam.y) - 180) / 400, 0, 1);
  return { x, y, z };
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
  if (scene.reduce) {
    // Reduced motion: one fixed zoom, no gliding, and a cut only when the fight leaves the frame
    cam.kick = 0;
    const z = cam.on && scene.live ? 1.55 : 1;
    if (cam.fresh || cam.z !== z || Math.abs(goal.x - cam.x) >= 245 || Math.abs(goal.y - cam.y) >= 93) park(cam, { ...frameUp(goal.x, goal.y, z), z });
    return frameUp(cam.x, cam.y, z);
  }
  const at = frameUp(goal.x, goal.y, goal.z);
  if (cam.fresh) park(cam, at);
  const s = Math.min(dt, 100) / 1000, stiff = cam.moment && now < cam.moment.until ? 4 : 2.3;
  glide(cam, 'x', 'vx', at.x, stiff, s);
  glide(cam, 'y', 'vy', at.y, stiff, s);
  glide(cam, 'z', 'vz', goal.z, stiff, s);
  if (Math.abs(cam.z - 1) < 0.002 && goal.z === 1) { cam.z = 1; cam.vz = 0; }
  cam.kick *= Math.exp(-s * 7);
  return frameUp(cam.x, cam.y, Math.max(1, cam.z) * (cam.z > 1 ? 1 + 0.045 * cam.kick : 1));
}
