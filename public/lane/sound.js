/* Kingdom Riot sound: all made with Web Audio, nothing to download.
   Music ducks while a question is on screen (same idea as the football game's audio.js). */
let AC = null, master = null, sfx = null, music = null, musicOut = null;
export const SND = { on: true, music: true, ducked: false };
try { SND.on = JSON.parse(localStorage.getItem('kr-sound') ?? 'true'); SND.music = JSON.parse(localStorage.getItem('kr-music') ?? 'true'); } catch (e) { /* private mode */ }

function ac() {
  if (AC) return AC;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
  master = AC.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 4; master.connect(AC.destination);
  sfx = AC.createGain(); sfx.gain.value = 0.9; sfx.connect(master);
  musicOut = AC.createGain(); musicOut.gain.value = 0; musicOut.connect(master);
  return AC;
}
export function wake() { const a = ac(); if (a && a.state !== 'running') a.resume().catch(() => {}); }
['pointerdown', 'keydown', 'touchend'].forEach(e => addEventListener(e, wake, { passive: true }));

const now = () => AC.currentTime;
function tone(f, d, { type = 'sine', v = 0.2, at = 0, f2 = null, out = sfx } = {}) {
  if (!SND.on || !ac()) return;
  const o = AC.createOscillator(), g = AC.createGain(), t = now() + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(out); o.start(t); o.stop(t + d + 0.02);
}
let noiseBuf = null;
function noise(d, { v = 0.3, at = 0, f = 1200, f2 = null, q = 0.8, type = 'bandpass' } = {}) {
  if (!SND.on || !ac()) return;
  if (!noiseBuf) { noiseBuf = AC.createBuffer(1, AC.sampleRate, AC.sampleRate); const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1; }
  const s = AC.createBufferSource(), fl = AC.createBiquadFilter(), g = AC.createGain(), t = now() + at;
  s.buffer = noiseBuf; s.loop = true; fl.type = type; fl.Q.value = q; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + d);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  s.connect(fl).connect(g).connect(sfx); s.start(t, Math.random() * 0.5); s.stop(t + d + 0.05);
}

// The moments
export const sfxx = {
  correct(fast) { [784, 988, 1319].forEach((f, i) => tone(f, 0.22, { type: 'triangle', v: 0.16, at: i * 0.06 })); if (fast) tone(1760, 0.3, { type: 'sine', v: 0.1, at: 0.2 }); },
  wrong() { tone(330, 0.22, { type: 'triangle', v: 0.14, f2: 260 }); tone(247, 0.3, { type: 'triangle', v: 0.12, at: 0.12, f2: 196 }); },
  tap() { tone(660, 0.06, { type: 'square', v: 0.05 }); },
  select() { tone(880, 0.08, { type: 'triangle', v: 0.1 }); tone(1320, 0.08, { type: 'triangle', v: 0.06, at: 0.04 }); },
  // The deploy: a whoosh up into the portal, then a thump and a sparkle as the unit lands
  whoosh() { noise(0.32, { v: 0.35, f: 400, f2: 3200, q: 1.2 }); tone(220, 0.3, { type: 'sine', v: 0.08, f2: 880 }); },
  land(big) {
    tone(big ? 90 : 140, big ? 0.35 : 0.22, { type: 'sine', v: 0.5, f2: big ? 40 : 60 });
    noise(0.12, { v: 0.25, f: 300, type: 'lowpass' });
    [1568, 2093, 2637].forEach((f, i) => tone(f, 0.25, { type: 'sine', v: 0.06, at: 0.04 + i * 0.05 }));
  },
  strike(kind,heavy) {
    if (kind==='rex') {
      noise(.45,{v:.38,f:1700,f2:95,type:'lowpass'});
      tone(145,.4,{f2:39,v:.31});
    } else if (kind==='elder') {
      tone(128,.28,{f2:44,v:.28});
      noise(.22,{v:.24,f:650,f2:160});
    } else if (kind==='koi') {
      noise(.2,{v:.16,f:3200,f2:700,q:2});
      tone(620,.17,{v:.065,f2:210});
    } else sfxx.hit(heavy);
  },
  hit(heavy) { noise(heavy ? 0.12 : 0.06, { v: heavy ? 0.22 : 0.12, f: heavy ? 500 : 1800, q: 1 }); if (heavy) tone(110, 0.12, { v: 0.2, f2: 70 }); },
  shot() { noise(0.09, { v: 0.08, f: 3000, f2: 1200, q: 2 }); },
  zap() { tone(1200, 0.12, { type: 'sawtooth', v: 0.04, f2: 500 }); },
  crumble() { noise(1.1, { v: 0.5, f: 600, f2: 90, q: 0.6, type: 'lowpass' }); tone(70, 0.8, { v: 0.4, f2: 35 }); for (let i = 0; i < 6; i++) noise(0.08, { v: 0.15, f: 900 + Math.random() * 800, at: 0.1 + i * 0.12 }); },
  energy() { tone(1046, 0.08, { type: 'sine', v: 0.05 }); },
  countdown(last) { tone(last ? 1046 : 523, last ? 0.5 : 0.18, { type: 'square', v: 0.08 }); },
  fanfare() { [[523, 0], [659, 0.12], [784, 0.24], [1046, 0.4], [784, 0.62], [1046, 0.74]].forEach(([f, at]) => { tone(f, 0.4, { type: 'square', v: 0.07, at }); tone(f / 2, 0.4, { type: 'triangle', v: 0.1, at }); }); tone(1318, 0.9, { type: 'triangle', v: 0.1, at: 0.9 }); },
  sad() { [[392, 0], [349, 0.25], [311, 0.5], [262, 0.8]].forEach(([f, at]) => tone(f, 0.45, { type: 'triangle', v: 0.1, at })); },
  // Hero powers, healing and flyers
  power(kind) {
    noise(0.6, { v: 0.25, f: 300, f2: 5000, q: 2 });
    const notes = { shield: [523, 784, 1046], double: [659, 988, 1319], warp: [880, 740, 587, 880], surge: [392, 587, 784, 1175] }[kind] || [523, 784];
    notes.forEach((f, i) => tone(f, 0.3, { type: 'triangle', v: 0.12, at: 0.08 + i * 0.07 }));
  },
  charged() { [1046, 1318, 1568, 2093].forEach((f, i) => tone(f, 0.2, { type: 'sine', v: 0.08, at: i * 0.05 })); },
  shield() { tone(1568, 0.4, { type: 'sine', v: 0.14 }); tone(2093, 0.5, { type: 'sine', v: 0.08, at: 0.05 }); noise(0.2, { v: 0.12, f: 4000, q: 3 }); },
  heal() { tone(1318, 0.18, { type: 'sine', v: 0.05 }); tone(1760, 0.22, { type: 'sine', v: 0.04, at: 0.06 }); },
  flap() { for (let i = 0; i < 3; i++) noise(0.12, { v: 0.18, f: 700, f2: 300, q: 1, at: i * 0.12 }); },
  overtime() { [0, 0.18, 0.36].forEach(at => tone(880, 0.14, { type: 'square', v: 0.08, at })); },
};

