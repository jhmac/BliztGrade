/* Art slots: drop painted art into public/lane/art/ and list it in public/lane/art/manifest.json.
   Anything listed there replaces the matching drawn-in-code art; anything missing keeps the code art.
   The full guide (sizes, file names, frames) is docs/lane-art.md. */
export const SPRITES = { ready: false, img: {}, man: null };

const BASE = '/lane/art/';
const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = BASE + src + (src.startsWith('worlds/') ? '?atlas=3' : ''); });

export async function loadArt() {
  let man = null;
  try { const r = await fetch(BASE + 'manifest.json', { cache: 'no-cache' }); if (r.ok) man = await r.json(); } catch (e) { /* no art yet */ }
  if (!man || typeof man !== 'object') return SPRITES;
  SPRITES.man = man;
  const jobs = [];
  const want = (key, src) => { if (typeof src === 'string' && /^[\w./-]+\.(webp|png|jpg)$/.test(src) && !src.includes('..')) jobs.push(loadImg(src).then(i => { if (i) SPRITES.img[key] = i; })); };
  for (const [w, v] of Object.entries(man.worlds || {})) { want('world:' + w, v.background); want('map:' + w, v.map); }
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
  const q = img.width / (fw * cols);   // shadow copies of a sheet are smaller than the sheet
  c.drawImage(img, (f % cols) * fw * q, ((A.row | 0) + Math.floor(f / cols)) * fh * q, fw * q, fh * q, -ax * sc, -ay * sc, fw * sc, fh * sc);
}

