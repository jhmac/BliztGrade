// Small shared helpers
const crypto = require('crypto');

const tok = (n = 16) => crypto.randomBytes(n).toString('hex');
// Names: no control characters or angle brackets, trimmed and cut to length
const clean = (s, n) => String(s || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
// Longer text (study material): keep newlines and tabs, drop other control characters
const str = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u0008\u000b-\u001f]/g, '').trim().slice(0, n) : '');

// A short list of clearly bad words kids' nicknames may not contain (checked without spaces, digits swapped for letters)
const BLOCK = ['fuck', 'shit', 'bitch', 'cunt', 'pussy', 'whore', 'slut', 'nigg', 'nazi', 'porn', 'penis', 'vagina', 'asshole', 'retard', 'dumbass', 'jackass', 'faggot'];
function niceName(s) {
  const t = String(s).toLowerCase().replace(/[0@]/g, 'o').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/[4]/g, 'a').replace(/[5$]/g, 's').replace(/7/g, 't').replace(/[^a-z]/g, '');
  return !BLOCK.some(w => t.includes(w));
}

// Sliding-window rate limiter: limiter(max, ms)(key) -> true if allowed
function limiter(max, windowMs) {
  const hits = new Map();
  setInterval(() => { const now = Date.now(); for (const [k, v] of hits) { const f = v.filter(t => now - t < windowMs); f.length ? hits.set(k, f) : hits.delete(k); } }, windowMs).unref();
  return key => {
    const now = Date.now(), v = (hits.get(key) || []).filter(t => now - t < windowMs);
    if (v.length >= max) return false;
    v.push(now); hits.set(key, v); return true;
  };
}
// Lets async route handlers pass errors to Express instead of hanging
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Avatars: only these choices are accepted
const AV = {
  skin: 4, visor: ['none', 'clear', 'dark', 'gold'], cleat: ['#1a1a1a', '#f4f4f4', '#e4002b', '#2f7bff', '#ffd21f', '#22c55e'],
  sleeve: ['skin', '#1a1a1a', '#f4f4f4', '#e4002b', '#2f7bff'], celebrate: ['jump', 'spin', 'flex'],
};
function cleanAvatar(a) {
  a = a && typeof a === 'object' ? a : {};
  const pickOf = (list, v, d) => (list.includes(v) ? v : d);
  return {
    skin: Number.isInteger(a.skin) && a.skin >= 0 && a.skin < AV.skin ? a.skin : 0,
    num: Number.isInteger(a.num) && a.num >= 0 && a.num <= 99 ? a.num : 7,
    visor: pickOf(AV.visor, a.visor, 'none'), cleat: pickOf(AV.cleat, a.cleat, '#1a1a1a'),
    sleeve: pickOf(AV.sleeve, a.sleeve, 'skin'), celebrate: pickOf(AV.celebrate, a.celebrate, 'jump'),
  };
}

module.exports = { tok, clean, str, niceName, limiter, wrap, cleanAvatar, AV };