/* ---- music: a gentle, original loop. Pentatonic plucks over a soft pad. ---- */
// One gentle loop per world: [scale, bpm, chords]
const VARIANTS = [
  [[0, 2, 4, 7, 9, 12, 14, 16], 104, [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]]], // Bloomhaven: bright major
  [[0, 2, 4, 7, 9, 12, 14, 16], 118, [[50, 57, 66], [47, 54, 62], [43, 50, 59], [45, 52, 61]]], // Glass Jungle: quick, sparkly
  [[0, 3, 5, 7, 10, 12, 15, 17], 92, [[45, 52, 60], [41, 48, 57], [43, 50, 58], [40, 47, 55]]],  // Golden Monsoon: dreamy minor
  [[0, 1, 4, 5, 7, 8, 11, 12], 100, [[50, 57, 62], [48, 55, 60], [46, 53, 58], [45, 52, 57]]],   // Sunspire Dunes: desert scale
];
let musicTimer = null, beat = 0, nextAt = 0;
let SCALE = VARIANTS[0][0], SPB = 60 / VARIANTS[0][1] / 2, CHORDS = VARIANTS[0][2];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
function scheduleMusic() {
  if (!AC) return;
  while (nextAt < now() + 0.25) {
    const bar = Math.floor(beat / 8) % 4, ch = CHORDS[bar];
    if (beat % 8 === 0) ch.forEach(m => tone(hz(m), SPB * 8, { type: 'triangle', v: 0.035, at: nextAt - now(), out: musicOut }));
    if (beat % 2 === 0) tone(hz(ch[0] - 12), SPB * 1.6, { type: 'sine', v: 0.09, at: nextAt - now(), out: musicOut });
    const pat = [0, 2, 4, 2, 5, 4, 2, 1];
    if ((beat * 7 + bar) % 3 !== 1) tone(hz(60 + SCALE[(pat[beat % 8] + bar) % SCALE.length]), SPB * 1.4, { type: 'sine', v: 0.06, at: nextAt - now(), out: musicOut });
    beat++; nextAt += SPB;
  }
}
export function musicStart(variant = 0) {
  if (!ac() || musicTimer) return;
  const V = VARIANTS[variant] || VARIANTS[0]; SCALE = V[0]; SPB = 60 / V[1] / 2; CHORDS = V[2];
  nextAt = now() + 0.1; beat = 0; musicTimer = setInterval(scheduleMusic, 100);
  musicLevel();
}
export function musicStop() { clearInterval(musicTimer); musicTimer = null; if (musicOut) musicOut.gain.setTargetAtTime(0, now(), 0.2); }
export function duck(on) { SND.ducked = on; musicLevel(); }
function musicLevel() {
  if (!musicOut) return;
  const v = !SND.on || !SND.music ? 0 : SND.ducked ? 0.35 : 1;
  musicOut.gain.setTargetAtTime(v, now(), 0.25);
}
export function setSound(on) { SND.on = on; try { localStorage.setItem('kr-sound', JSON.stringify(on)); } catch (e) { /* ignore */ } musicLevel(); }
export function setMusic(on) { SND.music = on; try { localStorage.setItem('kr-music', JSON.stringify(on)); } catch (e) { /* ignore */ } musicLevel(); }
