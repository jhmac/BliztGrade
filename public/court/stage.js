/* Chalk Court stage: a painted court, players painted move by move, and live paint thrown on top. Plain WebGL2, nothing to download but pictures.
   Everything is in feet. The court runs x 0 to 46, y 0 (far) to 30 (near), z up. The painting is one flat canvas, 60 by 24.5 feet. */
import { REACH } from './roster.js';
const PI = Math.PI, cl = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a), nrm = s => { let q = 0; for (let i = 0; i < 6; i++) q += Math.random(); return (q - 3) * 1.41 * s; };
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const BX = -3, BW = 60, BT = 20, BB = -4.5, BH = BT - BB, EX = 27, EH = 20, PX = 64;
export const near = y => 115 / (130 - y), px = (x, y) => EX + (x - EX) * near(y), py = (y, z = 0) => EH + (z - EH) * near(y);
/* splash: the colors thrown on this court. tint: how its light falls on the players. */
export const COURTS = {
  yard: { splash: ['#1f6fc0', '#0b2f5a', '#f7b81c', '#ffe08a', '#d81f8a', '#fff4dc', '#2f9fb8'], tint: [1.02, .98, .94], floor: '#2a1626' },
  palm: { splash: ['#12998f', '#ffe08a', '#e8486a', '#7a3fa0', '#fff0dc', '#0f6f6a', '#ff8a4a'], tint: [1.04, .98, .93], floor: '#5a2438' },
  roof: { splash: ['#ff5fa8', '#5ff0e0', '#ffc84a', '#8a6af0', '#f4e8ff', '#ff8a5a', '#2fc0d8'], tint: [.98, .97, 1.06], floor: '#140c3a' },
  pier: { splash: ['#e8482a', '#1a6f9a', '#f7b52e', '#fff6e2', '#0f4f78', '#f28aa0', '#5fc8c8'], tint: [1.03, 1, .95], floor: '#3a2028' },
  aurora: { splash: ['#e0244e', '#5fffc0', '#8a6af0', '#ffffff', '#1f4f9a', '#ffc84a', '#5fd0ff'], tint: [.98, 1, 1.05], floor: '#1c3460' },
};
const hex = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255), memo = {}, rgb = s => memo[s] || (memo[s] = hex(s));

/* ---------- pictures ---------- */
const PAINT = 1; // browsers keep the players' paintings for a month: add 1 here whenever you repaint any of them
const at = f => new URL(f, import.meta.url).href;
async function bitmap(f, w) { const r = await fetch(at(f)); if (!r.ok) throw new Error(f); const b = await r.blob(); try { return await createImageBitmap(b, { premultiplyAlpha: 'premultiply', colorSpaceConversion: 'none', ...(w ? { resizeWidth: w, resizeQuality: 'high' } : {}) }); } catch (e) { return await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = URL.createObjectURL(b); }); } }
const json = async f => { const r = await fetch(at(f)); if (!r.ok) throw new Error(f); return r.json(); };

const VQ = `#version 300 es
in vec2 q; uniform vec4 box, cam, uvs; out vec2 uv; out vec2 w; void main(){ w = box.xy + q * box.zw; uv = vec2(uvs.x + q.x * uvs.z, uvs.y + (1. - q.y) * uvs.w); gl_Position = vec4((w - cam.xy) * cam.zw, 0., 1.); }`;
const FQ = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D t; uniform vec4 tint; out vec4 o; void main(){ vec4 c = texture(t, uv); o = vec4(c.rgb * tint.rgb, c.a) * tint.a; }`;
// thick paint, lit from the upper left, with a thin shadow under its edge
const FP = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D t, h; uniform vec2 px; uniform float k; out vec4 o;
void main(){ vec2 p = vec2(uv.x, 1. - uv.y); vec4 c = texture(t, p); vec2 l = vec2(-.62, .78); float s = max(texture(t, p + l * px * 2.6).a - c.a, 0.) * .42;
  if (c.a < .004) { if (s < .01) discard; o = vec4(0., 0., 0., s); return; }
  float a = texture(h, p - vec2(px.x, 0.)).r, b = texture(h, p + vec2(px.x, 0.)).r, d = texture(h, p - vec2(0., px.y)).r, e = texture(h, p + vec2(0., px.y)).r; vec2 g = vec2(b - a, e - d) * k; float sl = -dot(g, l); vec3 q = c.rgb / c.a;
  float up = clamp(sl * .85, -.46, .40); vec2 n = -g * .55; float sp = pow(max((dot(n, l) * .62 + .78) / sqrt(dot(n, n) + 1.), 0.), 26.) * .30 * smoothstep(.04, .3, sl); q = q * (1. + up) + sp; o = vec4(clamp(q, 0., 1.) * c.a, c.a) ; o += vec4(0., 0., 0., s * (1. - c.a)); }`;