// Called by art.js. Each returns true if it drew painted art (so the code art is skipped).
SPRITES.background = world => SPRITES.img['world:' + world] || null;
// One flat colour in the shape of the art, at half size: for cast shadows and hit flashes
const tints = {};
function tinted(key, col) {
  const img = SPRITES.img[key]; if (!img) return null;
  const id = key + col; if (tints[id]) return tints[id];
  const cv = tints[id] = document.createElement('canvas'); cv.width = img.width / 2; cv.height = img.height / 2;
  const c = cv.getContext('2d'); c.drawImage(img, 0, 0, cv.width, cv.height);
  c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height);
  return cv;
}
function pose(c, img, type, s) {
  const spec = SPRITES.man.units[type], attackMs = spec.attackMs || 300;
  if (s.atk < attackMs) frame(c, img, spec, 'attack', s.t, s.atk / attackMs);
  else frame(c, img, spec, s.walk ? 'walk' : 'idle', s.t, s.walk && spec.stride && s.travel != null ? (s.travel / spec.stride) % 1 : null);
}
SPRITES.draw = (c, type, side, s) => {
  const key = `unit:${type}:${side}`, img = SPRITES.img[key]; if (!img) return false;
  pose(c, img, type, s);
  if (s.hit < 110) { const a = c.globalAlpha; c.globalAlpha = a * 0.8 * (1 - s.hit / 110); pose(c, tinted(key, '#fffbe8'), type, s); c.globalAlpha = a; }
  return true;
};
// The sun is up and to the left, so shadows lie down and to the right
const LAY = [1, 0, -0.62, -0.36, 0, 0];
SPRITES.shadow = (c, type, side, x, y, s, size) => {
  const img = tinted(`unit:${type}:${side}`, '#120c2c'); if (!img) return;
  c.save(); c.translate(x, y); c.transform(...LAY); c.scale(size * s.f, size); pose(c, img, type, s); c.restore();
};
SPRITES.buildingShadow = (c, kind, side, x, y, size) => {
  const img = tinted(`${kind}:${side}`, '#120c2c'); if (!img) return;
  const spec = SPRITES.man[kind + 's'][side], sc = (spec.scale || 1) * size, [ax, ay] = spec.anchor;
  c.save(); c.translate(x, y); c.transform(...LAY); c.drawImage(img, -ax * sc, -ay * sc * 0.59, img.width * 2 * sc, img.height * 2 * sc * 0.59); c.restore();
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
function courtyard(c,x,y,side){
  c.save();c.translate(x,y);if(side==='b')c.scale(-1,1);
  const warm=side==='b';
  const path=[[-150,-113],[77,-113],[129,-93],[145,-51],[145,32],[110,72],[62,85],[-85,85],[-150,61]];
  function layer(d,color){
    c.beginPath();for(const [a,b] of path)c.lineTo(a,b+d);
    c.closePath();c.fillStyle=c.strokeStyle=color;c.lineWidth=16;c.lineJoin='round';c.stroke();c.fill();
  }
  c.shadowColor='#1e152b99';c.shadowBlur=14;c.shadowOffsetY=8;
  layer(17,'#382f37');c.shadowColor='transparent';
  layer(13,warm?'#a65c38':'#776354');layer(6,'#524049');layer(2,'#ffdfa1');layer(0,'#826047');
  c.clip();
  for(let j=-9;j<7;j++)for(let i=-5;i<6;i++){
    const a=i*30+(j%2)*15,b=j*15;
    c.fillStyle=(warm?['#cf915c','#d99b66','#e0a972','#d9a371']:['#d0b384','#dfc494','#d6b982','#e1cba5'])[(i*i+j*j+j+32)%4];
    c.beginPath();c.roundRect(a,b,29.5,14.6,2);c.fill();
    c.fillStyle='#fff0ba80';c.fillRect(a+2,b,25,1.3);
  }
  const g=c.createLinearGradient(0,-44,0,90);
  g.addColorStop(0,'#47273756');g.addColorStop(.52,'#5c303538');g.addColorStop(.8,'#ffedb122');g.addColorStop(1,'#75453355');
  c.fillStyle=g;c.fillRect(-160,-120,320,220);
  c.restore();
}
// Build into the terrain. The lower course overlaps the painted cut edge.
function masonry(c,x,y,side,castle,front){
  c.save();c.translate(x,y);
  if(!castle)c.scale(.29,.46);
  const warm=side==='b';
  function block(x,y,w,h,fill,r=2){
    c.fillStyle=fill;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  if(!front){
    if(castle)courtyard(c,0,0,side);
    footprint(c,0,17,167,46);
    block(-122,-25,244,51,'#3f3543',17);
    block(-122,-31,244,47,warm?'#bd815a':'#a49488',17);
    for(let i=-5;i<5;i++)for(let j=0;j<2;j++)block(i*23,-24+j*17,22,16,warm?'#e4ac71':'#e4d0aa');
    footprint(c,0,0,132,18);
  }else{
    block(-116,-2,232,23,'#483139',6);
    for(let j=0;j<2;j++)for(let i=0;i<12;i++){
      const xx=-114+19*i+(j?2:0);
      block(xx,j*9,18,8,(warm?['#ab6942','#89503b','#bd7b48']:['#98867a','#776c70','#ab9883'])[(i+j*2)%3]);
      block(xx,j*9,18,2,warm?'#eeb168':'#e6d5b3');
    }
    block(-119,-4,238,5,'#604137');block(-119,-5,238,3,'#ffe1a4');
    if(castle){
      const gate=warm?-20:20;
      for(let j=0;j<6;j++){
        const r=18+2*j;
        block(gate-r,j*5-4,2*r,7,'#55383a');
        block(gate-r,j*5-5,2*r,4,warm?'#d59255':'#c6ad94');
        block(gate-r,j*5-5,2*r,1.4,'#ffe1aa');
      }
      for(const d of [-1,1])for(let j=0;j<26;j++){
        const a=d*(66+j*2),b=16+Math.cos(j*.63)*5;
        footprint(c,a,b+4,12,6);
        for(const [dy,r,col] of [[0,7,'#234735'],[-3,6,'#508236'],[-6,4,'#aabc45']]){
          c.fillStyle=col;c.beginPath();c.arc(a,b+dy,r,0,Math.PI*2);c.fill();
        }
        if(j%3===0)block(a-2,b-9,5,5,warm?'#ffad37':'#ffaaba',3);
      }
    }
  }
  c.restore();
}
SPRITES.building = (c, kind, side, x, y, dead) => {
  const img = SPRITES.img[`${kind}${dead ? '-ruin' : ''}:${side}`]; if (!img) return false;
  const spec = (SPRITES.man[kind === 'castle' ? 'castles' : 'spires'] || {})[side] || {};
  const sc = spec.scale || 1, [ax, ay] = spec.anchor || [img.width / 2, img.height];
  masonry(c,x,y,side,kind==='castle',false);
  const sy = kind === 'spire' ? sc * .59 : sc;
  c.drawImage(img, x - ax * sc, y - ay * sy, img.width * sc, img.height * sy);
  masonry(c,x,y,side,kind==='castle',true);
  return true;
};
SPRITES.portrait = hero => SPRITES.img['hero:' + hero] || null;
