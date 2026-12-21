/* Art slots: drop painted art into public/lane/art/ and list it in public/lane/art/manifest.json.
   Anything listed there replaces the matching drawn-in-code art; anything missing keeps the code art.
   The full guide (sizes, file names, frames) is docs/lane-art.md. */
export const SPRITES = { ready: false, img: {}, man: null };

const BASE = '/lane/art/';
const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = BASE + src + (src.startsWith('worlds/') ? '?roads=1' : ''); });

export async function loadArt() {
  let man = null;
  try { const r = await fetch(BASE + 'manifest.json', { cache: 'no-cache' }); if (r.ok) man = await r.json(); } catch (e) { /* no art yet */ }
  if (!man || typeof man !== 'object') return SPRITES;
  SPRITES.man = man;
  const jobs = [];
  const want = (key, src) => { if (typeof src === 'string' && /^[\w./-]+\.(webp|png|jpg)$/.test(src) && !src.includes('..')) jobs.push(loadImg(src).then(i => { if (i) SPRITES.img[key] = i; })); };
  for (const [w, v] of Object.entries(man.worlds || {})) want('world:' + w, v.background);
  for (const [t, v] of Object.entries(man.units || {})) for (const side of ['a', 'b']) want(`unit:${t}:${side}`, v[side]);
  for (const side of ['a', 'b']) {
    const c = (man.castles || {})[side] || {}, s = (man.spires || {})[side] || {}, p = (man.companions || {})[side] || {};
    want('castle:' + side, c.image); want('castle-ruin:' + side, c.ruin);
    want('spire:' + side, s.image); want('spire-ruin:' + side, s.ruin);
    want('companion:' + side, p.sheet);
  }
  for (const [h, v] of Object.entries(man.heroes || {})) want('hero:' + h, v.portrait);
  await Promise.all(jobs);
  SPRITES.ready = true;
  return SPRITES;
}

// One frame from a sprite sheet. sheet: { frame:[w,h], anchor:[x,y], scale, anims:{ name:{row,frames,fps} } }
function frame(c, img, spec, anim, t, progress) {
  const A = (spec.anims || {})[anim] || (spec.anims || {}).idle || { row: 0, frames: 1, fps: 1 };
  const [fw, fh] = spec.frame || [img.width, img.height];
  const n = Math.max(1, A.frames | 0);
  const f = progress != null ? Math.min(n - 1, Math.floor(progress * n)) : Math.floor(t / 1000 * (A.fps || 8)) % n;
  const sc = spec.scale || 1, [ax, ay] = spec.anchor || [fw / 2, fh];
  const cols = spec.columns || n;
  c.drawImage(img, (f % cols) * fw, ((A.row | 0) + Math.floor(f / cols)) * fh, fw, fh, -ax * sc, -ay * sc, fw * sc, fh * sc);
}

// Called by art.js. Each returns true if it drew painted art (so the code art is skipped).
SPRITES.background = world => SPRITES.img['world:' + world] || null;
SPRITES.draw = (c, type, side, s) => {
  const img = SPRITES.img[`unit:${type}:${side}`]; if (!img) return false;
  const spec = SPRITES.man.units[type];
  const attackMs = spec.attackMs || 300;
  if (s.atk < attackMs) frame(c, img, spec, 'attack', s.t, s.atk / attackMs);
  else frame(c, img, spec, s.walk ? 'walk' : 'idle', s.t, s.walk && spec.stride && s.travel != null ? (s.travel / spec.stride) % 1 : null);
  return true;
};
// Footprints for the painted pieces. Ground contact stays fixed during hops.
function footprint(c, x, y, w, h) {
  c.save(); c.translate(x,y); c.scale(w,h);
  const shade = c.createRadialGradient(0,0,0,0,0,1);
  shade.addColorStop(0,'#10102ec7'); shade.addColorStop(.7,'#10102e75'); shade.addColorStop(1,'#10102e00');
  c.fillStyle=shade; c.fillRect(-1,-1,2,2); c.restore();
}
SPRITES.companion = (c, side, x, y, t, mood, k) => {
  const img = SPRITES.img['companion:' + side]; if (!img) return false;
  footprint(c,x,y,31,7);
  c.save(); c.translate(x, y); if (side === 'b') c.scale(-1, 1);
  frame(c, img, SPRITES.man.companions[side], mood === 'spin' ? 'cheer' : mood, mood === 'idle' ? t : k * 1200, null);
  c.restore(); return true;
};
SPRITES.building = (c, kind, side, x, y, dead) => {
  const img = SPRITES.img[`${kind}${dead ? '-ruin' : ''}:${side}`]; if (!img) return false;
  const spec = (SPRITES.man[kind === 'castle' ? 'castles' : 'spires'] || {})[side] || {};
  const sc = spec.scale || 1, [ax, ay] = spec.anchor || [img.width / 2, img.height];
  footprint(c,x,y-3,img.width*sc*.6,kind==='castle'?19:9);
  const sy = kind === 'spire' ? sc * .59 : sc;
  c.drawImage(img, x - ax * sc, y - ay * sy, img.width * sc, img.height * sy);
  return true;
};
SPRITES.portrait = hero => SPRITES.img['hero:' + hero] || null;