const VS = `#version 300 es
in vec2 q; in vec4 a, b, c, d; uniform vec4 cam; out vec2 uv; out vec3 c0, c1; out float al, th; out vec2 rt; void main(){ vec2 s = vec2((q.x - .5) * a.w, (q.y - .5) * b.x); float cs = cos(a.z), sn = sin(a.z); rt = vec2(cs, sn); vec2 w = a.xy + vec2(s.x * cs - s.y * sn, s.x * sn + s.y * cs); float n = b.y; uv = vec2((mod(n, 4.) + q.x) / 4., (floor(n / 4.) + 1. - q.y) / 6.); c0 = c.rgb; c1 = d.rgb; al = b.z; th = b.w; gl_Position = vec4((w - cam.xy) * cam.zw, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 c0, c1; in float al, th; uniform sampler2D t; layout(location = 0) out vec4 o; layout(location = 1) out vec4 h; void main(){ vec4 m = texture(t, uv); float a = m.a * al; if (a < .01) discard; vec3 c = mix(c0, c1, smoothstep(.25, .8, m.r) * .8); o = vec4(c * a, a); h = vec4(m.g * th * a, 0., 0., a); }`;
const FX = `#version 300 es
precision highp float; layout(location = 0) out vec4 o; layout(location = 1) out vec4 h; void main(){ o = vec4(0.); h = vec4(0.); }`;
// drops in the air: shaded straight away
const FD = `#version 300 es
precision highp float; in vec2 uv, rt; in vec3 c0, c1; in float al, th; uniform sampler2D t; out vec4 o; void main(){ vec4 m = texture(t, uv); float a = smoothstep(.35, .65, m.a) * al; if (a < .02) discard; vec2 e = vec2(5. / 1024., 5. / 576.); float gx = texture(t, uv + vec2(e.x, 0.)).g - texture(t, uv - vec2(e.x, 0.)).g, gy = texture(t, uv - vec2(0., e.y)).g - texture(t, uv + vec2(0., e.y)).g; vec2 g = vec2(gx * rt.x - gy * rt.y, gx * rt.y + gy * rt.x); float d = clamp(dot(g, vec2(-.62, .78)) * -2.2, -.42, .5); o = vec4(clamp(c0 * (1. + d) + max(d - .26, 0.) * 1.4, 0., 1.) * a, a); }`;

export class Stage {
  constructor(cv) {
    const g = this.g = cv.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: 'high-performance' }); if (!g) throw new Error('no webgl2'); this.cv = cv; this.calm = false; this.time = 0; this.shake = 0; this.cam = { x: 20, y: 5, w: 30, r: 1 }; this.cut = true; this.who = {}; this.queue = []; this.air = []; this.fadeT = 0; this.got = 0; this.need = 0; this.netT = 9; this.rimV = 0; this.rimA = 0; this.tick = 0;
    const prog = (v, f) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, v], [g.FRAGMENT_SHADER, f]]) { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS) && !g.isContextLost()) throw new Error(g.getShaderInfoLog(o)); g.attachShader(p, o); } g.bindAttribLocation(p, 0, 'q'); ['a', 'b', 'c', 'd'].forEach((n, i) => g.bindAttribLocation(p, i + 1, n)); g.linkProgram(p); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name; u[n] = g.getUniformLocation(p, n); } return { p, u }; };
    this.P = { q: prog(VQ, FQ), p: prog(VQ, FP), s: prog(VS, FS), d: prog(VS, FD), x: prog(VQ, FX) };
    const quad = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, quad); g.bufferData(g.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), g.STATIC_DRAW);
    this.vq = g.createVertexArray(); g.bindVertexArray(this.vq); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0);
    this.N = 700; this.inst = new Float32Array(this.N * 16); this.ib = g.createBuffer(); this.vs = g.createVertexArray(); g.bindVertexArray(this.vs); g.bindBuffer(g.ARRAY_BUFFER, quad); g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 2, g.FLOAT, false, 0, 0); g.bindBuffer(g.ARRAY_BUFFER, this.ib); g.bufferData(g.ARRAY_BUFFER, this.inst.byteLength, g.DYNAMIC_DRAW); for (let i = 0; i < 4; i++) { g.enableVertexAttribArray(i + 1); g.vertexAttribPointer(i + 1, 4, g.FLOAT, false, 64, i * 16); g.vertexAttribDivisor(i + 1, 1); }
    g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); g.disable(g.DEPTH_TEST); this.small = Math.min(screen.width, screen.height) < 500; this.pw = this.small ? 1440 : 2160; this.ph = Math.round(this.pw * BH / BW); this.f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, this.f); this.pt = [0, 1].map(i => { const t = this.tex(null, this.pw, this.ph); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0 + i, g.TEXTURE_2D, t, 0); return t; }); g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]); this.wipe();
  }
  tex(src, w, h, lean) { const g = this.g, t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [k, v] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, k, v); if (src) { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, lean ? g.UNSIGNED_SHORT_4_4_4_4 : g.UNSIGNED_BYTE, src); } else g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, null); return t; }
  wipe() { const g = this.g; g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.viewport(0, 0, this.pw, this.ph); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); this.queue.length = 0; this.air.length = 0; this.fadeT = 0; }

  /* ---------- loading ---------- */
  async basics() { const raw = async f => { const r = await fetch(at(f)), b = await r.blob(); return createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }).catch(() => bitmap(f)); }; const [s, b, k] = await Promise.all([raw('art/strokes.png'), bitmap('art/ball.webp'), bitmap('art/marks.webp')]); const g = this.g; this.brush = g.createTexture(); g.bindTexture(g.TEXTURE_2D, this.brush); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, s); g.generateMipmap(g.TEXTURE_2D); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); this.ballT = this.tex(b); this.marksT = this.tex(k); }
  async world(id) { // shows the new court when it has arrived; the last call wins
    if (this.want === id && this.bg) return; this.want = id; const [b, h, m] = await Promise.all([bitmap(`art/court-${id}.webp`), bitmap(`art/hoop-${id}.webp`), json(`art/hoop-${id}.json`)]); if (this.want !== id) return; const g = this.g; if (this.bg) { g.deleteTexture(this.bg); g.deleteTexture(this.hoopT); } this.bg = this.tex(b); this.hoopT = this.tex(h); this.hoopS = [h.width, h.height]; this.hoopM = m; this.W = COURTS[id]; this.wipe();
  }
  async bring(ids) { // players' paintings; keeps the last nine around
    const g = this.g; await Promise.all(ids.map(async id => { let w = this.who[id]; if (w) { w.used = ++this.tick; return w.ready; } w = this.who[id] = { used: ++this.tick }; w.ready = (async () => { const m = await json(`people/${id}.json?v=${PAINT}`); const T = []; this.need += m.pages.length; for (let i = 0; i < m.pages.length; i++) { const b = await bitmap(`people/${id}-${i}.webp?v=${PAINT}`, this.small || navigator.deviceMemory < 4 ? 1344 : 0); T.push(this.tex(b, 0, 0, true)); if (b.close) b.close(); this.got++; if (this.told) this.told(this.got / this.need); await new Promise(r => setTimeout(r)); } w.m = m; w.T = T; w.S = m.pages.map(h => [2048, h]); })(); try { await w.ready; } catch (e) { delete this.who[id]; throw e; } return w.ready; }));
    const old = Object.entries(this.who).filter(([id, w]) => w.T && !ids.includes(id)).sort((a, b) => b[1].used - a[1].used).slice(Math.max(0, 9 - ids.length)); for (const [id, w] of old) { w.T.forEach(t => g.deleteTexture(t)); delete this.who[id]; }
  }
  has(id) { return !!(this.who[id] && this.who[id].T); }
  count(id, mv) { return this.who[id].m.m[mv].length; }
  hand(id, mv, i) { const f = this.who[id] && this.who[id].m && this.who[id].m.m[mv][i]; return f && f.length > 7 ? [f[7], f[8]] : null; } // where the ball sits in a painted move

  /* ---------- throwing paint ---------- */
  col() { const s = this.W.splash; return rgb(s[Math.random() * s.length | 0]); }
  put(x, y, a, l, w, c0, c1, wait = 0, th = 1, tile = Math.random() * 16 | 0, al = 1) { if (this.queue.length < 5000) this.queue.push([x, y, a, l, w, c0, c1, this.time + wait, th, tile, al]); }
  mixed(c, other) { const k = Math.random() < .3 ? .45 : 0, m = rnd(.62, 1.22); return c.map((v, i) => cl((v * (1 - k) + other[i] * k) * m + (m > 1 ? .04 : 0), 0, 1)); } // the second color on the knife: mostly the same paint, a little lighter or darker
  burst(x, y, r, n, cols, dur = .5, core = .42) { // color thrown outward: fat dark slabs in the middle, long torn strokes at the edge. Neighbors in the list land next to each other.
    if (this.calm) n = n * .4 | 0; const C = cols.map(rgb), L = C.length, o = rnd(0, 6), p = rnd(0, 6), q = rnd(0, 6), t0 = rnd(0, L);
    for (let i = 0; i < n; i++) { const t = Math.pow((i + .5) / n, .62) * rnd(.86, 1.08), a = rnd(-PI, PI), lob = 1 + .34 * Math.sin(a * 3 + o) + .22 * Math.sin(a * 7 + p) + .12 * Math.sin(a * 13 + q), d = r * t * lob, k = ((Math.floor((a / PI * .5 + .5) * L + t0 + nrm(.55)) % L) + L) % L, dk = t < core ? .42 + .58 * t / core : 1; const c0 = C[k].map(v => cl(v * dk * rnd(.88, 1.1), 0, 1)); this.put(x + Math.cos(a) * d, y + Math.sin(a) * d * .88, a + nrm(.28) + .22 * Math.sin(t * 4 + a * 2), r * rnd(.20, .52) * (.6 + .6 * t), r * rnd(.055, .15) * (1.2 - .55 * t), c0, this.mixed(c0, C[(k + 1) % L]), dur * Math.pow(t, 1.6), .85); }
  }
  fling(x, y, vx, vy, n, len, cols, spread = .42) { const C = cols.map(rgb), a0 = Math.atan2(vy, vx); for (let i = 0; i < n; i++) { const a = a0 + nrm(spread), d = Math.random() ** 1.3 * len, l = len * rnd(.4, 1.1) * (1 - .4 * d / len), c = C[Math.random() * C.length | 0]; this.put(x + Math.cos(a) * d + nrm(.3), y + Math.sin(a) * d + nrm(.3), a, l, l * rnd(.12, .27), c.map(v => cl(v * rnd(.8, 1.1), 0, 1)), this.mixed(c, C[Math.random() * C.length | 0]), 0, .85); } }
  spatter(x, y, n, v, cols, up = .5) { if (this.calm) n = Math.min(n, 6); const C = (cols || this.W.splash).map(rgb); for (let i = 0; i < n && this.air.length < 420; i++) { const a = rnd(-PI, PI), s = v * (.25 + Math.random() * .9); this.air.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s * .8 + v * up, s: cl(.07 / Math.pow(Math.random() + .02, .55), .07, .42), c: C[Math.random() * C.length | 0], t: 0, l: rnd(.25, 1.1), k: 16 + (Math.random() * 4 | 0) }); } }
  fade(sec = 1.1) { this.fadeT = Math.max(this.fadeT, sec); this.queue.length = 0; }
  stamp(list, cam, prog) { const g = this.g; g.useProgram(prog.p); g.uniform4f(prog.u.cam, ...cam); g.uniform1i(prog.u.t, 0); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.brush); g.bindVertexArray(this.vs); g.bindBuffer(g.ARRAY_BUFFER, this.ib); for (let o = 0; o < list.length; o += this.N) { const m = Math.min(this.N, list.length - o), d = this.inst; for (let i = 0; i < m; i++) { const s = list[o + i], k = i * 16; d[k] = s[0]; d[k + 1] = s[1]; d[k + 2] = s[2]; d[k + 3] = s[3] * 1.12; d[k + 4] = s[4] * 1.5; d[k + 5] = s[9]; d[k + 6] = s[10]; d[k + 7] = s[8]; d.set(s[5], k + 8); d.set(s[6], k + 12); } g.bufferSubData(g.ARRAY_BUFFER, 0, d, 0, m * 16); g.drawArraysInstanced(g.TRIANGLE_STRIP, 0, 4, m); } }
  paint(dt) {
    const g = this.g, due = [], keep = []; for (const s of this.queue) (s[7] <= this.time ? due : keep).push(s); this.queue = keep;
    this.air = this.air.filter(d => { d.t += dt; d.vy -= 20 * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.t < d.l && d.y > -4) return true; due.push([d.x, d.y, Math.atan2(d.vy, d.vx) * .6, d.s * 1.9, d.s, d.c, d.c, 0, .8, d.k, 1]); return false; });
    if (!due.length && this.fadeT <= 0) return; g.bindFramebuffer(g.FRAMEBUFFER, this.f); g.viewport(0, 0, this.pw, this.ph);
    if (this.fadeT > 0) { this.fadeT -= dt; this.fk = (this.fk || 0) + dt; if (this.fk > .07) { this.fk = 0; g.blendColor(0, 0, 0, .72); g.blendFunc(g.ZERO, g.CONSTANT_ALPHA); this.quad(this.P.x, this.marksT, [BX, BB, BW, BH], [BX + BW / 2, BB + BH / 2, 2 / BW, 2 / BH], [0, 0, 1, 1]); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA); if (this.fadeT <= 0) { g.clearColor(0, 0, 0, 0); if (!due.length) g.clear(g.COLOR_BUFFER_BIT); } } }
    if (due.length) this.stamp(due, [BX + BW / 2, BB + BH / 2, 2 / BW, 2 / BH], this.P.s);
  }

  /* ---------- drawing ---------- */
  quad(pr, t, box, cam, uv, tint) { const g = this.g; g.useProgram(pr.p); g.bindVertexArray(this.vq); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(pr.u.t, 0); g.uniform4f(pr.u.box, ...box); g.uniform4f(pr.u.cam, ...cam); g.uniform4f(pr.u.uvs, ...uv); if (tint) g.uniform4f(pr.u.tint, ...tint); g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
  pic(t, S, f, X, Y, k, tint) { const [, x, y, w, h, ox, oy] = f, s = k / PX; this.quad(this.P.q, t, [X - ox * s, Y - (h - oy) * s, w * s, h * s], this.view, [x / S[0], y / S[1], w / S[0], h / S[1]], tint); }
  person(id, mv, i, x, y, z, big = 1) { const w = this.who[id]; if (!w || !w.T) return; const f = w.m.m[mv][i], T = this.W.tint; this.pic(w.T[f[0]], w.S[f[0]], f, px(x, y), py(y, z), near(y) * big, [T[0], T[1], T[2], 1]); }
  shadow(x, y, z, w) { const s = near(y), k = 1 / (1 + z * .22), a = .62 / (1 + z * .35), c = rgb(this.W.floor), W = w * s * (.75 + .25 * k); this.quad(this.P.q, this.marksT, [px(x, y) - W / 2, py(y) - W * .13, W, W * .26], this.view, [.5, 0, .5, 1], [c[0], c[1], c[2], a]); }
  ring(x, y, col, w, a) { const s = near(y), c = rgb(col), W = w * s; this.quad(this.P.q, this.marksT, [px(x, y) - W / 2, py(y) - W * .11, W, W * .22], this.view, [0, 0, .5, 1], [c[0] * a, c[1] * a, c[2] * a, a]); }
  ball(x, y, z, rot) { const s = near(y), i = ((Math.floor(rot * 1.6) % 8) + 8) % 8, W = .96 * s; this.quad(this.P.q, this.ballT, [px(x, y) - W / 2, py(y, z) - W / 2, W, W], this.view, [i / 8, 0, 1 / 8, 1], [1, 1, 1, 1]); }
  hoop(front) { if (!this.hoopM) return; const d = this.rimA, i = front ? 1 + (this.netT < .72 ? 1 + Math.min(7, this.netT * 12 | 0) : 0) : 0; this.pic(this.hoopT, this.hoopS, this.hoopM[i], 41, front ? d : d * .35, 1, [1, 1, 1, 1]); }
  swish() { this.netT = 0; }
  resize(w, h, dpr) { this.vw = w; this.vh = h; const m = Math.min(dpr, this.small ? 2.2 : 2, 2600 / w); this.cv.width = Math.round(w * m); this.cv.height = Math.round(h * m); }
  /* want: x center, b bottom edge, w width in feet, r the share of the screen (from the top) the picture fills */
  aim(dt, want, k = 3) { const c = this.cam, asp = this.vw / (this.vh * want.r); let w = Math.min(want.w, BH * asp, BW), h = w / asp; const x = cl(want.x, BX + w / 2, BX + BW - w / 2), b = cl(want.b, BB, BT - h); if (this.cut) { Object.assign(c, { x, b, w, r: want.r }); this.cut = false; } for (const [n, v] of [['x', x], ['b', b], ['w', w], ['r', want.r]]) c[n] = damp(c[n], v, this.calm ? k * .7 : k, dt); c.w = Math.min(c.w, BH * this.vw / (this.vh * c.r)); const H = c.w * this.vh * c.r / this.vw; c.x = cl(c.x, BX + c.w / 2, BX + BW - c.w / 2); c.b = cl(c.b, BB, BT - H); }
  begin(dt) {
    this.time += dt; this.netT += dt; this.rimV += (-this.rimA * 380 - this.rimV * 8) * dt; this.rimA = cl(this.rimA + this.rimV * dt, -.35, .35); const g = this.g, c = this.cam; if (this.brush) this.paint(dt); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, this.cv.width, this.cv.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); const vh = Math.round(this.cv.height * c.r); g.viewport(0, this.cv.height - vh, this.cv.width, vh);
    const H = c.w * vh / this.cv.width; let x = c.x, y = c.b + H / 2; if (this.shake > 0 && !this.calm) { x += rnd(-.5, .5) * this.shake * .7; y += rnd(-.5, .5) * this.shake * .7; x = cl(x, BX + c.w / 2, BX + BW - c.w / 2); y = cl(y, BB + H / 2, BT - H / 2); } this.shake = Math.max(0, this.shake - dt * 2.4); this.view = [x, y, 2 / c.w, 2 / H];
    if (this.bg) this.quad(this.P.q, this.bg, [BX, BB, BW, BH], this.view, [0, 0, 1, 1], [1, 1, 1, 1]); const p = this.P.p; g.useProgram(p.p); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, this.pt[1]); g.uniform1i(p.u.h, 1); g.uniform2f(p.u.px, 1 / this.pw, 1 / this.ph); g.uniform1f(p.u.k, this.small ? 4.2 : 5.2); this.quad(p, this.pt[0], [BX, BB, BW, BH], this.view, [0, 0, 1, 1]);
  }
  end() { if (this.air.length) { const L = this.air.map(d => { const v = Math.hypot(d.vx, d.vy); return [d.x, d.y, Math.atan2(d.vy, d.vx), d.s * (1.7 + v * .05), d.s, d.c, d.c, 0, 1, d.k, 1]; }); this.stamp(L, this.view, this.P.d); } }
}
export { REACH };
